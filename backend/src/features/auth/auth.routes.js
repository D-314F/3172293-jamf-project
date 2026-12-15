import { Router } from "express";
import { authController } from "./auth.controller.js";
import authenticateToken from "../../middlewares/auth.middleware.js";

const router = Router();

// POST /api/auth/login
router.post("/login", authController.login);

// POST /api/auth/forgot-password
router.post("/forgot-password", authController.forgotPassword);

// POST /api/auth/verify-reset-code
router.post("/verify-reset-code", authController.verifyResetCode);

// POST /api/auth/reset-password
router.post("/reset-password", authController.resetPassword);

// POST /api/auth/support-request
router.post("/support-request", authController.submitSupportRequest);

// GET /api/auth/profile
router.get("/profile", authenticateToken, authController.getProfile);

// PUT /api/auth/profile
router.put("/profile", authenticateToken, authController.updateProfile);

export default router;