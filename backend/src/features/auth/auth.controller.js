import { authService } from "./auth.service.js";

export const authController = {
    async login(req, res) {
        try {
            const result = await authService.login(req.body);

            res.status(200).json({
                message: result.requiresTwoFactor
                    ? "Verificación de dos pasos requerida"
                    : "Login exitoso",
                ...result,
            });
        } catch (err) {
            const status = err.statusCode || 401;
            res.status(status).json({
                error: err.message,
                code: err.code || "AUTH_ERROR",
                attempts: err.attempts,
                remaining: err.remaining,
                secondsLeft: err.secondsLeft,
                lockedUntil: err.lockedUntil,
            });
        }
    },

    async verifyLoginTwoFactor(req, res) {
        try {
            const result = await authService.verifyLoginTwoFactor(req.body);
            res.status(200).json({
                message: "Login exitoso",
                ...result,
            });
        } catch (err) {
            const status = err.statusCode || 401;
            res.status(status).json({
                error: err.message,
                code: err.code || "AUTH_ERROR",
                attempts: err.attempts,
                remaining: err.remaining,
                secondsLeft: err.secondsLeft,
                lockedUntil: err.lockedUntil,
            });
        }
    },

        async getProfile(req, res) {
        try {
            const profile = await authService.getProfile(req.user.id);
            res.status(200).json(profile);
        } catch (err) {
            const status = err.statusCode || 500;
            res.status(status).json({ error: err.message });
        }
    },

        async updateProfile(req, res) {
        try {
            // Toma el id únicamente del JWT verificado, nunca de la URL o del body
            const updatedProfile = await authService.updateProfile(req.user.id, req.body);
            res.status(200).json({
                message: "Datos de contacto actualizados correctamente",
                profile: updatedProfile,
            });
        } catch (err) {
            const status = err.statusCode || 500;
            res.status(status).json({ error: err.message });
        }
    },

    async forgotPasswordChallenge(req, res) {
        try {
            const result = await authService.checkRecoveryChallenge(req.body);
            res.status(200).json(result);
        } catch (err) {
            const status = err.statusCode || 400;
            res.status(status).json({
                error: err.message,
                code: err.code || "RECOVERY_CHALLENGE_ERROR",
            });
        }
    },

    async forgotPassword(req, res) {
        try {
            const result = await authService.requestPasswordReset(req.body);
            res.status(200).json({
                message: "Código PIN de 6 dígitos enviado a tu correo electrónico.",
                ...result,
            });
        } catch (err) {
            const status = err.statusCode || 500;
            res.status(status).json({
                error: err.message,
                code: err.code || "FORGOT_PASSWORD_ERROR",
            });
        }
    },

    async verifyResetCode(req, res) {
        try {
            const result = await authService.verifyPasswordResetCode(req.body);
            res.status(200).json({
                message: "Código PIN verificado correctamente.",
                ...result,
            });
        } catch (err) {
            const status = err.statusCode || 400;
            res.status(status).json({ error: err.message });
        }
    },

    async resetPassword(req, res) {
        try {
            const result = await authService.resetPasswordWithCode(req.body);
            res.status(200).json({
                message: "Contraseña restablecida correctamente.",
                ...result,
            });
        } catch (err) {
            const status = err.statusCode || 400;
            res.status(status).json({ error: err.message });
        }
    },

    async submitSupportRequest(req, res) {
        try {
            const result = await authService.submitSupportRequest(req.body);
            res.status(200).json({
                message: `Solicitud enviada correctamente a ${result.supportEmail}.`,
                ...result,
            });
        } catch (err) {
            const status = err.statusCode || 400;
            res.status(status).json({ error: err.message });
        }
    },

    async setupTwoFactor(req, res) {
        try {
            const data = await authService.setupTwoFactor(req.user.id);
            res.status(200).json(data);
        } catch (err) {
            res.status(err.statusCode || 400).json({ error: err.message });
        }
    },

    async enableTwoFactor(req, res) {
        try {
            const data = await authService.enableTwoFactor(req.user.id, req.body);
            res.status(200).json({
                message: "Autenticación en dos pasos (2FA) activada correctamente.",
                ...data,
            });
        } catch (err) {
            res.status(err.statusCode || 400).json({ error: err.message });
        }
    },

    async disableTwoFactor(req, res) {
        try {
            const data = await authService.disableTwoFactor(req.user.id, req.body);
            res.status(200).json({
                message: "Autenticación en dos pasos (2FA) desactivada.",
                ...data,
            });
        } catch (err) {
            res.status(err.statusCode || 400).json({ error: err.message });
        }
    },
};