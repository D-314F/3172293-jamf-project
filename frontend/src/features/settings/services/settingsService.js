import { useState, useEffect } from "react";
import { API_URL } from "@/features/config";

const SETTINGS_URL = `${API_URL}/settings`;

const STORAGE_KEY = "jamf_restaurant_settings_v1";
const UPDATE_EVENT = "jamf:settings-updated";

export const DEFAULT_RESTAURANT_SETTINGS = {
  restaurantName: "RESTAURANTE JAMF",
  tagline: "Cocina de Autor & Parrilla Gourmet",
  nit: "901.317.229-3",
  taxRegime: "Régimen Común",
  address: "Pereira, Risaralda",
  phone: "+57 300 000 0000",
  receiptPrefix: "JAMF",
  taxLabel: "Impoconsumo",
  taxRate: 8,
  currencySymbol: "$",
  receiptFooter: "¡Gracias por su visita a JAMF!",
  logoUrl: null,
  supportName: "Soporte Técnico JAMF",
  supportEmail: "sistemaposjamf@gmail.com",
  themeDarkBrand: "#FFCA28",
  themeDarkAccent: "#E74C4C",
  themeLightBrand: "#B37700",
  themeLightAccent: "#E74C4C",
  updatedBy: null,
  updatedAt: null,
};

let memoryCache = null;

function getAuthHeaders() {
  const token =
    sessionStorage.getItem("token") || localStorage.getItem("token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function getCachedRestaurantSettings() {
  if (memoryCache) return memoryCache;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      memoryCache = { ...DEFAULT_RESTAURANT_SETTINGS, ...parsed };
      return memoryCache;
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_RESTAURANT_SETTINGS;
}

function saveCache(settings) {
  const merged = { ...DEFAULT_RESTAURANT_SETTINGS, ...(settings || {}) };
  memoryCache = merged;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // ignore quota errors
  }
  window.dispatchEvent(new CustomEvent(UPDATE_EVENT, { detail: merged }));
  return merged;
}

export async function fetchRestaurantSettings() {
  const res = await fetch(SETTINGS_URL);
  if (!res.ok) {
    throw new Error("No se pudo cargar la configuración del restaurante.");
  }
  const data = await res.json();
  return saveCache(data);
}

export async function updateRestaurantSettings(payload) {
  const res = await fetch(SETTINGS_URL, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeaders(),
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      data.error || "No se pudo guardar la configuración del restaurante."
    );
  }
  return saveCache(data.settings || data);
}

/**
 * Hook reactivo ligero para consumir la configuración White-Label del restaurante
 * en cualquier vista (recibos, Home, Footer) sin bloquear el render inicial.
 */
export function useRestaurantSettings() {
  const [settings, setSettings] = useState(() => getCachedRestaurantSettings());

  useEffect(() => {
    let mounted = true;

    const handleUpdate = (e) => {
      if (mounted && e.detail) setSettings(e.detail);
    };
    window.addEventListener(UPDATE_EVENT, handleUpdate);

    fetchRestaurantSettings()
      .then((fresh) => {
        if (mounted && fresh) setSettings(fresh);
      })
      .catch(() => {});

    return () => {
      mounted = false;
      window.removeEventListener(UPDATE_EVENT, handleUpdate);
    };
  }, []);

  return settings;
}
