import { tablesRepository } from "./tables.repository.js";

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
        const floor = await tablesRepository.createFloor({
            floorName: data.floorName || data.name,
            prefix: data.prefix,
            layoutMode: data.layoutMode || data.layout_mode || "horizontal",
        });
        return mapFloor(floor);
    },

    async updateFloor(id, data = {}) {
        const updated = await tablesRepository.updateFloor(id, {
            floorName: data.floorName || data.name,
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
            const err = new Error("Debes especificar el piso (floorId) para crear la mesa.");
            err.statusCode = 400;
            throw err;
        }
        const table = await tablesRepository.createTable(data);
        return mapTable(table);
    },

    async saveLayout(tables = [], floors = []) {
        if (!Array.isArray(tables)) {
            const err = new Error("El formato de distribución de mesas no es válido.");
            err.statusCode = 400;
            throw err;
        }
        const updated = await tablesRepository.updateLayoutBatch(tables, floors);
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
