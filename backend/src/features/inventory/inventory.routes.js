import { Router } from "express";
import { inventoryController } from "./inventory.controller.js";
import authenticateToken from "../../middlewares/auth.middleware.js";
import requirePermission from "../../middlewares/permission.middleware.js";

const router = Router();

// GET /api/inventory -> Listar insumos (Requiere sesión iniciada)
router.get("/", authenticateToken, inventoryController.getAll);

// POST /api/inventory -> Registrar insumo (JWT + permiso create_inventory)
router.post(
    "/",
    authenticateToken,
    requirePermission("create_inventory"),
    inventoryController.create
);

// GET /api/inventory/:id -> Ver detalle de insumo
router.get(
    "/:id",
    authenticateToken,
    requirePermission("view_inventory", "update_inventory", "list_inventory"),
    inventoryController.getById
);

// PUT /api/inventory/:id -> Actualizar insumo o cambiar estado
router.put(
    "/:id",
    authenticateToken,
    requirePermission("update_inventory", "toggle_inventory"),
    inventoryController.update
);

export default router;
