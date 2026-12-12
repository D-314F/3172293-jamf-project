import { Router } from "express";
import { dishController } from "./dish.controller.js";
import authenticateToken from "../../middlewares/auth.middleware.js";
import requirePermission from "../../middlewares/permission.middleware.js";
import { validateBody } from "../../middlewares/validate.middleware.js";
import { createDishSchema, updateDishSchema } from "./dish.schema.js";

const router = Router();

// GET /api/dishes -> Lectura pública de la carta gastronómica
router.get("/", dishController.getAll);

// GET /api/dishes/trending -> Platillos más vendidos según órdenes pagadas
router.get("/trending", dishController.getTrending);

// POST /api/dishes -> Crear platillo (Protegido por JWT + permiso + esquema Joi)
router.post(
    "/",
    authenticateToken,
    requirePermission("create_dishes"),
    validateBody(createDishSchema),
    dishController.create
);

// GET /api/dishes/:id -> Lectura de detalle de platillo
router.get("/:id", dishController.getById);

// PUT /api/dishes/:id -> Actualizar platillo o cambiar estado (Protegido por JWT + permiso + Joi)
router.put(
    "/:id",
    authenticateToken,
    requirePermission("update_dishes", "toggle_dishes"),
    validateBody(updateDishSchema),
    dishController.update
);

export default router;
