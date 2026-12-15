import { pool } from "../../config/db.js";
import { orderRepository } from "./order.repository.js";

function mapOrderFromDb(order) {
    const rawDish = String(order.dish_id || "").trim();
    const isMultiOrFormatted =
        /^\d+x\s/i.test(rawDish) || rawDish.includes(",");

    return {
        id: order.id,
        mesa: order.table_number,
        tableNumber: String(order.table_number),
        mesero: order.waiter_id,
        waiterId: order.waiter_id,
        dishId: rawDish,
        quantity: order.quantity,
        detalles: isMultiOrFormatted
            ? rawDish
            : `${order.quantity}x ${rawDish}`,
        fecha: order.created_at,
        estado: order.order_status || "Pendiente",
        orderStatus: order.order_status || "Pendiente",
        observations: order.observations || "",
        isActive: order.is_active,
    };
}

function parseOrderItems(rawDishStr = "", fallbackQty = 1) {
    const entries = String(rawDishStr || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

    const counts = new Map();
    for (const entry of entries) {
        const match = entry.match(/^(\d+)x\s+(.+)$/i);
        const qty = match
            ? Number(match[1])
            : entries.length === 1
            ? Number(fallbackQty) || 1
            : 1;
        const name = (match ? match[2] : entry).trim();
        const key = name.toLowerCase();
        const existing = counts.get(key);
        counts.set(key, { name, qty: (existing?.qty || 0) + qty });
    }
    return counts;
}

function isOrderCancelled(statusText, isActive) {
    const normalized = String(statusText || "").trim().toLowerCase();
    return (
        isActive === false ||
        normalized === "cancelado" ||
        normalized === "cancelada"
    );
}

async function adjustStockForDeltas(client, oldMap, newMap) {
    const allKeys = new Set([...oldMap.keys(), ...newMap.keys()]);

    for (const key of allKeys) {
        const oldQty = oldMap.get(key)?.qty || 0;
        const newEntry = newMap.get(key);
        const newQty = newEntry?.qty || 0;
        const delta = newQty - oldQty;

        if (delta === 0) continue;

        const dishRes = await client.query(
            `SELECT d.id, d.dish_name, d.dish_stock, d.is_active, d.inventory_id,
                    i.nombre AS inv_name, i.cantidad AS inv_qty, i.is_active AS inv_active
             FROM public.dishes d
             LEFT JOIN public.inventory i ON d.inventory_id = i.id
             WHERE LOWER(TRIM(d.dish_name)) = $1
             FOR UPDATE OF d`,
            [key]
        );

        const dish = dishRes.rows[0];
        if (!dish) continue;

        if (delta > 0) {
            let available = Math.max(0, Number(dish.dish_stock ?? 0));
            if (!dish.is_active) available = 0;

            if (dish.inventory_id) {
                const invActive = dish.inv_active !== false;
                const invQty = Math.max(0, Number(dish.inv_qty ?? 0));
                available = invActive && invQty > 0 ? Math.min(available, invQty) : 0;
            }

            if (delta > available) {
                const err = new Error(
                    `Stock insuficiente para "${dish.dish_name}": solicitaste ${delta} unidad(es) adicionales y solo hay ${available} disponible(s).`
                );
                err.statusCode = 400;
                throw err;
            }

            await client.query(
                `UPDATE public.dishes
                 SET dish_stock = GREATEST(0, dish_stock - $1)
                 WHERE id = $2`,
                [delta, dish.id]
            );

            if (dish.inventory_id) {
                await client.query(
                    `UPDATE public.inventory
                     SET cantidad = GREATEST(0, cantidad - $1),
                         is_active = CASE WHEN cantidad - $1 <= 0 THEN FALSE ELSE is_active END,
                         status = CASE WHEN cantidad - $1 <= 0 THEN 'Agotado' ELSE status END
                     WHERE id = $2`,
                    [delta, dish.inventory_id]
                );
            }
        } else {
            // delta < 0: devolvemos al stock al quitar platos o cancelar orden
            const refund = Math.abs(delta);
            await client.query(
                `UPDATE public.dishes
                 SET dish_stock = dish_stock + $1
                 WHERE id = $2`,
                [refund, dish.id]
            );

            if (dish.inventory_id) {
                await client.query(
                    `UPDATE public.inventory
                     SET cantidad = cantidad + $1,
                         is_active = TRUE,
                         status = CASE WHEN status = 'Agotado' THEN 'Disponible' ELSE status END
                     WHERE id = $2`,
                    [refund, dish.inventory_id]
                );
            }
        }
    }
}

export const orderService = {
    async getAllOrders() {
        const orders = await orderRepository.findAll();
        return orders.map(mapOrderFromDb);
    },

    async getOrderById(id) {
        const order = await orderRepository.findById(id);
        if (!order) {
            const err = new Error("Orden no encontrada");
            err.statusCode = 404;
            throw err;
        }
        return mapOrderFromDb(order);
    },

    async updateOrder(id, data, actorUserId = null) {
        const client = await pool.connect();
        try {
            await client.query("BEGIN");

            const existingRes = await client.query(
                "SELECT * FROM public.orders WHERE id = $1 FOR UPDATE",
                [Number(id)]
            );
            const existing = existingRes.rows[0];
            if (!existing) {
                const err = new Error("Orden no encontrada");
                err.statusCode = 404;
                throw err;
            }

            const orderData = {
                tableNumber:
                    data.tableNumber !== undefined || data.mesa !== undefined
                        ? Number(data.tableNumber ?? data.mesa)
                        : Number(existing.table_number),
                waiterId:
                    data.waiterId ?? data.mesero ?? data.waiter_id ?? existing.waiter_id,
                dishId: data.dishId ?? data.dish_id ?? existing.dish_id,
                quantity:
                    data.quantity !== undefined
                        ? Number(data.quantity)
                        : Number(existing.quantity),
                orderStatus:
                    data.estado ??
                    data.orderStatus ??
                    data.order_status ??
                    existing.order_status,
                observations:
                    data.observations !== undefined
                        ? data.observations
                        : existing.observations,
                isActive: data.isActive ?? data.is_active ?? existing.is_active,
            };

            const wasCancelled = isOrderCancelled(existing.order_status, existing.is_active);
            const willBeCancelled = isOrderCancelled(orderData.orderStatus, orderData.isActive);

            const oldMap = wasCancelled
                ? new Map()
                : parseOrderItems(existing.dish_id, existing.quantity);
            const newMap = willBeCancelled
                ? new Map()
                : parseOrderItems(orderData.dishId, orderData.quantity);

            await adjustStockForDeltas(client, oldMap, newMap);

            const cashShiftId =
                data.cashShiftId !== undefined
                    ? Number(data.cashShiftId) || null
                    : existing.cash_shift_id ?? null;

            const existingIsPaid =
                String(existing.order_status || "").trim().toLowerCase() === "pagada";
            const existingIsCancelled = isOrderCancelled(
                existing.order_status,
                existing.is_active
            );
            const targetIsPaid =
                String(orderData.orderStatus || "").trim().toLowerCase() === "pagada";
            const statusChanged =
                String(orderData.orderStatus || "").trim().toLowerCase() !==
                String(existing.order_status || "").trim().toLowerCase();

            // Regla QA: una orden ya Pagada o Cancelada es un estado terminal (no puede revertirse a Entregada/Pendiente)
            if (existingIsPaid && statusChanged) {
                const err = new Error(
                    `La orden #${existing.id} ya fue pagada y su cobro está registrado en caja. No se puede cambiar su estado.`
                );
                err.statusCode = 409;
                throw err;
            }

            if (existingIsCancelled && statusChanged) {
                const err = new Error(
                    `La orden #${existing.id} ya está cancelada y no puede cambiar de estado.`
                );
                err.statusCode = 409;
                throw err;
            }

            // Protección atómica anti-doble cobro (Race Condition entre dos cajas simultáneas)
            if (targetIsPaid && data.cashShiftId !== undefined && existingIsPaid) {
                const err = new Error(
                    `La orden #${existing.id} ya fue cobrada anteriormente en otra caja. Actualiza la pantalla para ver el estado real.`
                );
                err.statusCode = 409;
                throw err;
            }

            // Todo paso a "Pagada" debe completarse obligatoriamente dentro de un turno de Caja abierta
            if (targetIsPaid && !existingIsPaid && !cashShiftId) {
                const err = new Error(
                    "Para marcar una orden como Pagada debes completar el cobro desde el módulo de Caja (Arqueo y Cierre de Caja)."
                );
                err.statusCode = 400;
                throw err;
            }

            // Protección de propiedad de turno de caja (solo el cajero titular o Administrador puede cobrar en esa caja)
            if (targetIsPaid && cashShiftId && actorUserId) {
                const shiftRes = await client.query(
                    "SELECT id, register_code, opened_by, status FROM public.cash_shifts WHERE id = $1",
                    [cashShiftId]
                );
                const shiftRow = shiftRes.rows[0];
                if (!shiftRow || shiftRow.status !== "OPEN") {
                    const err = new Error(
                        "El turno de caja seleccionado ya está cerrado o no existe. Selecciona una caja abierta."
                    );
                    err.statusCode = 409;
                    throw err;
                }

                const actorRes = await client.query(
                    `SELECT u.user_name, u.user_email, u.user_type,
                            ARRAY_REMOVE(ARRAY_AGG(LOWER(TRIM(g.group_name))), NULL) AS group_names
                     FROM public.users u
                     LEFT JOIN public.user_groups ug ON ug.user_id = u.id
                     LEFT JOIN public.groups g ON g.group_id = ug.group_id
                     WHERE u.id = $1
                     GROUP BY u.id, u.user_name, u.user_email, u.user_type`,
                    [Number(actorUserId)]
                );
                const actor = actorRes.rows[0];
                if (actor) {
                    const isAdmin =
                        String(actor.user_type || "").trim().toLowerCase() === "administrador" ||
                        (Array.isArray(actor.group_names) &&
                            actor.group_names.includes("administrador"));
                    const ownerNorm = String(shiftRow.opened_by || "").trim().toLowerCase();
                    const isOwner =
                        ownerNorm === String(actor.user_name || "").trim().toLowerCase() ||
                        ownerNorm === String(actor.user_email || "").trim().toLowerCase();

                    if (!isAdmin && !isOwner) {
                        const err = new Error(
                            `No puedes cobrar en ${shiftRow.register_code}: está abierta por "${shiftRow.opened_by}". Usa tu propia caja asignada.`
                        );
                        err.statusCode = 403;
                        throw err;
                    }
                }
            }

            const isBecomingPaid = targetIsPaid && !existingIsPaid;

            const updateRes = await client.query(
                `UPDATE public.orders SET
                    table_number = $1,
                    waiter_id = $2,
                    dish_id = $3,
                    quantity = $4,
                    order_status = $5,
                    observations = $6,
                    is_active = $7,
                    cash_shift_id = COALESCE($8, cash_shift_id),
                    paid_at = CASE WHEN $9 THEN CURRENT_TIMESTAMP ELSE paid_at END
                 WHERE id = $10
                 RETURNING id;`,
                [
                    orderData.tableNumber,
                    orderData.waiterId,
                    orderData.dishId,
                    orderData.quantity,
                    orderData.orderStatus,
                    orderData.observations,
                    orderData.isActive,
                    cashShiftId,
                    isBecomingPaid,
                    Number(id),
                ]
            );

            await client.query("COMMIT");
            return updateRes.rows[0];
        } catch (err) {
            await client.query("ROLLBACK");
            throw err;
        } finally {
            client.release();
        }
    },

    async createOrder(data) {
        const client = await pool.connect();
        try {
            await client.query("BEGIN");

            const tableNum = Number(data.tableNumber);

            // 🔒 VALIDACIÓN DE MESA OCUPADA (solo órdenes activas del día actual)
            const tableCheck = await client.query(
                `SELECT id, order_status FROM public.orders
                 WHERE table_number = $1
                   AND is_active = TRUE
                   AND created_at::date = CURRENT_DATE
                   AND LOWER(TRIM(order_status)) NOT IN ('pagada', 'cancelado', 'cancelada')
                 LIMIT 1`,
                [tableNum]
            );

            if (tableCheck.rows.length > 0) {
                const occ = tableCheck.rows[0];
                const err = new Error(
                    `La Mesa #${tableNum} ya se encuentra ocupada por la orden #${occ.id} (${occ.order_status}). Debe quedar Pagada para poder crear una nueva orden en esta mesa.`
                );
                err.statusCode = 400;
                throw err;
            }

            const orderData = {
                tableNumber: tableNum,
                waiterId: data.waiterId,
                dishId: data.dishId,
                quantity: Number(data.quantity) || 1,
                orderStatus: data.estado || "Pendiente",
                observations: data.observations || null,
                isActive: data.isActive ?? true,
            };

            const itemsMap = parseOrderItems(orderData.dishId, orderData.quantity);
            await adjustStockForDeltas(client, new Map(), itemsMap);

            const insertRes = await client.query(
                `INSERT INTO public.orders (
                    table_number,
                    waiter_id,
                    dish_id,
                    quantity,
                    order_status,
                    observations,
                    is_active
                ) VALUES ($1, $2, $3, $4, $5, $6, $7)
                RETURNING id;`,
                [
                    orderData.tableNumber,
                    orderData.waiterId,
                    orderData.dishId,
                    orderData.quantity,
                    orderData.orderStatus,
                    orderData.observations,
                    orderData.isActive,
                ]
            );

            await client.query("COMMIT");
            return insertRes.rows[0];
        } catch (err) {
            await client.query("ROLLBACK");
            throw err;
        } finally {
            client.release();
        }
    },
};