/**
 * Middleware genérico de validación de cuerpo HTTP usando esquemas Joi.
 * Bloquea payloads maliciosos o inválidos antes de que lleguen a la capa de servicio/BD.
 */
export function validateBody(schema) {
    return (req, res, next) => {
        const { error } = schema.validate(req.body || {}, {
            abortEarly: true,
            allowUnknown: true,
        });

        if (error) {
            const detail = error.details?.[0]?.message || "Datos de entrada inválidos.";
            return res.status(400).json({ error: detail });
        }

        return next();
    };
}
