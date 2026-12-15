import accessService from "../features/access/access.service.js";
import { pool } from "../config/db.js";

/**
 * Middleware RBAC: permite el acceso si el usuario autenticado tiene
 * AL MENOS UNO de los permisos indicados (permission_codename).
 */
const requirePermission = (...permissionCodes) => {
    const codes = permissionCodes.flat().filter(Boolean);

    return async (req, res, next) => {
        try {
            const userId = req.user?.id;
            if (!userId) {
                return res.status(401).json({ error: "No autenticado" });
            }

            for (const code of codes) {
                const granted = await accessService.hasPermission(userId, code);
                if (granted) {
                    return next();
                }
            }

            return res.status(403).json({
                error: `No tienes permiso para realizar esta acción (${codes.join(" o ")})`,
            });
        } catch (err) {
            return res.status(500).json({ error: err.message });
        }
    };
};

/**
 * Middleware de Rol: restringe acciones estructurales (ej. editar el mapa de mesas y pisos)
 * únicamente a los roles permitidos (ej. "administrador").
 */
export const requireRole = (...allowedRoles) => {
    const normalizedAllowed = allowedRoles
        .flat()
        .map((r) => String(r || "").trim().toLowerCase())
        .filter(Boolean);

    return async (req, res, next) => {
        try {
            const userId = req.user?.id;
            if (!userId) {
                return res.status(401).json({ error: "No autenticado" });
            }

            const result = await pool.query(
                `SELECT u.user_type,
                        u.is_superuser,
                        ARRAY_REMOVE(ARRAY_AGG(LOWER(TRIM(g.group_name))), NULL) AS group_names
                 FROM public.users u
                 LEFT JOIN public.user_groups ug ON ug.user_id = u.id
                 LEFT JOIN public.groups g ON g.group_id = ug.group_id
                 WHERE u.id = $1
                 GROUP BY u.id, u.user_type, u.is_superuser`,
                [Number(userId)]
            );

            const row = result.rows[0];
            if (!row) {
                return res.status(401).json({ error: "Usuario no encontrado" });
            }

            if (row.is_superuser === true) {
                return next();
            }

            const userType = String(row.user_type || "").trim().toLowerCase();
            const groupNames = Array.isArray(row.group_names) ? row.group_names : [];

            const hasRole =
                normalizedAllowed.includes(userType) ||
                groupNames.some((g) => normalizedAllowed.includes(g));

            if (!hasRole) {
                return res.status(403).json({
                    error: "Acceso restringido: esta acción solo está permitida para el rol Administrador.",
                });
            }

            return next();
        } catch (err) {
            return res.status(500).json({ error: err.message });
        }
    };
};

export default requirePermission;
