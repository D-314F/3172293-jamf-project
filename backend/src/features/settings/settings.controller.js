import { settingsService } from "./settings.service.js";

export const settingsController = {
    async getSettings(_req, res) {
        try {
            const settings = await settingsService.getSettings();
            return res.status(200).json(settings);
        } catch (err) {
            console.error("ERROR AL OBTENER CONFIGURACIÓN:", err);
            return res.status(err.statusCode || 500).json({
                error: err.message || "No se pudo consultar la configuración del restaurante.",
            });
        }
    },

    async updateSettings(req, res) {
        try {
            const updatedBy = req.user?.email || "Administrador";
            const settings = await settingsService.updateSettings(req.body, updatedBy);
            return res.status(200).json({
                message: "Configuración del restaurante actualizada correctamente.",
                settings,
            });
        } catch (err) {
            console.error("ERROR AL ACTUALIZAR CONFIGURACIÓN:", err);
            return res.status(err.statusCode || 500).json({
                error: err.message || "No se pudo actualizar la configuración del restaurante.",
            });
        }
    },
};
