import { cashRepository } from "./cash.repository.js";

function extractOrderFinancials(order, dishPriceMap) {
    const obs = String(order.observations || "");
    const metaMatch = obs.match(/^\[([^\]]+)\]/);
    let paymentMethod = "Efectivo";
    let totalFromMeta = 0;
    let paidAmount = null;
    let changeAmount = null;
    let tableLabel = String(order.table_number ?? "");

    if (metaMatch) {
        const parts = metaMatch[1].split("|").map((p) => p.trim());
        parts.forEach((part) => {
            const lower = part.toLowerCase();
            if (lower.startsWith("pago:")) {
                paymentMethod = part.replace(/^pago:\s*/i, "").trim() || "Efectivo";
            } else if (lower.startsWith("total:")) {
                const digits = part.replace(/[^\d]/g, "");
                if (digits) totalFromMeta = Number(digits);
            } else if (lower.startsWith("recibido:")) {
                const digits = part.replace(/[^\d]/g, "");
                if (digits) paidAmount = Number(digits);
            } else if (lower.startsWith("cambio:")) {
                const digits = part.replace(/[^\d]/g, "");
                if (digits) changeAmount = Number(digits);
            } else if (lower.startsWith("mesa ")) {
                tableLabel = part.replace(/^mesa\s+/i, "").trim() || tableLabel;
            }
        });
    }

    let computedTotal = 0;
    const entries = String(order.dish_id || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

    entries.forEach((entry) => {
        const m = entry.match(/^(\d+)x\s+(.+)$/i);
        const qty = m ? Number(m[1]) : 1;
        const name = (m ? m[2] : entry).trim().toLowerCase();
        const unit = dishPriceMap.get(name) || 0;
        computedTotal += unit * qty;
    });

    const total = totalFromMeta > 0 ? totalFromMeta : computedTotal;
    return { paymentMethod, total, paidAmount, changeAmount, tableLabel };
}

function classifyMethod(rawMethod = "") {
    const m = String(rawMethod).toLowerCase();
    if (m.includes("datáfono") || m.includes("datafono") || m.includes("tarjeta")) {
        return "card";
    }
    if (m.includes("nequi") || m.includes("transferencia") || m.includes("transf")) {
        return "transfer";
    }
    return "cash";
}

function mapShift(row) {
    if (!row) return null;
    return {
        id: row.id,
        registerCode: row.register_code || "CAJA-01",
        openedBy: row.opened_by,
        openedAt: row.opened_at,
        openingBalance: Number(row.opening_balance) || 0,
        closedBy: row.closed_by,
        closedAt: row.closed_at,
        expectedCash: Number(row.expected_cash) || 0,
        countedCash:
            row.counted_cash !== null && row.counted_cash !== undefined
                ? Number(row.counted_cash)
                : null,
        difference:
            row.difference !== null && row.difference !== undefined
                ? Number(row.difference)
                : null,
        totalSales: Number(row.total_sales) || 0,
        totalCash: Number(row.total_cash) || 0,
        totalCard: Number(row.total_card) || 0,
        totalTransfer: Number(row.total_transfer) || 0,
        ordersCount: Number(row.orders_count) || 0,
        status: row.status,
        notes: row.notes || "",
    };
}

async function computeLiveSummaryForShift(shiftRow, dishPriceMap) {
    const paidOrders = await cashRepository.findPaidOrdersForShift(
        shiftRow.id,
        shiftRow.opened_at
    );

    let totalCash = 0;
    let totalCard = 0;
    let totalTransfer = 0;

    const movements = paidOrders.map((ord) => {
        const fin = extractOrderFinancials(ord, dishPriceMap);
        const bucket = classifyMethod(fin.paymentMethod);

        if (bucket === "card") totalCard += fin.total;
        else if (bucket === "transfer") totalTransfer += fin.total;
        else totalCash += fin.total;

        const isCash = bucket === "cash";
        const received = isCash ? (fin.paidAmount ?? fin.total) : fin.total;
        const change = isCash ? (fin.changeAmount ?? Math.max(0, received - fin.total)) : 0;

        return {
            orderId: ord.id,
            mesa: ord.table_number,
            tableLabel: fin.tableLabel,
            waiter: ord.waiter_id,
            paymentMethod: fin.paymentMethod,
            bucket,
            total: fin.total,
            receivedAmount: received,
            changeAmount: change,
            netCashImpact: isCash ? fin.total : 0,
            paidAt: ord.paid_at || ord.created_at,
        };
    });

    const totalSales = totalCash + totalCard + totalTransfer;
    const openingBalance = Number(shiftRow.opening_balance) || 0;
    const expectedCash = openingBalance + totalCash;

    return {
        ordersCount: paidOrders.length,
        totalSales,
        totalCash,
        totalCard,
        totalTransfer,
        expectedCash,
        movements,
    };
}

export const cashService = {
    async createRegister({ code, name, location }) {
        const cleanCode = String(code || "")
            .trim()
            .toUpperCase()
            .replace(/\s+/g, "-")
            .slice(0, 30);
        const cleanName = String(name || "").trim().slice(0, 80);
        const cleanLocation = String(location || "Piso 1 - Salón Principal")
            .trim()
            .slice(0, 100);

        if (!cleanCode || cleanCode.length < 3) {
            const err = new Error("El código de la caja es obligatorio (ej. CAJA-03).");
            err.statusCode = 400;
            throw err;
        }
        if (!cleanName || cleanName.length < 2) {
            const err = new Error("El nombre de la caja es obligatorio (ej. Caja Terraza).");
            err.statusCode = 400;
            throw err;
        }

        const exists = await cashRepository.findRegisterByCode(cleanCode);
        if (exists) {
            const err = new Error(`Ya existe una caja física con el código "${cleanCode}".`);
            err.statusCode = 409;
            throw err;
        }

        return await cashRepository.createRegister({
            code: cleanCode,
            name: cleanName,
            location: cleanLocation,
        });
    },

    async getOverview({ date = "", shiftId = null, actorUserId = null } = {}) {
        const [registerRows, openRows, historyRows, pendingRows, dishPriceMap, actor] =
            await Promise.all([
                cashRepository.findAllRegisters(),
                cashRepository.findOpenShifts(),
                cashRepository.findHistory({ date, limit: 30 }),
                cashRepository.findPendingOrdersToday(),
                cashRepository.findDishPriceMap(),
                actorUserId ? cashRepository.findActorById(actorUserId) : Promise.resolve(null),
            ]);

        const canViewShiftFinances = (openedBy) => {
            if (!actor || actor.isAdmin) return true;
            const ownerNorm = String(openedBy || "").trim().toLowerCase();
            return (
                (actor.name && ownerNorm === actor.name.toLowerCase()) ||
                (actor.email && ownerNorm === actor.email.toLowerCase())
            );
        };

        const openShifts = await Promise.all(
            openRows.map(async (row) => {
                const live = await computeLiveSummaryForShift(row, dishPriceMap);
                return {
                    ...mapShift(row),
                    ...live,
                };
            })
        );

        const openByCode = new Map(
            openShifts.map((s) => [String(s.registerCode).toUpperCase(), s])
        );

        const registers = registerRows.map((reg) => {
            const active = openByCode.get(String(reg.code).toUpperCase()) || null;
            const sanitizedActive = active
                ? canViewShiftFinances(active.openedBy)
                    ? active
                    : {
                          id: active.id,
                          registerCode: active.registerCode,
                          openedBy: active.openedBy,
                          openedAt: active.openedAt,
                          status: active.status,
                          isRestricted: true,
                      }
                : null;
            return {
                id: reg.id,
                code: reg.code,
                name: reg.name,
                location: reg.location,
                isOpen: Boolean(active),
                activeShift: sanitizedActive,
            };
        });

        const visibleOpenShifts = openShifts.filter((s) =>
            canViewShiftFinances(s.openedBy)
        );

        const activeShift =
            (shiftId &&
                visibleOpenShifts.find((s) => Number(s.id) === Number(shiftId))) ||
            visibleOpenShifts[0] ||
            null;

        const pendingOrders = pendingRows.map((ord) => {
            const fin = extractOrderFinancials(ord, dishPriceMap);
            return {
                id: ord.id,
                mesa: ord.table_number,
                tableNumber: String(ord.table_number),
                tableLabel: fin.tableLabel,
                mesero: ord.waiter_id,
                detalles: ord.dish_id,
                dishId: ord.dish_id,
                estado: ord.order_status,
                observations: ord.observations || "",
                fecha: ord.created_at,
                estimatedTotal: fin.total,
            };
        });

        const openById = new Map(openShifts.map((s) => [Number(s.id), s]));

        const history = historyRows
            .filter((row) => canViewShiftFinances(row.opened_by))
            .map((row) => {
                const mapped = mapShift(row);
                if (row.status === "OPEN" && openById.has(Number(row.id))) {
                    const live = openById.get(Number(row.id));
                    return {
                        ...mapped,
                        totalSales: live.totalSales,
                        totalCash: live.totalCash,
                        totalCard: live.totalCard,
                        totalTransfer: live.totalTransfer,
                        expectedCash: live.expectedCash,
                        ordersCount: live.ordersCount,
                    };
                }
                return mapped;
            });

        return {
            registers,
            activeShift,
            openShifts: visibleOpenShifts,
            pendingOrders,
            history,
        };
    },

    async openShift({ registerCode = "CAJA-01", openedBy, openingBalance, notes, actorUserId = null }) {
        const cleanCode = String(registerCode || "CAJA-01")
            .trim()
            .toUpperCase()
            .slice(0, 30);

        const actor = actorUserId ? await cashRepository.findActorById(actorUserId) : null;
        const resolvedOpenedBy =
            actor && !actor.isAdmin
                ? actor.name || actor.email || "Cajero"
                : String(openedBy || actor?.name || actor?.email || "Cajero").trim();

        const existing = await cashRepository.findOpenShiftByCode(cleanCode);
        if (existing) {
            const err = new Error(
                `La caja "${cleanCode}" ya tiene un turno abierto (#${existing.id} por ${existing.opened_by}). Ciérrala antes de abrir otro turno en la misma caja.`
            );
            err.statusCode = 409;
            throw err;
        }

        const balanceNum = Number(openingBalance ?? 0);
        if (!Number.isFinite(balanceNum) || balanceNum < 0) {
            const err = new Error("La base inicial de caja debe ser un valor mayor o igual a $0.");
            err.statusCode = 400;
            throw err;
        }

        const created = await cashRepository.openShift({
            registerCode: cleanCode,
            openedBy: resolvedOpenedBy,
            openingBalance: balanceNum,
            notes,
        });

        const dishPriceMap = await cashRepository.findDishPriceMap();
        const liveSummary = await computeLiveSummaryForShift(created, dishPriceMap);
        return {
            ...mapShift(created),
            ...liveSummary,
        };
    },

    async closeShift(id, { closedBy, countedCash, notes, actorUserId = null }) {
        const shiftRow = await cashRepository.findShiftById(id);
        if (!shiftRow || shiftRow.status !== "OPEN") {
            const err = new Error("No se encontró un turno de caja abierto con ese identificador.");
            err.statusCode = 404;
            throw err;
        }

        if (actorUserId) {
            const actor = await cashRepository.findActorById(actorUserId);
            if (actor && !actor.isAdmin) {
                const ownerNorm = String(shiftRow.opened_by || "").trim().toLowerCase();
                const isOwner =
                    ownerNorm === actor.name.toLowerCase() ||
                    ownerNorm === actor.email.toLowerCase();
                if (!isOwner) {
                    const err = new Error(
                        `Acceso denegado: el turno de ${shiftRow.register_code} pertenece a "${shiftRow.opened_by}". Solo el cajero titular o un Administrador puede cerrar esta caja.`
                    );
                    err.statusCode = 403;
                    throw err;
                }
            }
        }

        const countedNum = Number(countedCash);
        if (!Number.isFinite(countedNum) || countedNum < 0) {
            const err = new Error("El efectivo contado en caja debe ser un número mayor o igual a $0.");
            err.statusCode = 400;
            throw err;
        }

        const dishPriceMap = await cashRepository.findDishPriceMap();
        const liveSummary = await computeLiveSummaryForShift(shiftRow, dishPriceMap);
        const difference = countedNum - liveSummary.expectedCash;

        const closed = await cashRepository.closeShift(id, {
            closedBy: String(closedBy || "Cajero").trim(),
            expectedCash: liveSummary.expectedCash,
            countedCash: countedNum,
            difference,
            totalSales: liveSummary.totalSales,
            totalCash: liveSummary.totalCash,
            totalCard: liveSummary.totalCard,
            totalTransfer: liveSummary.totalTransfer,
            ordersCount: liveSummary.ordersCount,
            notes,
        });

        return mapShift(closed);
    },
};
