// Utilidad centralizada para estructurar y leer metadatos de servicio, total y pago sin mezclarlos con las notas de cocina

/**
 * Extrae metadatos estructurados [Servicio | Mesa X | Total: $X | Pago: Y]
 * y devuelve aparte las notas limpias de cocina.
 */
export function parseOrderObservations(rawObservations = "") {
  const raw = String(rawObservations || "").trim();
  if (!raw) {
    return {
      serviceType: "En Sala",
      tableLabel: "",
      totalFromMeta: null,
      paymentMethod: "",
      paidAmount: null,
      changeAmount: null,
      cleanNotes: "",
    };
  }

  let serviceType = "En Sala";
  let tableLabel = "";
  let totalFromMeta = null;
  let paymentMethod = "";
  let paidAmount = null;
  let changeAmount = null;
  let cleanNotes = raw;

  const metaMatch = raw.match(/^\[([^\]]+)\]\s*(?:—|-)?\s*(.*)$/);
  if (metaMatch) {
    const metaParts = metaMatch[1]
      .split("|")
      .map((part) => part.trim())
      .filter(Boolean);

    cleanNotes = (metaMatch[2] || "").trim();

    metaParts.forEach((part) => {
      const lower = part.toLowerCase();
      if (["en sala", "para llevar", "domicilio"].includes(lower)) {
        serviceType = part;
      } else if (lower.startsWith("mesa ")) {
        tableLabel = part.replace(/^mesa\s+/i, "").trim();
      } else if (lower.startsWith("total:")) {
        const digits = part.replace(/[^\d]/g, "");
        if (digits) totalFromMeta = Number(digits);
      } else if (lower.startsWith("pago:")) {
        paymentMethod = part.replace(/^pago:\s*/i, "").trim();
      } else if (lower.startsWith("recibido:")) {
        const digits = part.replace(/[^\d]/g, "");
        if (digits) paidAmount = Number(digits);
      } else if (lower.startsWith("cambio:")) {
        const digits = part.replace(/[^\d]/g, "");
        if (digits) changeAmount = Number(digits);
      }
    });
  }

  return {
    serviceType,
    tableLabel,
    totalFromMeta,
    paymentMethod,
    paidAmount,
    changeAmount,
    cleanNotes,
  };
}

/**
 * Reconstruye la cadena de observaciones combinando los metadatos del POS
 * y las notas limpias de cocina.
 */
export function buildOrderObservations({
  serviceType = "En Sala",
  tableLabel = "",
  totalAmount = null,
  paymentMethod = "",
  paidAmount = null,
  changeAmount = null,
  cleanNotes = "",
} = {}) {
  const parts = [];
  if (serviceType) parts.push(serviceType);
  if (tableLabel) parts.push(`Mesa ${tableLabel}`);
  if (typeof totalAmount === "number" && totalAmount > 0) {
    parts.push(`Total: $${Math.round(totalAmount).toLocaleString("es-CO")}`);
  }
  if (paymentMethod) {
    parts.push(`Pago: ${paymentMethod}`);
  }
  if (typeof paidAmount === "number" && paidAmount > 0) {
    parts.push(`Recibido: $${Math.round(paidAmount).toLocaleString("es-CO")}`);
  }
  if (typeof changeAmount === "number" && changeAmount >= 0 && paidAmount) {
    parts.push(`Cambio: $${Math.round(changeAmount).toLocaleString("es-CO")}`);
  }

  const prefix = parts.length > 0 ? `[${parts.join(" | ")}]` : "";
  const trimmedNotes = String(cleanNotes || "").trim();

  return [prefix, trimmedNotes].filter(Boolean).join(" — ");
}

/**
 * Parsea la cadena "2x Salmón noruego, 1x Bistec turco" y calcula el subtotal real en vivo
 * cruzando con el catálogo de platillos obtenido de la BD (/api/dishes).
 */
export function parseDishItemsWithPrices(rawDishStr = "", catalogDishes = []) {
  const entries = String(rawDishStr || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const priceLookup = new Map();
  (Array.isArray(catalogDishes) ? catalogDishes : []).forEach((d) => {
    const key = String(d.name || d.dishName || d.nombre || "")
      .trim()
      .toLowerCase();
    const price = Number(d.price ?? d.dishPrice ?? d.precio ?? 0);
    if (key) priceLookup.set(key, price);
  });

  const items = entries.map((entry, idx) => {
    const match = entry.match(/^(\d+)x\s+(.+)$/i);
    const qty = match ? Number(match[1]) : 1;
    const name = (match ? match[2] : entry).trim();
    const unitPrice = priceLookup.get(name.toLowerCase()) || 0;
    const lineTotal = unitPrice * qty;
    return {
      key: `${entry}-${idx}`,
      raw: entry,
      qty,
      name,
      unitPrice,
      lineTotal,
    };
  });

  const totalAmount = items.reduce((acc, it) => acc + it.lineTotal, 0);
  const totalUnits = items.reduce((acc, it) => acc + it.qty, 0);

  return { items, totalAmount, totalUnits };
}
