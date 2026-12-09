import { Router } from "express";
import { providerController } from "./provider.controller.js";
import authenticateToken from "../../middlewares/auth.middleware.js";
import requirePermission from "../../middlewares/permission.middleware.js";

const router = Router();

// GET /api/providers -> Listar proveedores (Requiere sesión iniciada)
router.get("/", authenticateToken, providerController.getAll);

// POST /api/providers -> Registrar proveedor (JWT + permiso create_providers)
router.post(
    "/",
    authenticateToken,
    requirePermission("create_providers"),
    providerController.create
);

// GET /api/providers/:id -> Ver detalle de proveedor
router.get(
    "/:id",
    authenticateToken,
    requirePermission("view_providers", "update_providers", "list_providers"),
    providerController.getById
);

// PUT /api/providers/:id -> Actualizar proveedor o cambiar estado
router.put(
    "/:id",
    authenticateToken,
    requirePermission("update_providers", "toggle_providers"),
    providerController.update
);

export default router;
