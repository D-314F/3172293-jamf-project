import { API_URL } from "@/features/config";
import { resolveUploadedImageUrl } from "@/shared";

const DISHES_URL = `${API_URL}/dishes`;
const REQUEST_TIMEOUT_MS = 12000;

async function parseErrorMessage(response, fallback) {
  try {
    const contentType = response.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      const data = await response.json();
      return data?.error || data?.message || fallback;
    }
  } catch {
    // Si el hosting devuelve HTML (ej. 502/503 o cuota expirada), evitamos SyntaxError
  }
  if (response.status >= 500) {
    return "El servidor del restaurante no responde en este momento (error del servidor o cuota agotada).";
  }
  return fallback;
}

// Obtener todos los platillos (GET /api/dishes) con timeout controlado
export async function getDishes() {
  const token = sessionStorage.getItem("token");
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(DISHES_URL, {
      method: "GET",
      signal: controller.signal,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });

    if (!response.ok) {
      throw new Error(
        await parseErrorMessage(response, "Error al obtener los platillos")
      );
    }

    return await response.json();
  } catch (err) {
    if (err.name === "AbortError") {
      throw new Error(
        "El servidor tardó demasiado en responder. Verifica que el backend esté activo e intenta de nuevo.",
        { cause: err }
      );
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

// Obtener platillo por ID (GET /api/dishes/:id)
export async function getDishById(id) {
  const token = sessionStorage.getItem("token");

  const response = await fetch(`${DISHES_URL}/${id}`, {
    method: "GET",
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  if (!response.ok) {
    throw new Error(
      await parseErrorMessage(response, "Error al obtener los datos del platillo")
    );
  }

  return response.json();
}

// Actualizar platillo (PUT /api/dishes/:id)
export async function updateDish(id, dishData) {
  const token = sessionStorage.getItem("token");
  const uploadedUrl = await resolveUploadedImageUrl(
    dishData.dishImage || dishData.userImage,
    "products"
  );

  const payload = {
    ...dishData,
    ...(uploadedUrl ? { dishImageUrl: uploadedUrl } : {}),
  };
  delete payload.dishImage;
  delete payload.userImage;

  const response = await fetch(`${DISHES_URL}/${id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(
      await parseErrorMessage(response, "Error al actualizar el platillo")
    );
  }

  return response.json();
}

// Crear platillo (POST /api/dishes)
export async function createDish(dishData) {
  const token = sessionStorage.getItem("token");
  const uploadedUrl = await resolveUploadedImageUrl(
    dishData.userImage || dishData.dishImage,
    "products"
  );

  const payload = {
    ...dishData,
    ...(uploadedUrl ? { dishImageUrl: uploadedUrl } : {}),
  };
  delete payload.userImage;
  delete payload.dishImage;

  const response = await fetch(DISHES_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(
      await parseErrorMessage(response, "Error al crear el platillo")
    );
  }

  return response.json();
}

// Obtener platillos en tendencia según órdenes pagadas reales (GET /api/dishes/trending)
export async function getTrendingDishes({ limit = 3, days = 30 } = {}) {
  const params = new URLSearchParams({
    limit: String(limit),
    days: String(days),
  });
  const response = await fetch(`${DISHES_URL}/trending?${params.toString()}`);
  if (!response.ok) {
    throw new Error(
      await parseErrorMessage(response, "Error al consultar tendencias del menú")
    );
  }
  return response.json();
}
