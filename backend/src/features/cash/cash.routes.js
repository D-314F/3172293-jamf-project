import { Router } from "express";
import { cashController } from "./cash.controller.js";
import authenticateToken from "../../middlewares/auth.middleware.js";
import requirePermission, { requireRole } from "../../middlewares/permission.middleware.js";

const router = Router();

// GET /api/cash-shifts -> Cajas físicas registradas, cajas abiertas, pendientes de hoy e historial
router.get(
    "/",
    authenticateToken,
    requirePermission("list_orders", "update_orders", "toggle_orders"),
    cashController.getOverview
);

// POST /api/cash-shifts/registers -> Crear una nueva caja física (SOLO Administrador)
router.post(
    "/registers",
    authenticateToken,
    requireRole("administrador"),
    cashController.createRegister
);

// POST /api/cash-shifts/open -> Abrir un nuevo turno en una caja física específica
router.post(
    "/open",
    authenticateToken,
    requirePermission("update_orders", "toggle_orders", "create_orders"),
    cashController.openShift
);

// POST /api/cash-shifts/:id/close -> Realizar arqueo y cierre del turno actual
router.post(
    "/:id/close",
    authenticateToken,
    requirePermission("update_orders", "toggle_orders"),
    cashController.closeShift
);

export default router;
