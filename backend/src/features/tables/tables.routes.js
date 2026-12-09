import { Router } from "express";
import { tablesController } from "./tables.controller.js";
import authenticateToken from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/permission.middleware.js";

const router = Router();

// GET /api/tables -> Ver pisos y mesas (cualquier empleado autenticado puede seleccionar mesa)
router.get("/", authenticateToken, tablesController.getAll);

// Acciones estructurales sobre pisos y mesas -> SOLO Administrador
router.post(
    "/",
    authenticateToken,
    requireRole("administrador"),
    tablesController.createTable
);

router.post(
    "/floors",
    authenticateToken,
    requireRole("administrador"),
    tablesController.createFloor
);

router.put(
    "/floors/:id",
    authenticateToken,
    requireRole("administrador"),
    tablesController.updateFloor
);

router.delete(
    "/floors/:id",
    authenticateToken,
    requireRole("administrador"),
    tablesController.deleteFloor
);

router.put(
    "/layout",
    authenticateToken,
    requireRole("administrador"),
    tablesController.updateLayout
);

router.delete(
    "/:id",
    authenticateToken,
    requireRole("administrador"),
    tablesController.deleteTable
);

export default router;
