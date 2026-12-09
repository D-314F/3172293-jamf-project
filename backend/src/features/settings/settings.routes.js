import express from "express";
import authenticateToken from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/permission.middleware.js";
import { settingsController } from "./settings.controller.js";

const router = express.Router();

// Lectura abierta para que Home, Footer y recibos carguen el branding dinámico
router.get("/", settingsController.getSettings);

// Edición exclusiva para el Administrador del restaurante
router.put(
    "/",
    authenticateToken,
    requireRole("administrador"),
    settingsController.updateSettings
);

export default router;
