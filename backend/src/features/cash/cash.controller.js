import { cashService } from "./cash.service.js";

export const cashController = {
    async getOverview(req, res) {
        try {
            const { date, shiftId } = req.query || {};
            const data = await cashService.getOverview({
                date,
                shiftId,
                actorUserId: req.user?.id || null,
            });
            return res.status(200).json(data);
        } catch (err) {
            console.error("ERROR AL OBTENER CAJA:", err);
            return res.status(err.statusCode || 500).json({
                error: err.message || "Error al consultar el estado de caja.",
            });
        }
    },

    async createRegister(req, res) {
        try {
            const register = await cashService.createRegister({
                code: req.body?.code,
                name: req.body?.name,
                location: req.body?.location,
            });
            return res.status(201).json({
                message: "Caja registradora creada correctamente.",
                register,
            });
        } catch (err) {
            console.error("ERROR AL CREAR CAJA:", err);
            return res.status(err.statusCode || 500).json({
                error: err.message || "Error al crear la caja registradora.",
            });
        }
    },

    async openShift(req, res) {
        try {
            const shift = await cashService.openShift({
                registerCode: req.body?.registerCode || "CAJA-01",
                openedBy: req.body?.openedBy || req.user?.email || "Cajero",
                openingBalance: req.body?.openingBalance,
                notes: req.body?.notes,
                actorUserId: req.user?.id || null,
            });
            return res.status(201).json({
                message: "Turno de caja abierto correctamente.",
                shift,
            });
        } catch (err) {
            console.error("ERROR AL ABRIR CAJA:", err);
            return res.status(err.statusCode || 500).json({
                error: err.message || "Error al abrir turno de caja.",
            });
        }
    },

    async closeShift(req, res) {
        try {
            const { id } = req.params;
            const shift = await cashService.closeShift(id, {
                closedBy: req.body?.closedBy || req.user?.email || "Cajero",
                countedCash: req.body?.countedCash,
                notes: req.body?.notes,
                actorUserId: req.user?.id || null,
            });
            return res.status(200).json({
                message: "Cierre de caja registrado correctamente.",
                shift,
            });
        } catch (err) {
            console.error("ERROR AL CERRAR CAJA:", err);
            return res.status(err.statusCode || 500).json({
                error: err.message || "Error al cerrar turno de caja.",
            });
        }
    },
};
