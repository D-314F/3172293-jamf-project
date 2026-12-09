import { jsPDF } from "jspdf";
import { getCachedRestaurantSettings } from "@/features/settings/services/settingsService";

function formatMoney(value = 0, symbol = "$") {
  return `${symbol}${Math.round(Number(value) || 0).toLocaleString("es-CO")}`;
}

/**
 * Genera y descarga un Recibo POS en formato tirilla térmica 80mm (PDF real con jsPDF).
 */
export function downloadOrderReceiptPDF({
  orderId,
  tableLabel,
  serviceType = "En Sala",
  waiterName = "Sin asignar",
  dateStr = "",
  items = [],
  totalAmount = 0,
  paymentMethod = "Efectivo",
  paidAmount = null,
  changeAmount = null,
}) {
  const settings = getCachedRestaurantSettings();
  const safeItems = Array.isArray(items) ? items : [];
  const taxRate = Math.max(0, Number(settings.taxRate ?? 8));
  const taxIncluded = Math.round(totalAmount * (taxRate / 100));
  const subtotalBase = Math.max(0, totalAmount - taxIncluded);
  const prefix = (settings.receiptPrefix || "JAMF").toUpperCase();
  const symbol = settings.currencySymbol || "$";
  const receiptCode = `${prefix}-${String(orderId || 0).padStart(6, "0")}`;

  // Altura dinámica según cantidad de platillos para tirilla térmica de 80mm
  const estimatedHeight = Math.max(146, 116 + safeItems.length * 7 + (paidAmount ? 12 : 0));

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: [80, estimatedHeight],
  });

  const centerX = 40;
  let y = 10;

  // Encabezado dinámico del Restaurante (White-Label)
  doc.setFont("courier", "bold");
  doc.setFontSize(12);
  doc.text(String(settings.restaurantName || "RESTAURANTE").toUpperCase().slice(0, 26), centerX, y, { align: "center" });
  y += 5;

  doc.setFont("courier", "normal");
  doc.setFontSize(8);
  if (settings.tagline) {
    doc.text(String(settings.tagline).slice(0, 38), centerX, y, { align: "center" });
    y += 4;
  }
  doc.text(`NIT: ${settings.nit || "-"} | ${settings.taxRegime || "POS"}`.slice(0, 40), centerX, y, { align: "center" });
  y += 4;
  if (settings.address || settings.phone) {
    doc.text([settings.address, settings.phone].filter(Boolean).join(" - ").slice(0, 40), centerX, y, { align: "center" });
    y += 4;
  }
  doc.text("Comprobante de Venta POS", centerX, y, { align: "center" });
  y += 4;
  doc.text("----------------------------------------", centerX, y, { align: "center" });
  y += 5;

  // Metadatos de la Orden
  doc.setFontSize(8.5);
  doc.text(`Recibo: ${receiptCode}`, 5, y);
  doc.text(`Orden #${orderId || "-"}`, 75, y, { align: "right" });
  y += 4.5;
  doc.text(`Fecha:  ${dateStr || new Date().toLocaleString("es-CO")}`, 5, y);
  y += 4.5;
  doc.text(`Mesa:   ${tableLabel || "-"}`, 5, y);
  doc.text(`${serviceType}`, 75, y, { align: "right" });
  y += 4.5;
  doc.text(`Mesero: ${String(waiterName).slice(0, 28)}`, 5, y);
  y += 4;
  doc.text("----------------------------------------", centerX, y, { align: "center" });
  y += 4.5;

  // Cabecera de tabla de platillos
  doc.setFont("courier", "bold");
  doc.setFontSize(8);
  doc.text("CANT  DESCRIPCION", 5, y);
  doc.text("VALOR", 75, y, { align: "right" });
  y += 3.5;
  doc.setFont("courier", "normal");
  doc.text("----------------------------------------", centerX, y, { align: "center" });
  y += 4.5;

  // Ítems
  safeItems.forEach((it) => {
    const qtyText = `${it.qty || 1}x`;
    const nameText = String(it.name || it.raw || "").slice(0, 22);
    const valText = it.lineTotal > 0 ? formatMoney(it.lineTotal, symbol) : "-";
    doc.text(`${qtyText.padEnd(4, " ")} ${nameText}`, 5, y);
    doc.text(valText, 75, y, { align: "right" });
    y += 5;
  });

  doc.text("----------------------------------------", centerX, y, { align: "center" });
  y += 5;

  // Totales
  doc.setFontSize(8.5);
  doc.text("Subtotal base:", 5, y);
  doc.text(formatMoney(subtotalBase, symbol), 75, y, { align: "right" });
  y += 4.5;
  if (taxRate > 0) {
    doc.text(`${settings.taxLabel || "Impoconsumo"} (${taxRate}% incl.):`, 5, y);
    doc.text(formatMoney(taxIncluded, symbol), 75, y, { align: "right" });
    y += 5.5;
  }

  doc.setFont("courier", "bold");
  doc.setFontSize(11);
  doc.text("TOTAL PAGADO:", 5, y);
  doc.text(formatMoney(totalAmount, symbol), 75, y, { align: "right" });
  y += 5.5;

  doc.setFont("courier", "normal");
  doc.setFontSize(8.5);
  doc.text("----------------------------------------", centerX, y, { align: "center" });
  y += 4.5;

  // Datos de pago
  doc.text("Metodo de pago:", 5, y);
  doc.setFont("courier", "bold");
  doc.text(String(paymentMethod || "Efectivo"), 75, y, { align: "right" });
  y += 4.5;

  doc.setFont("courier", "normal");
  if (paidAmount && Number(paidAmount) > 0) {
    doc.text("Efectivo recibido:", 5, y);
    doc.text(formatMoney(paidAmount, symbol), 75, y, { align: "right" });
    y += 4.5;
    doc.text("Devuelta / Cambio:", 5, y);
    doc.text(formatMoney(changeAmount || 0, symbol), 75, y, { align: "right" });
    y += 5;
  }

  doc.text("----------------------------------------", centerX, y, { align: "center" });
  y += 5;

  // Código visual tipo código de barras + despedida
  doc.setFont("courier", "bold");
  doc.setFontSize(9);
  doc.text(`||| || | |||| | || ||| ||`, centerX, y, { align: "center" });
  y += 4;
  doc.setFontSize(8);
  doc.text(receiptCode, centerX, y, { align: "center" });
  y += 5;

  doc.setFont("courier", "normal");
  doc.setFontSize(8);
  doc.text(String(settings.receiptFooter || "Gracias por su visita!").slice(0, 40), centerX, y, { align: "center" });

  doc.save(`Recibo_${prefix}_Orden_${orderId || "POS"}.pdf`);
}

/**
 * Abre la ventana nativa de impresión del navegador con formato de tirilla térmica 80mm.
 */
export function printOrderReceiptWindow({
  orderId,
  tableLabel,
  serviceType = "En Sala",
  waiterName = "Sin asignar",
  dateStr = "",
  items = [],
  totalAmount = 0,
  paymentMethod = "Efectivo",
  paidAmount = null,
  changeAmount = null,
}) {
  const settings = getCachedRestaurantSettings();
  const safeItems = Array.isArray(items) ? items : [];
  const taxRate = Math.max(0, Number(settings.taxRate ?? 8));
  const taxIncluded = Math.round(totalAmount * (taxRate / 100));
  const subtotalBase = Math.max(0, totalAmount - taxIncluded);
  const prefix = (settings.receiptPrefix || "JAMF").toUpperCase();
  const symbol = settings.currencySymbol || "$";
  const receiptCode = `${prefix}-${String(orderId || 0).padStart(6, "0")}`;

  const printWin = window.open("", "_blank", "width=380,height=640");
  if (!printWin) return;

  const rowsHtml = safeItems
    .map(
      (it) => `
      <tr>
        <td style="padding:3px 0;">${it.qty || 1}x ${it.name || it.raw}</td>
        <td style="text-align:right;padding:3px 0;white-space:nowrap;">${
          it.lineTotal > 0 ? formatMoney(it.lineTotal, symbol) : "-"
        }</td>
      </tr>`
    )
    .join("");

  printWin.document.write(`
    <!DOCTYPE html>
    <html lang="es">
      <head>
        <meta charset="UTF-8" />
        <title>Recibo POS ${receiptCode}</title>
        <style>
          @page { size: 80mm auto; margin: 4mm; }
          body {
            font-family: 'Courier New', Courier, monospace;
            width: 72mm;
            margin: 0 auto;
            color: #111;
            font-size: 12px;
            line-height: 1.4;
          }
          .center { text-align: center; }
          .bold { font-weight: 700; }
          .divider { border-top: 1px dashed #333; margin: 8px 0; }
          table { width: 100%; border-collapse: collapse; }
          .total-row { font-size: 15px; font-weight: 700; }
          .barcode {
            letter-spacing: 2px;
            font-size: 16px;
            font-weight: 700;
            margin-top: 8px;
          }
        </style>
      </head>
      <body>
        <div class="center">
          <div class="bold" style="font-size:16px;text-transform:uppercase;">${settings.restaurantName || "RESTAURANTE"}</div>
          ${settings.tagline ? `<div>${settings.tagline}</div>` : ""}
          <div>NIT: ${settings.nit || "-"} • ${settings.taxRegime || ""}</div>
          ${settings.address || settings.phone ? `<div style="font-size:11px;">${[settings.address, settings.phone].filter(Boolean).join(" • ")}</div>` : ""}
          <div style="font-size:11px;margin-top:2px;">Comprobante de Venta POS</div>
        </div>
        <div class="divider"></div>
        <table>
          <tr><td>Recibo:</td><td style="text-align:right;" class="bold">${receiptCode}</td></tr>
          <tr><td>Orden:</td><td style="text-align:right;">#${orderId || "-"}</td></tr>
          <tr><td>Fecha:</td><td style="text-align:right;">${dateStr || new Date().toLocaleString("es-CO")}</td></tr>
          <tr><td>Mesa / Modalidad:</td><td style="text-align:right;">${tableLabel || "-"} (${serviceType})</td></tr>
          <tr><td>Mesero:</td><td style="text-align:right;">${waiterName}</td></tr>
        </table>
        <div class="divider"></div>
        <table>
          <tr class="bold">
            <td style="padding-bottom:4px;">PLATILLO</td>
            <td style="text-align:right;padding-bottom:4px;">VALOR</td>
          </tr>
          ${rowsHtml}
        </table>
        <div class="divider"></div>
        <table>
          <tr><td>Subtotal base</td><td style="text-align:right;">${formatMoney(subtotalBase, symbol)}</td></tr>
          ${taxRate > 0 ? `<tr><td>${settings.taxLabel || "Impoconsumo"} (${taxRate}% incl.)</td><td style="text-align:right;">${formatMoney(taxIncluded, symbol)}</td></tr>` : ""}
          <tr class="total-row"><td style="padding-top:6px;">TOTAL</td><td style="text-align:right;padding-top:6px;">${formatMoney(totalAmount, symbol)}</td></tr>
        </table>
        <div class="divider"></div>
        <table>
          <tr><td>Método de pago</td><td style="text-align:right;" class="bold">${paymentMethod}</td></tr>
          ${
            paidAmount && Number(paidAmount) > 0
              ? `<tr><td>Efectivo recibido</td><td style="text-align:right;">${formatMoney(paidAmount, symbol)}</td></tr>
                 <tr><td>Devuelta / Cambio</td><td style="text-align:right;" class="bold">${formatMoney(changeAmount || 0, symbol)}</td></tr>`
              : ""
          }
        </table>
        <div class="divider"></div>
        <div class="center">
          <div class="barcode">||| || | |||| | || |||</div>
          <div style="font-size:11px;">${receiptCode}</div>
          <div style="margin-top:6px;">${settings.receiptFooter || "¡Gracias por su visita!"}</div>
        </div>
        <script>
          window.onload = function() { window.print(); };
        </script>
      </body>
    </html>
  `);
  printWin.document.close();
}
