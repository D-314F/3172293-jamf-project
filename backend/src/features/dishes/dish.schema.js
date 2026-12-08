import Joi from "joi";

const VALID_DISH_CATEGORIES = [
    "Entradas",
    "Platos Fuertes",
    "Ensaladas",
    "Postres",
    "Bebidas",
    "entradas",
    "platos fuertes",
    "platos_fuertes",
    "ensaladas",
    "postres",
    "bebidas",
];

export const createDishSchema = Joi.object({
    dishName: Joi.string().trim().min(2).max(100),
    nombre: Joi.string().trim().min(2).max(100),
    dishPrice: Joi.number().positive().max(10000000).messages({
        "number.positive": "El precio del platillo debe ser mayor a $0.",
    }),
    precio: Joi.number().positive().max(10000000).messages({
        "number.positive": "El precio del platillo debe ser mayor a $0.",
    }),
    dishCategory: Joi.string()
        .trim()
        .valid(...VALID_DISH_CATEGORIES)
        .messages({
            "any.only":
                "La categoría no es válida. Usa: Entradas, Platos Fuertes, Ensaladas, Postres o Bebidas.",
        }),
    categoria: Joi.string()
        .trim()
        .valid(...VALID_DISH_CATEGORIES)
        .messages({
            "any.only":
                "La categoría no es válida. Usa: Entradas, Platos Fuertes, Ensaladas, Postres o Bebidas.",
        }),
    dishDescription: Joi.string().trim().min(3).max(255),
    descripcion: Joi.string().trim().min(3).max(255),
    dishStock: Joi.number().integer().min(0).max(10000),
    stock: Joi.number().integer().min(0).max(10000),
})
    .or("dishName", "nombre")
    .or("dishPrice", "precio")
    .or("dishCategory", "categoria")
    .or("dishDescription", "descripcion")
    .messages({
        "object.missing":
            "Faltan campos obligatorios del platillo (nombre, precio, categoría y descripción).",
    });

export const updateDishSchema = Joi.object({
    dishName: Joi.string().trim().min(2).max(100),
    nombre: Joi.string().trim().min(2).max(100),
    dishPrice: Joi.number().positive().max(10000000).messages({
        "number.positive": "El precio del platillo debe ser mayor a $0.",
    }),
    precio: Joi.number().positive().max(10000000).messages({
        "number.positive": "El precio del platillo debe ser mayor a $0.",
    }),
    dishCategory: Joi.string()
        .trim()
        .valid(...VALID_DISH_CATEGORIES)
        .messages({
            "any.only":
                "La categoría no es válida. Usa: Entradas, Platos Fuertes, Ensaladas, Postres o Bebidas.",
        }),
    categoria: Joi.string()
        .trim()
        .valid(...VALID_DISH_CATEGORIES)
        .messages({
            "any.only":
                "La categoría no es válida. Usa: Entradas, Platos Fuertes, Ensaladas, Postres o Bebidas.",
        }),
    dishDescription: Joi.string().trim().min(3).max(255),
    descripcion: Joi.string().trim().min(3).max(255),
    dishStock: Joi.number().integer().min(0).max(10000),
    stock: Joi.number().integer().min(0).max(10000),
    isActive: Joi.boolean(),
    is_active: Joi.boolean(),
});
