import { pool } from "../../config/db.js";

/**
 * Verifica si un usuario tiene el flag `is_superuser = true` (Propietario / Superadmin).
 */
const isSuperuser = async (userId) => {
  const superRes = await pool.query(
    "SELECT is_superuser FROM users WHERE id = $1",
    [userId]
  );
  return superRes.rows[0]?.is_superuser === true;
};

/**
 * Evalúa los permisos efectivos de un usuario:
 * 1) Si es `is_superuser = true` (Propietario / Superadmin), tiene acceso TOTAL e inmutable
 *    a todos los permisos actuales y futuros registrados en la tabla `permissions`.
 * 2) Si tiene registros explícitos en `user_permissions`, esos permisos individuales mandan
 *    (permite personalizar o quitar permisos a un usuario específico desde PermissionForm).
 * 3) Si no tiene registros en `user_permissions`, hereda los permisos de su grupo (`user_groups` o `groups` por `user_type`).
 */
const getUserEffectivePermissions = async (userId) => {
  if (await isSuperuser(userId)) {
    const allRes = await pool.query(
      "SELECT permission_id, permission_name, permission_codename FROM permissions ORDER BY permission_id ASC"
    );
    return allRes.rows;
  }

  const individualRes = await pool.query(
    `SELECT p.permission_id, p.permission_name, p.permission_codename
     FROM user_permissions up
     INNER JOIN permissions p ON p.permission_id = up.permission_id
     WHERE up.user_id = $1`,
    [userId]
  );

  if (individualRes.rowCount > 0) {
    return individualRes.rows;
  }

  const groupRes = await pool.query(
    `SELECT DISTINCT p.permission_id, p.permission_name, p.permission_codename
     FROM permissions p
     WHERE p.permission_id IN (
       SELECT gp.permission_id
       FROM user_groups ug
       INNER JOIN group_permissions gp ON gp.group_id = ug.group_id
       WHERE ug.user_id = $1

       UNION

       SELECT gp.permission_id
       FROM users u
       INNER JOIN groups g ON LOWER(g.group_name) = LOWER(u.user_type)
       INNER JOIN group_permissions gp ON gp.group_id = g.group_id
       WHERE u.id = $1
     )`,
    [userId]
  );

  if (groupRes.rowCount > 0) {
    return groupRes.rows;
  }

  return [];
};

const userHasPermission = async (userId, permissionCode) => {
  if (await isSuperuser(userId)) {
    return true;
  }

  const effectivePermissions = await getUserEffectivePermissions(userId);
  return effectivePermissions.some(
    (p) => p.permission_codename === permissionCode
  );
};

export default { isSuperuser, getUserEffectivePermissions, userHasPermission };
