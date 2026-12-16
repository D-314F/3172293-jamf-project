import crypto from "crypto";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import QRCode from "qrcode";
import { authRepository } from "./auth.repository.js";
import { settingsRepository } from "../settings/settings.repository.js";
import { mailService } from "../../shared/services/mail.service.js";
import {
    encryptSecret,
    decryptSecret,
    generateTotpSecret,
    verifyTotpTokenAccurate,
    buildOtpAuthUrl,
} from "../../shared/utils/totp.util.js";

// Tiempo de bloqueo: exactamente 10 minutos (600 segundos)
// TIP PARA SUSTENTACIÓN: Puedes cambiar el 10 por 1 para que el instructor lo vea en vivo rápido
const LOCK_TIME_MINUTES = 10;
const RESET_CODE_TTL_MINUTES = 10;
const MAX_RESET_CODE_ATTEMPTS = 5;
const MAX_RECOVERY_PHONE_ATTEMPTS = 5;
const STRONG_PASSWORD_REGEX =
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{10,}$/;

function createHttpError(message, statusCode = 400, extra = {}) {
    const error = new Error(message);
    error.statusCode = statusCode;
    Object.assign(error, extra);
    return error;
}

function normalizePhoneDigits(raw = "") {
    return String(raw ?? "").replace(/\D/g, "");
}

function maskPhoneHint(rawPhone = "") {
    const digits = normalizePhoneDigits(rawPhone);
    if (digits.length < 2) return null;
    return `${"*".repeat(Math.max(4, digits.length - 2))}${digits.slice(-2)}`;
}

async function ensureAccountNotLocked(user) {
    if (!user.is_locked) return;
    const now = new Date();
    const lockTime = user.locked_until ? new Date(user.locked_until) : null;

    if (lockTime && now < lockTime) {
        const secondsLeft = Math.ceil((lockTime.getTime() - now.getTime()) / 1000);
        const minutesLeft = Math.ceil(secondsLeft / 60);
        throw createHttpError(
            `Cuenta bloqueada tras 3 intentos fallidos consecutivos. Podrás intentar de nuevo en ${minutesLeft} minuto(s).`,
            423,
            {
                code: "ACCOUNT_LOCKED",
                secondsLeft,
                lockedUntil: lockTime.toISOString(),
            }
        );
    }

    await authRepository.resetFailedAttempts(user.id);
    user.failed_attempts = 0;
    user.is_locked = false;
    user.locked_until = null;
}

async function registerFailedLoginAttempt(userId) {
    const updated = await authRepository.incrementFailedAttempts(
        userId,
        LOCK_TIME_MINUTES
    );
    const attempts = updated.failed_attempts;

    if (updated.is_locked || attempts >= 3) {
        const lockTime = updated.locked_until ? new Date(updated.locked_until) : null;
        const secondsLeft = lockTime
            ? Math.ceil((lockTime.getTime() - Date.now()) / 1000)
            : LOCK_TIME_MINUTES * 60;

        throw createHttpError(
            "Cuenta bloqueada tras 3 intentos fallidos consecutivos.",
            423,
            {
                code: "ACCOUNT_LOCKED",
                attempts: 3,
                remaining: 0,
                secondsLeft,
                lockedUntil: updated.locked_until,
            }
        );
    }

    throw createHttpError("Credenciales inválidas.", 401, {
        code: "INVALID_CREDENTIALS",
        attempts,
        remaining: 3 - attempts,
    });
}

async function findActiveRecoveryUserOrThrow(email) {
    const cleanEmail = String(email ?? "").trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        throw createHttpError("Por favor, ingresa un correo electrónico válido.", 400);
    }

    const user = await authRepository.findByEmail(cleanEmail);
    if (!user) {
        throw createHttpError(
            "Este correo no se encuentra registrado en este restaurante.",
            404,
            { code: "EMAIL_NOT_REGISTERED" }
        );
    }
    if (!user.is_active) {
        throw createHttpError(
            "Tu cuenta se encuentra inactiva. Contacta al administrador del restaurante.",
            403,
            { code: "ACCOUNT_INACTIVE" }
        );
    }
    return user;
}

async function verifyActiveResetRecordOrThrow(cleanEmail, cleanCode) {
    const user = await authRepository.findByEmail(cleanEmail);
    if (!user || !user.is_active) {
        throw createHttpError("El código ingresado es incorrecto o ha expirado.", 400);
    }

    const record = await authRepository.findLatestActiveResetCode(user.id);
    if (!record) {
        throw createHttpError(
            "El código ha expirado o ya fue utilizado. Solicita uno nuevo.",
            400
        );
    }

    const hasPhone = normalizePhoneDigits(user.user_phone).length >= 7;
    if (hasPhone && !record.phone_verified) {
        throw createHttpError(
            "La verificación telefónica de esta solicitud no es válida.",
            403
        );
    }

    const isValid = await bcrypt.compare(cleanCode, record.code_hash);
    if (!isValid) {
        const updated = await authRepository.incrementResetCodeAttempts(record.id);
        const remaining = Math.max(0, MAX_RESET_CODE_ATTEMPTS - (updated?.attempts || 0));
        throw createHttpError(
            remaining > 0
                ? `Código PIN incorrecto. Te quedan ${remaining} intento(s).`
                : "Superaste el máximo de intentos. Solicita un nuevo código PIN.",
            400
        );
    }

    return { user, record };
}

async function verifyUserTotpOrThrow(user, candidateCode) {
    const encrypted = user?.two_factor_secret;
    if (!user?.two_factor_enabled || !encrypted) return;

    const cleanTotp = String(candidateCode ?? "").trim();
    if (!/^\d{6}$/.test(cleanTotp)) {
        throw createHttpError(
            "Tu cuenta tiene 2FA activo. Ingresa el código de 6 dígitos de tu app autenticadora.",
            400,
            { code: "TWO_FACTOR_REQUIRED" }
        );
    }

    const secret = decryptSecret(encrypted);
    if (!(await verifyTotpTokenAccurate(secret, cleanTotp))) {
        throw createHttpError(
            "El código de verificación 2FA es incorrecto o ya venció.",
            401,
            { code: "INVALID_TWO_FACTOR_CODE" }
        );
    }
}

export const authService = {
    async login({ email, password }) {
        const user = await authRepository.findByEmail(email);

        if (!user) {
            throw createHttpError("Credenciales inválidas.", 401);
        }

        await ensureAccountNotLocked(user);

        if (!user.is_active) {
            throw createHttpError("Usuario inactivo. Contacte al administrador.", 403);
        }

        const isMatch = await bcrypt.compare(password, user.user_password);
        if (!isMatch) {
            await registerFailedLoginAttempt(user.id);
        }

        if (user.two_factor_enabled && user.two_factor_secret) {
            const tempToken = jwt.sign(
                { id: user.id, email: user.user_email, purpose: "2fa_login" },
                process.env.JWT_SECRET,
                { expiresIn: "5m" }
            );
            return {
                requiresTwoFactor: true,
                tempToken,
                user: {
                    name: user.user_name,
                    email: user.user_email,
                },
            };
        }

        if (user.failed_attempts > 0 || user.is_locked) {
            await authRepository.resetFailedAttempts(user.id);
        }

        const token = jwt.sign(
            { id: user.id, email: user.user_email },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES }
        );

        return {
            token,
            user: {
                id: user.id,
                name: user.user_name,
                email: user.user_email,
            },
        };
    },

    async verifyLoginTwoFactor({ tempToken, totpCode }) {
        if (!tempToken) {
            throw createHttpError("Sesión 2FA temporal requerida.", 401);
        }

        let decoded;
        try {
            decoded = jwt.verify(tempToken, process.env.JWT_SECRET);
        } catch {
            throw createHttpError(
                "Tu verificación 2FA expiró. Inicia sesión nuevamente.",
                401
            );
        }

        if (decoded?.purpose !== "2fa_login" || !decoded?.id) {
            throw createHttpError("Token 2FA inválido.", 401);
        }

        const user = await authRepository.findAuthUserById(decoded.id);
        if (!user || !user.is_active) {
            throw createHttpError("Usuario no encontrado o inactivo.", 401);
        }

        await ensureAccountNotLocked(user);

        const cleanCode = String(totpCode ?? "").trim();
        if (!/^\d{6}$/.test(cleanCode)) {
            throw createHttpError("Ingresa el código de 6 dígitos de tu app autenticadora.", 400);
        }

        const secret = decryptSecret(user.two_factor_secret);
        if (!(await verifyTotpTokenAccurate(secret, cleanCode))) {
            await registerFailedLoginAttempt(user.id);
        }

        if (user.failed_attempts > 0 || user.is_locked) {
            await authRepository.resetFailedAttempts(user.id);
        }

        const token = jwt.sign(
            { id: user.id, email: user.user_email },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES }
        );

        return {
            token,
            user: {
                id: user.id,
                name: user.user_name,
                email: user.user_email,
            },
        };
    },

        async getProfile(userId) {
        const user = await authRepository.findProfileById(userId);

        if (!user) {
            const error = new Error("Usuario no encontrado.");
            error.statusCode = 404;
            throw error;
        }

        const groups =
            user.user_groups_list?.length > 0
                ? user.user_groups_list
                : user.role_groups_list?.length > 0
                    ? user.role_groups_list
                    : [user.user_type || "Sin grupo"];

        const startDate = user.user_start_date
            ? new Date(user.user_start_date).toISOString().split("T")[0]
            : "";

        return {
            id: user.id,
            userName: user.user_name,
            userEmail: user.user_email,
            userBusinessEmail: user.user_business_email || "",
            userType: user.user_type || "Usuario",
            groups,
            userDocumentTypes: user.user_document_types || "",
            userDocumentNumber: user.user_document_number || "",
            userPhone: user.user_phone || "",
            userAddress: user.user_address || "",
            userStartDate: startDate,
            userAvatarUrl: user.user_avatar_url || null,
            backupEmail: user.backup_email || "",
            twoFactorEnabled: Boolean(user.two_factor_enabled),
            isActive: user.is_active,
            isSuperuser: user.is_superuser,
        };
    },

            async updateProfile(userId, { userPhone, userAddress, userAvatarUrl }) {
        const cleanPhone = String(userPhone ?? "").trim();
        const cleanAddress = String(userAddress ?? "").trim();
        const cleanAvatarUrl = userAvatarUrl ? String(userAvatarUrl).trim() : null;

        if (!/^[0-9]{10}$/.test(cleanPhone)) {
            const error = new Error("El teléfono debe tener exactamente 10 dígitos.");
            error.statusCode = 400;
            throw error;
        }

        if (cleanAddress.length < 5 || cleanAddress.length > 100) {
            const error = new Error("La dirección debe tener entre 5 y 100 caracteres.");
            error.statusCode = 400;
            throw error;
        }

        const updated = await authRepository.updateOwnContact(userId, {
            userPhone: cleanPhone,
            userAddress: cleanAddress,
            userAvatarUrl: cleanAvatarUrl,
        });

        if (!updated) {
            const error = new Error("Usuario no encontrado.");
            error.statusCode = 404;
            throw error;
        }

        return await this.getProfile(userId);
    },

    async checkRecoveryChallenge({ email }) {
        const user = await findActiveRecoveryUserOrThrow(email);
        const maskedPhone = maskPhoneHint(user.user_phone);
        return {
            email: user.user_email,
            requiresPhoneChallenge: Boolean(maskedPhone),
            maskedPhone,
            twoFactorEnabled: Boolean(user.two_factor_enabled),
        };
    },

    async requestPasswordReset({ email, phone }) {
        const user = await findActiveRecoveryUserOrThrow(email);
        const registeredPhoneDigits = normalizePhoneDigits(user.user_phone);
        let phoneVerified = false;

        if (registeredPhoneDigits.length >= 7) {
            const now = new Date();
            const lockUntil = user.recovery_locked_until
                ? new Date(user.recovery_locked_until)
                : null;
            if (lockUntil && now < lockUntil) {
                const mins = Math.ceil((lockUntil.getTime() - now.getTime()) / 60000);
                throw createHttpError(
                    `Demasiados intentos erróneos al verificar el teléfono. Intenta nuevamente en ${mins} minuto(s).`,
                    429
                );
            }
            if (lockUntil && now >= lockUntil) {
                await authRepository.resetRecoveryPhoneAttempts(user.id);
            }

            const submittedDigits = normalizePhoneDigits(phone);
            if (!submittedDigits || submittedDigits !== registeredPhoneDigits) {
                const updated = await authRepository.incrementRecoveryPhoneAttempts(
                    user.id,
                    MAX_RECOVERY_PHONE_ATTEMPTS,
                    LOCK_TIME_MINUTES
                );
                const remaining = Math.max(
                    0,
                    MAX_RECOVERY_PHONE_ATTEMPTS - (updated?.recovery_phone_attempts || 0)
                );
                throw createHttpError(
                    remaining > 0
                        ? `El número de teléfono no coincide con el registrado en esta cuenta. Te quedan ${remaining} intento(s).`
                        : "Superaste el límite de intentos de verificación telefónica. Espera 10 minutos.",
                    400,
                    { code: "PHONE_VERIFICATION_FAILED" }
                );
            }

            await authRepository.resetRecoveryPhoneAttempts(user.id);
            phoneVerified = true;
        }

        const pin = String(crypto.randomInt(100000, 1000000));
        const codeHash = await bcrypt.hash(pin, 10);

        const settings = await settingsRepository.getSettings().catch(() => null);
        const restaurantName = settings?.restaurant_name || "JAMF";

        const created = await authRepository.createPasswordResetCode(
            user.id,
            codeHash,
            RESET_CODE_TTL_MINUTES,
            phoneVerified
        );

        try {
            await mailService.sendPasswordResetCode({
                to: user.user_email,
                userName: user.user_name,
                pin,
                restaurantName,
                expiresMinutes: RESET_CODE_TTL_MINUTES,
            });
        } catch (mailError) {
            await authRepository.markResetCodeUsed(created.id).catch(() => {});
            throw mailError;
        }

        return {
            email: user.user_email,
            expiresMinutes: RESET_CODE_TTL_MINUTES,
            twoFactorEnabled: Boolean(user.two_factor_enabled),
        };
    },

    async verifyPasswordResetCode({ email, code }) {
        const cleanEmail = String(email ?? "").trim().toLowerCase();
        const cleanCode = String(code ?? "").trim();

        if (!cleanEmail || !/^\d{6}$/.test(cleanCode)) {
            throw createHttpError(
                "Debes ingresar un correo válido y el código PIN de 6 dígitos.",
                400
            );
        }

        const { user } = await verifyActiveResetRecordOrThrow(cleanEmail, cleanCode);
        return {
            valid: true,
            requiresTwoFactor: Boolean(user.two_factor_enabled && user.two_factor_secret),
        };
    },

    async resetPasswordWithCode({ email, code, newPassword, totpCode }) {
        const cleanEmail = String(email ?? "").trim().toLowerCase();
        const cleanCode = String(code ?? "").trim();
        const password = String(newPassword ?? "");

        if (!STRONG_PASSWORD_REGEX.test(password)) {
            throw createHttpError(
                "La nueva contraseña debe tener mínimo 10 caracteres, mayúscula, minúscula, número y símbolo.",
                400
            );
        }

        const { user, record } = await verifyActiveResetRecordOrThrow(
            cleanEmail,
            cleanCode
        );

        // Si el usuario activó 2FA, también se exige validar su Google Authenticator en el servidor
        await verifyUserTotpOrThrow(user, totpCode);

        const passwordHash = await bcrypt.hash(password, 10);
        await authRepository.updatePasswordAndUnlock(user.id, passwordHash);
        await authRepository.markResetCodeUsed(record.id);

        return { reset: true };
    },

    async setupTwoFactor(userId) {
        const user = await authRepository.findAuthUserById(userId);
        if (!user || !user.is_active) {
            throw createHttpError("Usuario no encontrado.", 404);
        }

        const settings = await settingsRepository.getSettings().catch(() => null);
        const issuer = settings?.restaurant_name || "RESTAURANTE JAMF";
        const secret = generateTotpSecret(20);
        const otpauthUrl = buildOtpAuthUrl({
            secret,
            accountEmail: user.user_email,
            issuer,
        });
        const qrDataUrl = await QRCode.toDataURL(otpauthUrl, {
            width: 240,
            margin: 1,
            color: { dark: "#111111", light: "#FFFFFF" },
        });

        await authRepository.saveTempTwoFactorSecret(
            user.id,
            encryptSecret(secret)
        );

        return {
            qrDataUrl,
            manualKey: secret,
            accountEmail: user.user_email,
            issuer,
        };
    },

    async enableTwoFactor(userId, { totpCode }) {
        const user = await authRepository.findAuthUserById(userId);
        if (!user || !user.is_active) {
            throw createHttpError("Usuario no encontrado.", 404);
        }
        if (!user.two_factor_temp_secret) {
            throw createHttpError(
                "Primero debes generar el código QR de activación 2FA.",
                400
            );
        }

        const secret = decryptSecret(user.two_factor_temp_secret);
        if (!(await verifyTotpTokenAccurate(secret, totpCode))) {
            throw createHttpError(
                "El código de 6 dígitos no coincide con la app autenticadora. Verifica que no haya vencido en tu celular.",
                400
            );
        }

        await authRepository.enableTwoFactor(user.id, encryptSecret(secret));
        return { twoFactorEnabled: true };
    },

    async disableTwoFactor(userId, { password, totpCode }) {
        const user = await authRepository.findAuthUserById(userId);
        if (!user || !user.is_active) {
            throw createHttpError("Usuario no encontrado.", 404);
        }
        if (!user.two_factor_enabled || !user.two_factor_secret) {
            throw createHttpError("La verificación en dos pasos no está activa.", 400);
        }

        const passwordMatch = await bcrypt.compare(
            String(password ?? ""),
            user.user_password
        );
        if (!passwordMatch) {
            throw createHttpError("La contraseña actual es incorrecta.", 401);
        }

        const secret = decryptSecret(user.two_factor_secret);
        if (!(await verifyTotpTokenAccurate(secret, totpCode))) {
            throw createHttpError(
                "El código de 6 dígitos de tu app autenticadora es incorrecto.",
                401
            );
        }

        await authRepository.disableTwoFactor(user.id);
        return { twoFactorEnabled: false };
    },

    async submitSupportRequest(payload = {}) {
        const senderName = String(payload.senderName ?? "").trim();
        const senderEmail = String(payload.senderEmail ?? "").trim().toLowerCase();
        const category = String(payload.category ?? "").trim();
        const description = String(payload.description ?? "").trim();
        const justification = String(payload.justification ?? "").trim();
        const proposal = String(payload.proposal ?? "").trim();

        if (senderName.length < 3 || senderName.length > 80) {
            const err = new Error("Ingresa tu nombre completo (mínimo 3 caracteres).");
            err.statusCode = 400;
            throw err;
        }
        if (!senderEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(senderEmail)) {
            const err = new Error("Ingresa un correo válido para poder responderte.");
            err.statusCode = 400;
            throw err;
        }
        if (!category) {
            const err = new Error("Selecciona el tipo de solicitud o categoría.");
            err.statusCode = 400;
            throw err;
        }
        if (description.length < 15) {
            const err = new Error(
                "La descripción es demasiado corta. Explica claramente la situación (mínimo 15 caracteres)."
            );
            err.statusCode = 400;
            throw err;
        }
        if (justification.length < 10) {
            const err = new Error(
                "Incluye una justificación o impacto válido (mínimo 10 caracteres)."
            );
            err.statusCode = 400;
            throw err;
        }

        const settings = await settingsRepository.getSettings().catch(() => null);
        const restaurantName = settings?.restaurant_name || "RESTAURANTE JAMF";
        const supportName = settings?.support_name || "Soporte Técnico JAMF";
        const supportEmail =
            settings?.support_email ||
            process.env.SMTP_USER ||
            "sistemaposjamf@gmail.com";

        await mailService.sendSupportTicket({
            to: supportEmail,
            supportName,
            restaurantName,
            senderName,
            senderEmail,
            category,
            description,
            justification,
            proposal,
        });

        return {
            sent: true,
            supportEmail,
            supportName,
        };
    },
};