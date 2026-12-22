import { pool } from "../../config/db.js";

const DISH_WITH_INVENTORY_SELECT = `
    SELECT d.*,
           i.nombre AS inventory_name,
           i.codigo AS inventory_codigo,
           i.cantidad AS inventory_quantity,
           i.is_active AS inventory_is_active,
           i.status AS inventory_status
    FROM public.dishes d
    LEFT JOIN public.inventory i ON d.inventory_id = i.id
`;

export const dishRepository = {
    // 1. Obtener todos los platillos junto con el insumo y stock de inventario
    async findAll() {
        const query = `${DISH_WITH_INVENTORY_SELECT} ORDER BY d.id ASC`;
        const result = await pool.query(query);
        return result.rows;
    },

    // 2. Obtener platillo por ID (para Ver y Editar)
    async findById(id) {
        const query = `${DISH_WITH_INVENTORY_SELECT} WHERE d.id = $1`;
        const result = await pool.query(query, [Number(id)]);
        return result.rows[0];
    },

    // 2.5. Buscar platillo por nombre normalizado (evita duplicados en BD)
    async findByNormalizedName(dishName, excludeId = null) {
        const cleanName = String(dishName || "").trim();
        if (!cleanName) return null;

        if (excludeId !== null && excludeId !== undefined) {
            const result = await pool.query(
                `SELECT id, dish_name FROM public.dishes
                 WHERE LOWER(TRIM(dish_name)) = LOWER(TRIM($1))
                   AND id <> $2
                 LIMIT 1`,
                [cleanName, Number(excludeId)]
            );
            return result.rows[0] || null;
        }

        const result = await pool.query(
            `SELECT id, dish_name FROM public.dishes
             WHERE LOWER(TRIM(dish_name)) = LOWER(TRIM($1))
             LIMIT 1`,
            [cleanName]
        );
        return result.rows[0] || null;
    },

    // 3. Crear platillo en la BD
    async create(dishData) {
        const {
            dishName,
            dishPrice,
            dishCategory,
            dishDescription,
            dishImageUrl,
            inventoryId,
            dishStock,
            isActive,
        } = dishData;

        const query = `
            INSERT INTO public.dishes (
                dish_name,
                dish_price,
                dish_category,
                dish_description,
                dish_image_url,
                inventory_id,
                dish_stock,
                is_active
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            RETURNING id;
        `;

        const values = [
            dishName,
            dishPrice,
            dishCategory,
            dishDescription,
            dishImageUrl,
            inventoryId ? Number(inventoryId) : null,
            Number(dishStock ?? 0),
            isActive,
        ];

        const result = await pool.query(query, values);
        return result.rows[0];
    },

    // 4. Actualizar platillo en la BD
    async update(id, dishData) {
        const {
            dishName,
            dishPrice,
            dishCategory,
            dishDescription,
            dishImageUrl,
            inventoryId,
            dishStock,
            isActive,
        } = dishData;

        const query = `
            UPDATE public.dishes SET
                dish_name = $1,
                dish_price = $2,
                dish_category = $3,
                dish_description = $4,
                dish_image_url = $5,
                inventory_id = $6,
                dish_stock = $7,
                is_active = $8
            WHERE id = $9
            RETURNING id;
        `;

        const values = [
            dishName,
            dishPrice,
            dishCategory,
            dishDescription,
            dishImageUrl,
            inventoryId ? Number(inventoryId) : null,
            Number(dishStock ?? 0),
            isActive,
            Number(id),
        ];

        const result = await pool.query(query, values);
        return result.rows[0];
    },

    // 5. Consultar órdenes pagadas recientes para calcular tendencias reales de venta
    async findPaidOrdersForTrending(days = 30) {
        const recentRes = await pool.query(
            `SELECT dish_id, quantity, created_at
             FROM public.orders
             WHERE is_active = TRUE
               AND LOWER(TRIM(order_status)) = 'pagada'
               AND created_at >= CURRENT_TIMESTAMP - ($1::int * INTERVAL '1 day')`,
            [Number(days) || 30]
        );
        if (recentRes.rows.length > 0) {
            return { rows: recentRes.rows, scopeDays: Number(days) || 30 };
        }
        const allRes = await pool.query(
            `SELECT dish_id, quantity, created_at
             FROM public.orders
             WHERE is_active = TRUE
               AND LOWER(TRIM(order_status)) = 'pagada'`
        );
        return { rows: allRes.rows, scopeDays: null };
    },

    // 6. Conteo ligero de comandas activas hoy en cocina (Pendiente / En preparación)
    async countActiveKitchenOrdersToday() {
        const res = await pool.query(
            `SELECT COUNT(*)::int AS total
             FROM public.orders
             WHERE is_active = TRUE
               AND created_at::date = CURRENT_DATE
               AND LOWER(TRIM(order_status)) IN ('pendiente', 'en preparación', 'en preparacion')`
        );
        return Number(res.rows[0]?.total || 0);
    },
};
