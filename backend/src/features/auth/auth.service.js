import crypto from "crypto";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { authRepository } from "./auth.repository.js";
import { settingsRepository } from "../settings/settings.repository.js";
import { mailService } from "../../shared/services/mail.service.js";

// Tiempo de bloqueo: exactamente 10 minutos (600 segundos)
// TIP PARA SUSTENTACIÓN: Puedes cambiar el 10 por 1 para que el instructor lo vea en vivo rápido
const LOCK_TIME_MINUTES = 10;
const RESET_CODE_TTL_MINUTES = 10;
const MAX_RESET_CODE_ATTEMPTS = 5;
const STRONG_PASSWORD_REGEX =
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{10,}$/;

export const authService = {
    async login({ email, password }) {
        const user = await authRepository.findByEmail(email);

        if (!user) {
            const error = new Error("Credenciales inválidas.");
            error.statusCode = 401;
            throw error;
        }

        // 1. Validar si la cuenta está bloqueada temporalmente
        if (user.is_locked) {
            const now = new Date();
            const lockTime = user.locked_until ? new Date(user.locked_until) : null;

            if (lockTime && now < lockTime) {
                const secondsLeft = Math.ceil((lockTime.getTime() - now.getTime()) / 1000);
                const minutesLeft = Math.ceil(secondsLeft / 60);

                const error = new Error(
                    `Cuenta bloqueada tras 3 intentos fallidos consecutivos. Podrás intentar de nuevo en ${minutesLeft} minuto(s).`
                );
                error.code = "ACCOUNT_LOCKED";
                error.secondsLeft = secondsLeft;
                error.lockedUntil = lockTime.toISOString();
                error.statusCode = 423;
                throw error;
            } else {
                // Ya pasaron los 10 minutos: DESBLOQUEO AUTOMÁTICO
                await authRepository.resetFailedAttempts(user.id);
                user.failed_attempts = 0;
                user.is_locked = false;
                user.locked_until = null;
            }
        }

        if (!user.is_active) {
            const error = new Error("Usuario inactivo. Contacte al administrador.");
            error.statusCode = 403;
            throw error;
        }

        const isMatch = await bcrypt.compare(password, user.user_password);

        if (!isMatch) {
            const updated = await authRepository.incrementFailedAttempts(user.id, LOCK_TIME_MINUTES);
            const attempts = updated.failed_attempts;

            if (updated.is_locked || attempts >= 3) {
                const lockTime = updated.locked_until ? new Date(updated.locked_until) : null;
                const secondsLeft = lockTime 
                    ? Math.ceil((lockTime.getTime() - Date.now()) / 1000) 
                    : LOCK_TIME_MINUTES * 60;

                const error = new Error("Cuenta bloqueada tras 3 intentos fallidos consecutivos.");
                error.code = "ACCOUNT_LOCKED";
                error.attempts = 3;
                error.remaining = 0;
                error.secondsLeft = secondsLeft;
                error.lockedUntil = updated.locked_until;
                error.statusCode = 423;
                throw error;
            }

            const remaining = 3 - attempts;
            const error = new Error("Credenciales inválidas.");
            error.code = "INVALID_CREDENTIALS";
            error.attempts = attempts;
            error.remaining = remaining;
            error.statusCode = 401;
            throw error;
        }

        if (user.failed_attempts > 0 || user.is_locked) {
            await authRepository.resetFailedAttempts(user.id);
        }

        const token = jwt.sign(
            { id: user.id, email: user.user_email },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES },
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

    async requestPasswordReset({ email }) {
        const cleanEmail = String(email ?? "").trim().toLowerCase();
        if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
            const error = new Error("Por favor, ingresa un correo electrónico válido.");
            error.statusCode = 400;
            throw error;
        }

        // Verifica que el correo pertenezca a un usuario registrado en ESTE restaurante
        const user = await authRepository.findByEmail(cleanEmail);
        if (!user) {
            const error = new Error(
                "Este correo no se encuentra registrado en este restaurante."
            );
            error.statusCode = 404;
            error.code = "EMAIL_NOT_REGISTERED";
            throw error;
        }

        if (!user.is_active) {
            const error = new Error(
                "Tu cuenta se encuentra inactiva. Contacta al administrador del restaurante."
            );
            error.statusCode = 403;
            error.code = "ACCOUNT_INACTIVE";
            throw error;
        }

        const pin = String(crypto.randomInt(100000, 1000000));
        const codeHash = await bcrypt.hash(pin, 10);

        const settings = await settingsRepository.getSettings().catch(() => null);
        const restaurantName = settings?.restaurant_name || "JAMF";

        const created = await authRepository.createPasswordResetCode(
            user.id,
            codeHash,
            RESET_CODE_TTL_MINUTES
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
            // Si el envío SMTP falla, invalida el código recién creado para no dejar códigos huérfanos
            await authRepository.markResetCodeUsed(created.id).catch(() => {});
            throw mailError;
        }

        return {
            email: user.user_email,
            expiresMinutes: RESET_CODE_TTL_MINUTES,
        };
    },

    async verifyPasswordResetCode({ email, code }) {
        const cleanEmail = String(email ?? "").trim().toLowerCase();
        const cleanCode = String(code ?? "").trim();

        if (!cleanEmail || !/^\d{6}$/.test(cleanCode)) {
            const error = new Error(
                "Debes ingresar un correo válido y el código PIN de 6 dígitos."
            );
            error.statusCode = 400;
            throw error;
        }

        const user = await authRepository.findByEmail(cleanEmail);
        if (!user || !user.is_active) {
            const error = new Error("El código ingresado es incorrecto o ha expirado.");
            error.statusCode = 400;
            throw error;
        }

        const record = await authRepository.findLatestActiveResetCode(user.id);
        if (!record) {
            const error = new Error(
                "El código ha expirado o ya fue utilizado. Solicita uno nuevo."
            );
            error.statusCode = 400;
            throw error;
        }

        const isValid = await bcrypt.compare(cleanCode, record.code_hash);
        if (!isValid) {
            const updated = await authRepository.incrementResetCodeAttempts(record.id);
            const remaining = Math.max(0, MAX_RESET_CODE_ATTEMPTS - (updated?.attempts || 0));
            const error = new Error(
                remaining > 0
                    ? `Código PIN incorrecto. Te quedan ${remaining} intento(s).`
                    : "Superaste el máximo de intentos. Solicita un nuevo código PIN."
            );
            error.statusCode = 400;
            throw error;
        }

        return { valid: true };
    },

    async resetPasswordWithCode({ email, code, newPassword }) {
        const cleanEmail = String(email ?? "").trim().toLowerCase();
        const cleanCode = String(code ?? "").trim();
        const password = String(newPassword ?? "");

        if (!STRONG_PASSWORD_REGEX.test(password)) {
            const error = new Error(
                "La nueva contraseña debe tener mínimo 10 caracteres, mayúscula, minúscula, número y símbolo."
            );
            error.statusCode = 400;
            throw error;
        }

        const user = await authRepository.findByEmail(cleanEmail);
        if (!user || !user.is_active) {
            const error = new Error("El código ingresado es incorrecto o ha expirado.");
            error.statusCode = 400;
            throw error;
        }

        const record = await authRepository.findLatestActiveResetCode(user.id);
        if (!record) {
            const error = new Error(
                "El código ha expirado o ya fue utilizado. Solicita uno nuevo."
            );
            error.statusCode = 400;
            throw error;
        }

        const isValid = await bcrypt.compare(cleanCode, record.code_hash);
        if (!isValid) {
            await authRepository.incrementResetCodeAttempts(record.id);
            const error = new Error("El código PIN ingresado no es válido.");
            error.statusCode = 400;
            throw error;
        }

        const passwordHash = await bcrypt.hash(password, 10);
        await authRepository.updatePasswordAndUnlock(user.id, passwordHash);
        await authRepository.markResetCodeUsed(record.id);

        return { reset: true };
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