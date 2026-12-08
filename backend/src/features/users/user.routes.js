import { Router } from "express";
import { userController } from "./user.controller.js";
import authenticateToken from "../../middlewares/auth.middleware.js";
import requirePermission from "../../middlewares/permission.middleware.js";

const router = Router();

// GET /api/users -> Listar todos los usuarios (Protegido con JWT)
router.get("/", authenticateToken, userController.getAll);

// POST /api/users -> Crear usuario (Público para auto-registro de clientes / Admin)
router.post("/", userController.create);

// GET /api/users/:id -> Obtener usuario por ID (Protegido por JWT + permiso)
router.get(
    "/:id",
    authenticateToken,
    requirePermission("view_users", "update_users", "list_users"),
    userController.getById
);

// PUT /api/users/:id -> Actualizar usuario o cambiar estado (Protegido por JWT + permiso)
router.put(
    "/:id",
    authenticateToken,
    requirePermission("update_users", "toggle_users"),
    userController.update
);

export default router;
