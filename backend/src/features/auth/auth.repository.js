import { pool } from "../../config/db.js";

export const authRepository = {
    // Busca usuario por correo (ignora mayúsculas/minúsculas)
    async findByEmail(userEmail) {
        const query = `
            SELECT id, user_name, user_email, user_phone, backup_email,
                   user_password, is_active, failed_attempts, is_locked, locked_until,
                   two_factor_enabled, two_factor_secret, two_factor_temp_secret,
                   recovery_phone_attempts, recovery_locked_until
            FROM users
            WHERE LOWER(user_email) = LOWER($1)
            LIMIT 1;
        `;

        const result = await pool.query(query, [userEmail]);
        return result.rows[0];
    },

    async findAuthUserById(userId) {
        const query = `
            SELECT id, user_name, user_email, user_phone, backup_email,
                   user_password, is_active, failed_attempts, is_locked, locked_until,
                   two_factor_enabled, two_factor_secret, two_factor_temp_secret
            FROM users
            WHERE id = $1
            LIMIT 1;
        `;
        const result = await pool.query(query, [Number(userId)]);
        return result.rows[0];
    },

    // Incrementa intentos; al tercer intento bloquea y calcula 10 minutos
    async incrementFailedAttempts(userId, lockMinutes = 10) {
        const query = `
            UPDATE users
            SET failed_attempts = COALESCE(failed_attempts, 0) + 1,
                is_locked = CASE WHEN COALESCE(failed_attempts, 0) + 1 >= 3 THEN TRUE ELSE FALSE END,
                locked_until = CASE 
                    WHEN COALESCE(failed_attempts, 0) + 1 >= 3 
                    THEN NOW() + ($2 || ' minutes')::INTERVAL 
                    ELSE NULL 
                END
            WHERE id = $1
            RETURNING failed_attempts, is_locked, locked_until;
        `;

        const result = await pool.query(query, [userId, lockMinutes]);
        return result.rows[0];
    },

    // Reinicia intentos y limpia el bloqueo
    async resetFailedAttempts(userId) {
        const query = `
            UPDATE users
            SET failed_attempts = 0,
                is_locked = FALSE,
                locked_until = NULL
            WHERE id = $1;
        `;

        await pool.query(query, [userId]);
    },

    // Obtiene el perfil completo del usuario autenticado
    async findProfileById(userId) {
        const query = `
            SELECT
                u.id,
                u.user_name,
                u.user_type,
                u.user_document_types,
                u.user_document_number,
                u.user_business_email,
                u.user_email,
                u.user_phone,
                u.user_address,
                u.user_start_date,
                u.user_avatar_url,
                u.backup_email,
                u.two_factor_enabled,
                u.is_active,
                u.is_staff,
                u.is_superuser,
                ARRAY_REMOVE(ARRAY_AGG(DISTINCT g_ug.group_name), NULL) AS user_groups_list,
                ARRAY_REMOVE(ARRAY_AGG(DISTINCT g_ut.group_name), NULL) AS role_groups_list
            FROM users u
            LEFT JOIN user_groups ug ON ug.user_id = u.id
            LEFT JOIN groups g_ug ON g_ug.group_id = ug.group_id
            LEFT JOIN groups g_ut ON LOWER(g_ut.group_name) = LOWER(u.user_type)
            WHERE u.id = $1
            GROUP BY u.id
            LIMIT 1;
        `;

        const result = await pool.query(query, [userId]);
        return result.rows[0];
    },

    // Actualiza únicamente los datos de contacto y avatar propios del usuario autenticado
    async updateOwnContact(userId, { userPhone, userAddress, userAvatarUrl = null }) {
        const query = `
            UPDATE users
            SET user_phone = $1,
                user_address = $2,
                user_avatar_url = COALESCE($3, user_avatar_url)
            WHERE id = $4
            RETURNING id;
        `;

        const result = await pool.query(query, [
            userPhone,
            userAddress,
            userAvatarUrl,
            userId,
        ]);
        return result.rows[0];
    },

    // Invalida códigos anteriores y crea un nuevo código OTP con expiración
    async createPasswordResetCode(userId, codeHash, ttlMinutes = 10, phoneVerified = false) {
        await pool.query(
            `UPDATE password_reset_codes
             SET used_at = NOW()
             WHERE user_id = $1 AND used_at IS NULL`,
            [userId]
        );

        const result = await pool.query(
            `INSERT INTO password_reset_codes (user_id, code_hash, expires_at, phone_verified)
             VALUES ($1, $2, NOW() + ($3 || ' minutes')::INTERVAL, $4)
             RETURNING id, expires_at`,
            [userId, codeHash, ttlMinutes, Boolean(phoneVerified)]
        );
        return result.rows[0];
    },

    // Busca el código OTP activo (no usado y vigente) más reciente del usuario
    async findLatestActiveResetCode(userId) {
        const result = await pool.query(
            `SELECT id, user_id, code_hash, expires_at, attempts, used_at, phone_verified
             FROM password_reset_codes
             WHERE user_id = $1
               AND used_at IS NULL
               AND expires_at > NOW()
             ORDER BY created_at DESC
             LIMIT 1`,
            [userId]
        );
        return result.rows[0] || null;
    },

    async incrementRecoveryPhoneAttempts(userId, maxAttempts = 5, lockMinutes = 10) {
        const result = await pool.query(
            `UPDATE users
             SET recovery_phone_attempts = COALESCE(recovery_phone_attempts, 0) + 1,
                 recovery_locked_until = CASE
                     WHEN COALESCE(recovery_phone_attempts, 0) + 1 >= $2
                     THEN NOW() + ($3 || ' minutes')::INTERVAL
                     ELSE recovery_locked_until
                 END
             WHERE id = $1
             RETURNING recovery_phone_attempts, recovery_locked_until`,
            [userId, maxAttempts, lockMinutes]
        );
        return result.rows[0];
    },

    async resetRecoveryPhoneAttempts(userId) {
        await pool.query(
            `UPDATE users
             SET recovery_phone_attempts = 0,
                 recovery_locked_until = NULL
             WHERE id = $1`,
            [userId]
        );
    },

    async saveTempTwoFactorSecret(userId, encryptedSecret) {
        await pool.query(
            `UPDATE users
             SET two_factor_temp_secret = $1
             WHERE id = $2`,
            [encryptedSecret, userId]
        );
    },

    async enableTwoFactor(userId, encryptedSecret) {
        await pool.query(
            `UPDATE users
             SET two_factor_enabled = TRUE,
                 two_factor_secret = $1,
                 two_factor_temp_secret = NULL
             WHERE id = $2`,
            [encryptedSecret, userId]
        );
    },

    async disableTwoFactor(userId) {
        await pool.query(
            `UPDATE users
             SET two_factor_enabled = FALSE,
                 two_factor_secret = NULL,
                 two_factor_temp_secret = NULL
             WHERE id = $1`,
            [userId]
        );
    },

    async incrementResetCodeAttempts(codeId) {
        const result = await pool.query(
            `UPDATE password_reset_codes
             SET attempts = attempts + 1,
                 used_at = CASE WHEN attempts + 1 >= 5 THEN NOW() ELSE used_at END
             WHERE id = $1
             RETURNING attempts, used_at`,
            [codeId]
        );
        return result.rows[0];
    },

    async markResetCodeUsed(codeId) {
        await pool.query(
            `UPDATE password_reset_codes
             SET used_at = NOW()
             WHERE id = $1`,
            [codeId]
        );
    },

    // Actualiza la contraseña y limpia cualquier bloqueo temporal previo
    async updatePasswordAndUnlock(userId, passwordHash) {
        await pool.query(
            `UPDATE users
             SET user_password = $1,
                 failed_attempts = 0,
                 is_locked = FALSE,
                 locked_until = NULL
             WHERE id = $2`,
            [passwordHash, userId]
        );
    },
};