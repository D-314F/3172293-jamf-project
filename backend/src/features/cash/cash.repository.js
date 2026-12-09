import { pool } from "../../config/db.js";

let schemaPromise = null;

export const cashRepository = {
    async ensureSchema() {
        if (schemaPromise) return schemaPromise;

        schemaPromise = (async () => {
            await pool.query(`
                CREATE TABLE IF NOT EXISTS public.cash_registers (
                    id SERIAL PRIMARY KEY,
                    code VARCHAR(30) NOT NULL UNIQUE,
                    name VARCHAR(80) NOT NULL,
                    location VARCHAR(100) NOT NULL DEFAULT 'Piso 1 - Salón Principal',
                    is_active BOOLEAN NOT NULL DEFAULT TRUE,
                    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                );

                INSERT INTO public.cash_registers (code, name, location)
                VALUES
                    ('CAJA-01', 'Caja Principal', 'Piso 1 - Barra Izquierda'),
                    ('CAJA-02', 'Caja Barra', 'Piso 1 - Barra Derecha')
                ON CONFLICT (code) DO NOTHING;

                CREATE TABLE IF NOT EXISTS public.cash_shifts (
                    id SERIAL PRIMARY KEY,
                    register_code VARCHAR(30) NOT NULL DEFAULT 'CAJA-01',
                    opened_by VARCHAR(120) NOT NULL,
                    opened_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    opening_balance NUMERIC(12, 2) NOT NULL DEFAULT 0,
                    closed_by VARCHAR(120),
                    closed_at TIMESTAMP,
                    expected_cash NUMERIC(12, 2) DEFAULT 0,
                    counted_cash NUMERIC(12, 2),
                    difference NUMERIC(12, 2),
                    total_sales NUMERIC(12, 2) DEFAULT 0,
                    total_cash NUMERIC(12, 2) DEFAULT 0,
                    total_card NUMERIC(12, 2) DEFAULT 0,
                    total_transfer NUMERIC(12, 2) DEFAULT 0,
                    orders_count INTEGER DEFAULT 0,
                    status VARCHAR(20) NOT NULL DEFAULT 'OPEN',
                    notes TEXT
                );

                ALTER TABLE public.cash_shifts
                    ADD COLUMN IF NOT EXISTS register_code VARCHAR(30) NOT NULL DEFAULT 'CAJA-01';

                ALTER TABLE public.orders
                    ADD COLUMN IF NOT EXISTS cash_shift_id INTEGER REFERENCES public.cash_shifts(id) ON DELETE SET NULL,
                    ADD COLUMN IF NOT EXISTS paid_at TIMESTAMP;

                CREATE INDEX IF NOT EXISTS idx_cash_shifts_status ON public.cash_shifts (status);
                CREATE INDEX IF NOT EXISTS idx_cash_shifts_register ON public.cash_shifts (register_code);
                CREATE INDEX IF NOT EXISTS idx_orders_cash_shift_id ON public.orders (cash_shift_id);
            `);
        })();

        try {
            await schemaPromise;
        } catch (err) {
            schemaPromise = null;
            throw err;
        }
    },

    async findAllRegisters() {
        await this.ensureSchema();
        const res = await pool.query(
            `SELECT id, code, name, location, is_active, created_at
             FROM public.cash_registers
             WHERE is_active = TRUE
             ORDER BY id ASC`
        );
        return res.rows;
    },

    async findRegisterByCode(code) {
        await this.ensureSchema();
        const res = await pool.query(
            `SELECT id, code, name, location, is_active
             FROM public.cash_registers
             WHERE UPPER(TRIM(code)) = UPPER(TRIM($1))
             LIMIT 1`,
            [code]
        );
        return res.rows[0] || null;
    },

    async createRegister({ code, name, location }) {
        await this.ensureSchema();
        const res = await pool.query(
            `INSERT INTO public.cash_registers (code, name, location, is_active)
             VALUES ($1, $2, $3, TRUE)
             RETURNING id, code, name, location, is_active, created_at`,
            [code, name, location || "Piso 1 - Salón Principal"]
        );
        return res.rows[0];
    },

    async findOpenShifts() {
        await this.ensureSchema();
        const res = await pool.query(
            `SELECT * FROM public.cash_shifts
             WHERE status = 'OPEN'
             ORDER BY opened_at DESC`
        );
        return res.rows;
    },

    async findOpenShiftByCode(registerCode) {
        await this.ensureSchema();
        const res = await pool.query(
            `SELECT * FROM public.cash_shifts
             WHERE status = 'OPEN' AND UPPER(TRIM(register_code)) = UPPER(TRIM($1))
             LIMIT 1`,
            [registerCode]
        );
        return res.rows[0] || null;
    },

    async findShiftById(id) {
        await this.ensureSchema();
        const res = await pool.query(
            "SELECT * FROM public.cash_shifts WHERE id = $1 LIMIT 1",
            [Number(id)]
        );
        return res.rows[0] || null;
    },

    async findHistory({ date = "", limit = 30 } = {}) {
        await this.ensureSchema();
        if (date) {
            const res = await pool.query(
                `SELECT * FROM public.cash_shifts
                 WHERE opened_at::date = $1::date OR closed_at::date = $1::date
                 ORDER BY id DESC
                 LIMIT $2`,
                [date, Number(limit) || 30]
            );
            return res.rows;
        }
        const res = await pool.query(
            `SELECT * FROM public.cash_shifts
             ORDER BY id DESC
             LIMIT $1`,
            [Number(limit) || 30]
        );
        return res.rows;
    },

    async openShift({ registerCode = "CAJA-01", openedBy, openingBalance, notes }) {
        await this.ensureSchema();
        const cleanCode = String(registerCode || "CAJA-01")
            .trim()
            .toUpperCase()
            .slice(0, 30);

        const res = await pool.query(
            `INSERT INTO public.cash_shifts (register_code, opened_by, opening_balance, status, notes)
             VALUES ($1, $2, $3, 'OPEN', $4)
             RETURNING *`,
            [cleanCode, openedBy, Number(openingBalance) || 0, notes || null]
        );
        return res.rows[0];
    },

    async closeShift(id, closeData) {
        await this.ensureSchema();
        const res = await pool.query(
            `UPDATE public.cash_shifts
             SET closed_by = $1,
                 closed_at = CURRENT_TIMESTAMP,
                 expected_cash = $2,
                 counted_cash = $3,
                 difference = $4,
                 total_sales = $5,
                 total_cash = $6,
                 total_card = $7,
                 total_transfer = $8,
                 orders_count = $9,
                 status = 'CLOSED',
                 notes = COALESCE($10, notes)
             WHERE id = $11 AND status = 'OPEN'
             RETURNING *`,
            [
                closeData.closedBy,
                closeData.expectedCash,
                closeData.countedCash,
                closeData.difference,
                closeData.totalSales,
                closeData.totalCash,
                closeData.totalCard,
                closeData.totalTransfer,
                closeData.ordersCount,
                closeData.notes || null,
                Number(id),
            ]
        );
        return res.rows[0] || null;
    },

    async findPaidOrdersForShift(shiftId, openedAt) {
        await this.ensureSchema();
        const res = await pool.query(
            `SELECT id, table_number, waiter_id, dish_id, quantity, order_status, observations, created_at, paid_at, cash_shift_id
             FROM public.orders
             WHERE is_active = TRUE
               AND LOWER(TRIM(order_status)) = 'pagada'
               AND (
                    cash_shift_id = $1
                    OR (cash_shift_id IS NULL AND COALESCE(paid_at, created_at) >= $2)
               )
             ORDER BY COALESCE(paid_at, created_at) DESC, id DESC`,
            [Number(shiftId), openedAt]
        );
        return res.rows;
    },

    async findPendingOrdersToday() {
        await this.ensureSchema();
        const res = await pool.query(
            `SELECT id, table_number, waiter_id, dish_id, quantity, order_status, observations, created_at
             FROM public.orders
             WHERE is_active = TRUE
               AND created_at::date = CURRENT_DATE
               AND LOWER(TRIM(order_status)) NOT IN ('pagada', 'cancelada', 'cancelado')
             ORDER BY id DESC`
        );
        return res.rows;
    },

    async findDishPriceMap() {
        const res = await pool.query(
            "SELECT dish_name, dish_price FROM public.dishes"
        );
        const map = new Map();
        res.rows.forEach((row) => {
            const key = String(row.dish_name || "").trim().toLowerCase();
            if (key) map.set(key, Number(row.dish_price) || 0);
        });
        return map;
    },

    async findActorById(userId) {
        if (!userId) return null;
        const res = await pool.query(
            `SELECT u.id, u.user_name, u.user_email, u.user_type,
                    ARRAY_REMOVE(ARRAY_AGG(LOWER(TRIM(g.group_name))), NULL) AS group_names
             FROM public.users u
             LEFT JOIN public.user_groups ug ON ug.user_id = u.id
             LEFT JOIN public.groups g ON g.group_id = ug.group_id
             WHERE u.id = $1
             GROUP BY u.id, u.user_name, u.user_email, u.user_type`,
            [Number(userId)]
        );
        const row = res.rows[0];
        if (!row) return null;
        const userType = String(row.user_type || "").trim().toLowerCase();
        const groups = Array.isArray(row.group_names) ? row.group_names : [];
        return {
            id: row.id,
            name: String(row.user_name || "").trim(),
            email: String(row.user_email || "").trim(),
            isAdmin: userType === "administrador" || groups.includes("administrador"),
        };
    },
};
