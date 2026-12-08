import Joi from "joi";

const VALID_ORDER_STATUSES = [
    "Pendiente",
    "En preparación",
    "Entregada",
    "Pagada",
    "Cancelada",
    "Cancelado",
];

export const createOrderSchema = Joi.object({
    tableNumber: Joi.number().integer().min(1).required().messages({
        "any.required": "El número de mesa es obligatorio.",
        "number.min": "El número de mesa debe ser mayor o igual a 1.",
    }),
    waiterId: Joi.string().trim().min(2).max(120).required().messages({
        "any.required": "Debes especificar el mesero responsable.",
    }),
    dishId: Joi.string().trim().min(2).required().messages({
        "any.required": "La orden debe contener al menos un platillo.",
    }),
    quantity: Joi.number().integer().min(1).default(1),
    estado: Joi.string()
        .trim()
        .valid(...VALID_ORDER_STATUSES)
        .default("En preparación"),
    observations: Joi.string().allow("", null).max(1000),
    isActive: Joi.boolean().default(true),
});
