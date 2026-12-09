import { Router } from "express";
import { orderController } from "./order.controller.js";
import authenticateToken from "../../middlewares/auth.middleware.js";
import requirePermission from "../../middlewares/permission.middleware.js";
import { validateBody } from "../../middlewares/validate.middleware.js";
import { createOrderSchema } from "./order.schema.js";

const router = Router();

// GET /api/orders -> Listar órdenes (Requiere sesión iniciada)
router.get("/", authenticateToken, orderController.getAll);

// POST /api/orders -> Crear orden (JWT + permiso create_orders + validación Joi)
router.post(
    "/",
    authenticateToken,
    requirePermission("create_orders"),
    validateBody(createOrderSchema),
    orderController.create
);

// GET /api/orders/:id -> Obtener orden por ID
router.get(
    "/:id",
    authenticateToken,
    requirePermission("view_orders", "update_orders", "list_orders"),
    orderController.getById
);

// PUT /api/orders/:id -> Actualizar orden / cobrar / cambiar estado
router.put(
    "/:id",
    authenticateToken,
    requirePermission("update_orders", "toggle_orders"),
    orderController.update
);

export default router;
