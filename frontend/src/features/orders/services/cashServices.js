import { API_URL } from "@/features/config";

const CASH_URL = `${API_URL}/cash-shifts`;

export async function getCashOverview({ date = "", shiftId = "" } = {}) {
  const token = sessionStorage.getItem("token");
  const params = new URLSearchParams();
  if (date) params.set("date", date);
  if (shiftId) params.set("shiftId", String(shiftId));
  const qs = params.toString() ? `?${params.toString()}` : "";

  const response = await fetch(`${CASH_URL}${qs}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Error al consultar el estado de caja");
  }

  return response.json();
}

export async function createCashRegister(payload) {
  const token = sessionStorage.getItem("token");
  const response = await fetch(`${CASH_URL}/registers`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Error al crear la caja registradora");
  }

  return response.json();
}

export async function openCashShift(payload) {
  const token = sessionStorage.getItem("token");
  const response = await fetch(`${CASH_URL}/open`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Error al abrir el turno de caja");
  }

  return response.json();
}

export async function closeCashShift(shiftId, payload) {
  const token = sessionStorage.getItem("token");
  const response = await fetch(`${CASH_URL}/${shiftId}/close`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || "Error al cerrar el turno de caja");
  }

  return response.json();
}
