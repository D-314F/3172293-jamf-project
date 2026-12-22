import { tablesRepository } from "./tables.repository.js";

const FLOOR_NAME_REGEX =
    /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9][A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9\s\-./]{1,49}$/;
const TABLE_NAME_REGEX =
    /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9][A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9\s\-]{0,19}$/;
const PREFIX_REGEX = /^[A-Za-z]{1,4}$/;
const VALID_SHAPES = ["square", "round", "rect"];

function normalizeSpaces(value) {
    return String(value ?? "").replace(/\s+/g, " ").trim();
}

function createBadRequest(message) {
    const err = new Error(message);
    err.statusCode = 400;
    return err;
}

function validateFloorName(rawName, { required = false } = {}) {
    const clean = normalizeSpaces(rawName);
    if (!clean) {
        if (required) {
            throw createBadRequest("El nombre del piso o zona es obligatorio.");
        }
        return null;
    }
    if (!FLOOR_NAME_REGEX.test(clean)) {
        throw createBadRequest(
            "El nombre del piso debe tener entre 2 y 50 caracteres y solo usar letras, números, espacios o guiones (sin símbolos raros)."
        );
    }
    return clean;
}

function validateTableLabel(rawValue, fieldLabel = "código de la mesa") {
    const clean = normalizeSpaces(rawValue);
    if (!clean) return null;
    if (!TABLE_NAME_REGEX.test(clean)) {
        throw createBadRequest(
            `El ${fieldLabel} debe tener entre 1 y 20 caracteres y solo usar letras, números, espacios o guiones (sin símbolos raros).`
        );
    }
    return clean;
}

function mapTable(row) {
    return {
        id: row.id,
        tableNumber: Number(row.table_number),
        tableCode: row.table_code,
        displayName: row.display_name,
        floorId: Number(row.floor_id),
        floorNumber: row.floor_number ? Number(row.floor_number) : undefined,
        floorName: row.floor_name,
        prefix: row.prefix,
        capacity: Number(row.capacity) || 4,
        shape: row.shape || "square",
        posX: Number(row.pos_x),
        posY: Number(row.pos_y),
        isActive: row.is_active !== false,
    };
}

function mapFloor(row) {
    return {
        id: Number(row.id),
        floorNumber: Number(row.floor_number),
        floorName: row.floor_name,
        prefix: row.prefix,
        layoutMode: row.layout_mode || "horizontal",
        backgroundImageUrl: row.background_image_url || null,
        isActive: row.is_active !== false,
    };
}

export const tablesService = {
    async getFloorsAndTables() {
        const [floors, tables] = await Promise.all([
            tablesRepository.findAllFloors(),
            tablesRepository.findAllTables(),
        ]);

        return {
            floors: floors.map(mapFloor),
            tables: tables.map(mapTable),
        };
    },

    async createFloor(data = {}) {
        const rawName = data.floorName ?? data.name;
        const validatedName =
            rawName !== undefined && String(rawName).trim() !== ""
                ? validateFloorName(rawName, { required: true })
                : null;

        let validatedPrefix = null;
        if (data.prefix !== undefined && String(data.prefix).trim() !== "") {
            const cleanPrefix = normalizeSpaces(data.prefix).toUpperCase();
            if (!PREFIX_REGEX.test(cleanPrefix)) {
                throw createBadRequest(
                    "El prefijo del piso solo puede contener entre 1 y 4 letras (ej. A, B, VIP)."
                );
            }
            validatedPrefix = cleanPrefix;
        }

        const floor = await tablesRepository.createFloor({
            floorName: validatedName,
            prefix: validatedPrefix,
            layoutMode: data.layoutMode || data.layout_mode || "horizontal",
        });
        return mapFloor(floor);
    },

    async updateFloor(id, data = {}) {
        const rawName = data.floorName ?? data.name;
        const validatedName =
            rawName !== undefined ? validateFloorName(rawName, { required: true }) : null;

        const updated = await tablesRepository.updateFloor(id, {
            floorName: validatedName,
            layoutMode: data.layoutMode || data.layout_mode,
            backgroundImageUrl:
                data.backgroundImageUrl !== undefined
                    ? data.backgroundImageUrl
                    : data.background_image_url,
        });
        if (!updated) {
            const err = new Error("El piso indicado no existe.");
            err.statusCode = 404;
            throw err;
        }
        return mapFloor(updated);
    },

    async removeFloor(id) {
        const deleted = await tablesRepository.deleteFloor(id);
        if (!deleted) {
            const err = new Error("El piso indicado no existe.");
            err.statusCode = 404;
            throw err;
        }
        return deleted;
    },

    async createTable(data = {}) {
        if (!data.floorId) {
            throw createBadRequest(
                "Debes especificar el piso (floorId) para crear la mesa."
            );
        }

        const validatedCode =
            data.tableCode !== undefined && String(data.tableCode).trim() !== ""
                ? validateTableLabel(data.tableCode, "código de la mesa").toUpperCase()
                : null;
        const validatedDisplay =
            data.displayName !== undefined && String(data.displayName).trim() !== ""
                ? validateTableLabel(data.displayName, "nombre de la mesa")
                : null;

        const capacity = Number(data.capacity ?? 4);
        if (!Number.isInteger(capacity) || capacity < 1 || capacity > 20) {
            throw createBadRequest(
                "La capacidad de la mesa debe ser un número entero entre 1 y 20 sillas."
            );
        }

        const shape = data.shape || "square";
        if (!VALID_SHAPES.includes(shape)) {
            throw createBadRequest(
                "La forma de la mesa debe ser cuadrada (square), rectangular (rect) o redonda (round)."
            );
        }

        const table = await tablesRepository.createTable({
            ...data,
            tableCode: validatedCode,
            displayName: validatedDisplay,
            capacity,
            shape,
        });
        return mapTable(table);
    },

    async saveLayout(tables = [], floors = []) {
        if (!Array.isArray(tables)) {
            throw createBadRequest("El formato de distribución de mesas no es válido.");
        }

        const cleanFloors = Array.isArray(floors)
            ? floors.map((fl) => {
                  if (!fl || !fl.id) return fl;
                  const rawName = fl.floorName ?? fl.floor_name;
                  return {
                      ...fl,
                      floorName:
                          rawName !== undefined && String(rawName).trim() !== ""
                              ? validateFloorName(rawName, { required: true })
                              : undefined,
                  };
              })
            : [];

        const cleanTables = tables.map((item) => {
            if (!item || !item.id) return item;
            const rawDisplay = item.displayName ?? item.display_name;
            const rawCode = item.tableCode ?? item.table_code;
            return {
                ...item,
                displayName:
                    rawDisplay !== undefined && String(rawDisplay).trim() !== ""
                        ? validateTableLabel(rawDisplay, "nombre de la mesa")
                        : undefined,
                tableCode:
                    rawCode !== undefined && String(rawCode).trim() !== ""
                        ? validateTableLabel(rawCode, "código de la mesa").toUpperCase()
                        : undefined,
            };
        });

        const updated = await tablesRepository.updateLayoutBatch(
            cleanTables,
            cleanFloors
        );
        const freshFloors = await tablesRepository.findAllFloors();
        return {
            tables: updated.map(mapTable),
            floors: freshFloors.map(mapFloor),
        };
    },

    async removeTable(id) {
        const deleted = await tablesRepository.deleteTable(id);
        if (!deleted) {
            const err = new Error("La mesa indicada no existe.");
            err.statusCode = 404;
            throw err;
        }
        return deleted;
    },
};
