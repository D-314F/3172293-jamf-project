import { API_URL } from "@/features/config";

const TABLES_URL = `${API_URL}/tables`;

// Obtener pisos y mesas (GET /api/tables)
export async function getFloorsAndTables() {
    const token = sessionStorage.getItem("token");

    const response = await fetch(TABLES_URL, {
        method: "GET",
        headers: {
            Authorization: `Bearer ${token}`,
        },
    });

    if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error || "Error al obtener los pisos y mesas");
    }

    return response.json();
}

// Crear nueva mesa (POST /api/tables)
export async function createRestaurantTable(tableData) {
    const token = sessionStorage.getItem("token");

    const response = await fetch(TABLES_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(tableData),
    });

    if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error || "Error al crear la mesa");
    }

    return response.json();
}

// Crear nuevo piso (POST /api/tables/floors)
export async function createRestaurantFloor(floorData) {
    const token = sessionStorage.getItem("token");

    const response = await fetch(`${TABLES_URL}/floors`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(floorData),
    });

    if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error || "Error al crear el piso");
    }

    return response.json();
}

// Actualizar forma o nombre de un piso (PUT /api/tables/floors/:id)
export async function updateRestaurantFloor(floorId, floorData) {
    const token = sessionStorage.getItem("token");

    const response = await fetch(`${TABLES_URL}/floors/${floorId}`, {
        method: "PUT",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(floorData),
    });

    if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error || "Error al actualizar el piso");
    }

    return response.json();
}

// Eliminar un piso creado por error (DELETE /api/tables/floors/:id)
export async function deleteRestaurantFloor(floorId) {
    const token = sessionStorage.getItem("token");

    const response = await fetch(`${TABLES_URL}/floors/${floorId}`, {
        method: "DELETE",
        headers: {
            Authorization: `Bearer ${token}`,
        },
    });

    if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error || "Error al eliminar el piso");
    }

    return response.json();
}

// Guardar distribución de mesas y forma de pisos (PUT /api/tables/layout)
export async function saveTablesLayout(tables, floors = []) {
    const token = sessionStorage.getItem("token");

    const response = await fetch(`${TABLES_URL}/layout`, {
        method: "PUT",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ tables, floors }),
    });

    if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error || "Error al guardar la distribución de las mesas");
    }

    return response.json();
}

// Eliminar mesa (DELETE /api/tables/:id)
export async function deleteRestaurantTable(tableId) {
    const token = sessionStorage.getItem("token");

    const response = await fetch(`${TABLES_URL}/${tableId}`, {
        method: "DELETE",
        headers: {
            Authorization: `Bearer ${token}`,
        },
    });

    if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error || "Error al eliminar la mesa");
    }

    return response.json();
}
