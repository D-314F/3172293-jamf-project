import { jsPDF } from "jspdf";

function formatCOP(value = 0) {
  return `$${Math.round(Number(value) || 0).toLocaleString("es-CO")}`;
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
  const safeItems = Array.isArray(items) ? items : [];
  const taxIncluded = Math.round(totalAmount * 0.08);
  const subtotalBase = Math.max(0, totalAmount - taxIncluded);
  const receiptCode = `JAMF-${String(orderId || 0).padStart(6, "0")}`;

  // Altura dinámica según cantidad de platillos para tirilla térmica de 80mm
  const estimatedHeight = Math.max(138, 108 + safeItems.length * 7 + (paidAmount ? 12 : 0));

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: [80, estimatedHeight],
  });

  const centerX = 40;
  let y = 10;

  // Encabezado del Restaurante
  doc.setFont("courier", "bold");
  doc.setFontSize(13);
  doc.text("RESTAURANTE JAMF", centerX, y, { align: "center" });
  y += 5;

  doc.setFont("courier", "normal");
  doc.setFontSize(8);
  doc.text("Cocina de Autor & Parrilla Gourmet", centerX, y, { align: "center" });
  y += 4;
  doc.text("NIT: 901.317.229-3  |  Regimen Comun", centerX, y, { align: "center" });
  y += 4;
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
    const valText = it.lineTotal > 0 ? formatCOP(it.lineTotal) : "-";
    doc.text(`${qtyText.padEnd(4, " ")} ${nameText}`, 5, y);
    doc.text(valText, 75, y, { align: "right" });
    y += 5;
  });

  doc.text("----------------------------------------", centerX, y, { align: "center" });
  y += 5;

  // Totales
  doc.setFontSize(8.5);
  doc.text("Subtotal base:", 5, y);
  doc.text(formatCOP(subtotalBase), 75, y, { align: "right" });
  y += 4.5;
  doc.text("Impoconsumo (8% incl.):", 5, y);
  doc.text(formatCOP(taxIncluded), 75, y, { align: "right" });
  y += 5.5;

  doc.setFont("courier", "bold");
  doc.setFontSize(11);
  doc.text("TOTAL PAGADO:", 5, y);
  doc.text(formatCOP(totalAmount), 75, y, { align: "right" });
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
    doc.text(formatCOP(paidAmount), 75, y, { align: "right" });
    y += 4.5;
    doc.text("Devuelta / Cambio:", 5, y);
    doc.text(formatCOP(changeAmount || 0), 75, y, { align: "right" });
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
  doc.text("Gracias por su visita a JAMF!", centerX, y, { align: "center" });

  doc.save(`Recibo_JAMF_Orden_${orderId || "POS"}.pdf`);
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
  const safeItems = Array.isArray(items) ? items : [];
  const taxIncluded = Math.round(totalAmount * 0.08);
  const subtotalBase = Math.max(0, totalAmount - taxIncluded);
  const receiptCode = `JAMF-${String(orderId || 0).padStart(6, "0")}`;

  const printWin = window.open("", "_blank", "width=380,height=640");
  if (!printWin) return;

  const rowsHtml = safeItems
    .map(
      (it) => `
      <tr>
        <td style="padding:3px 0;">${it.qty || 1}x ${it.name || it.raw}</td>
        <td style="text-align:right;padding:3px 0;white-space:nowrap;">${
          it.lineTotal > 0 ? formatCOP(it.lineTotal) : "-"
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
          <div class="bold" style="font-size:16px;">RESTAURANTE JAMF</div>
          <div>Cocina de Autor &amp; Parrilla</div>
          <div>NIT: 901.317.229-3</div>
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
          <tr><td>Subtotal base</td><td style="text-align:right;">${formatCOP(subtotalBase)}</td></tr>
          <tr><td>Impoconsumo (8% incl.)</td><td style="text-align:right;">${formatCOP(taxIncluded)}</td></tr>
          <tr class="total-row"><td style="padding-top:6px;">TOTAL</td><td style="text-align:right;padding-top:6px;">${formatCOP(totalAmount)}</td></tr>
        </table>
        <div class="divider"></div>
        <table>
          <tr><td>Método de pago</td><td style="text-align:right;" class="bold">${paymentMethod}</td></tr>
          ${
            paidAmount && Number(paidAmount) > 0
              ? `<tr><td>Efectivo recibido</td><td style="text-align:right;">${formatCOP(paidAmount)}</td></tr>
                 <tr><td>Devuelta / Cambio</td><td style="text-align:right;" class="bold">${formatCOP(changeAmount || 0)}</td></tr>`
              : ""
          }
        </table>
        <div class="divider"></div>
        <div class="center">
          <div class="barcode">||| || | |||| | || |||</div>
          <div style="font-size:11px;">${receiptCode}</div>
          <div style="margin-top:6px;">¡Gracias por su visita a JAMF!</div>
        </div>
        <script>
          window.onload = function() { window.print(); };
        </script>
      </body>
    </html>
  `);
  printWin.document.close();
}
