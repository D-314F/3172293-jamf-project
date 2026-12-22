import { Router } from "express";
import { authController } from "./auth.controller.js";
import authenticateToken from "../../middlewares/auth.middleware.js";

const router = Router();

// POST /api/auth/login
router.post("/login", authController.login);

// POST /api/auth/login/verify-2fa
router.post("/login/verify-2fa", authController.verifyLoginTwoFactor);

// POST /api/auth/forgot-password/challenge
router.post("/forgot-password/challenge", authController.forgotPasswordChallenge);

// POST /api/auth/forgot-password
router.post("/forgot-password", authController.forgotPassword);

// POST /api/auth/verify-reset-code
router.post("/verify-reset-code", authController.verifyResetCode);

// POST /api/auth/reset-password
router.post("/reset-password", authController.resetPassword);

// POST /api/auth/support-request
router.post("/support-request", authController.submitSupportRequest);

// 2FA TOTP (autenticado)
router.post("/2fa/setup", authenticateToken, authController.setupTwoFactor);
router.post("/2fa/enable", authenticateToken, authController.enableTwoFactor);
router.post("/2fa/disable", authenticateToken, authController.disableTwoFactor);

// GET /api/auth/profile
router.get("/profile", authenticateToken, authController.getProfile);

// PUT /api/auth/profile
router.put("/profile", authenticateToken, authController.updateProfile);

export default router;