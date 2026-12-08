import { useState } from "react";
import {
  CheckCircle2,
  Printer,
  Download,
  Receipt,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Modal, Button } from "@/shared";
import {
  downloadOrderReceiptPDF,
  printOrderReceiptWindow,
} from "../utils/receiptUtils";
import { useRestaurantSettings } from "@/features/settings";

/**
 * Vista visual de Tirilla / Recibo POS:
 * - Desktop (md+): 2 columnas completas sin scroll horizontal ni vertical.
 * - Mobile (< md): Tirilla compacta a la mitad con fade inferior; al tocarla se expande completa.
 */
export function OrderReceiptPanel({
  receiptData,
  showSuccessBanner = true,
  onClose,
  closeLabel = "Listo / Cerrar",
}) {
  const [expandedMobile, setExpandedMobile] = useState(false);
  const settings = useRestaurantSettings();

  if (!receiptData) return null;

  const {
    orderId,
    tableLabel,
    serviceType = "En Sala",
    waiterName = "Sin asignar",
    dateStr = new Date().toLocaleString("es-CO"),
    items = [],
    totalAmount = 0,
    paymentMethod = "Efectivo",
    paidAmount = null,
    changeAmount = null,
  } = receiptData;

  const taxRate = Math.max(0, Number(settings.taxRate ?? 8));
  const taxIncluded = Math.round(totalAmount * (taxRate / 100));
  const subtotalBase = Math.max(0, totalAmount - taxIncluded);
  const prefix = (settings.receiptPrefix || "JAMF").toUpperCase();
  const symbol = settings.currencySymbol || "$";
  const receiptCode = `${prefix}-${String(orderId || 0).padStart(6, "0")}`;

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5 items-stretch whitespace-normal">
      {/* Izquierda: Simulación de Tirilla Térmica POS (80mm). En móvil colapsada a la mitad con tap para expandir */}
      <div className="md:col-span-7 min-w-0 flex flex-col">
        <div
          onClick={() => setExpandedMobile((prev) => !prev)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setExpandedMobile((prev) => !prev);
            }
          }}
          title="Toca para expandir o contraer el recibo en móvil"
          className={`relative bg-[#FAF8F4] text-[#1A1A1A] rounded-2xl p-4 sm:p-5 shadow-inner border border-black/10 font-mono text-xs space-y-2.5 transition-all cursor-pointer md:cursor-default ${
            expandedMobile
              ? "max-h-none"
              : "max-h-[190px] md:max-h-none overflow-hidden"
          }`}
        >
          <div className="text-center border-b border-dashed border-black/30 pb-2.5">
            <p className="text-sm font-extrabold tracking-widest uppercase">
              {settings.restaurantName}
            </p>
            {settings.tagline && (
              <p className="text-[11px] text-black/70">{settings.tagline}</p>
            )}
            <p className="text-[10px] text-black/60">
              NIT: {settings.nit || "-"} • {settings.taxRegime || "Comprobante POS"}
            </p>
            {(settings.address || settings.phone) && (
              <p className="text-[10px] text-black/60">
                {[settings.address, settings.phone].filter(Boolean).join(" • ")}
              </p>
            )}
          </div>

          <div className="space-y-1 text-[11px] border-b border-dashed border-black/30 pb-2">
            <div className="flex justify-between gap-2">
              <span className="text-black/65 shrink-0">Recibo:</span>
              <span className="font-bold truncate">{receiptCode}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-black/65 shrink-0">Fecha:</span>
              <span className="text-right">{dateStr}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-black/65 shrink-0">Mesa / Modalidad:</span>
              <span className="font-bold text-right">
                {tableLabel || "-"} ({serviceType})
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-black/65 shrink-0">Atendido por:</span>
              <span className="truncate text-right">{waiterName}</span>
            </div>
          </div>

          {/* Lista de platillos */}
          <div className="space-y-1 border-b border-dashed border-black/30 pb-2 max-h-32 overflow-y-auto">
            <div className="flex justify-between text-[10px] font-bold text-black/70 uppercase">
              <span>Platillo</span>
              <span>Valor</span>
            </div>
            {items.map((it) => (
              <div
                key={it.key || it.raw}
                className="flex justify-between gap-2 text-[11px]"
              >
                <span className="truncate">
                  {it.qty || 1}x {it.name || it.raw}
                </span>
                <span className="font-semibold shrink-0">
                  {it.lineTotal > 0
                    ? `$${it.lineTotal.toLocaleString("es-CO")}`
                    : "-"}
                </span>
              </div>
            ))}
          </div>

          {/* Totales */}
          <div className="space-y-1 text-[11px] border-b border-dashed border-black/30 pb-2">
            <div className="flex justify-between text-black/70">
              <span>Subtotal base</span>
              <span>
                {symbol}
                {subtotalBase.toLocaleString("es-CO")}
              </span>
            </div>
            {taxRate > 0 && (
              <div className="flex justify-between text-black/70">
                <span>
                  {settings.taxLabel || "Impoconsumo"} ({taxRate}% incl.)
                </span>
                <span>
                  {symbol}
                  {taxIncluded.toLocaleString("es-CO")}
                </span>
              </div>
            )}
            <div className="flex justify-between text-sm font-extrabold pt-1">
              <span>TOTAL PAGADO</span>
              <span>
                {symbol}
                {totalAmount.toLocaleString("es-CO")}
              </span>
            </div>
          </div>

          {/* Método de Pago y Devuelta */}
          <div className="space-y-1 text-[11px]">
            <div className="flex justify-between">
              <span className="text-black/65">Método de pago:</span>
              <span className="font-bold">{paymentMethod}</span>
            </div>
            {paidAmount > 0 && (
              <>
                <div className="flex justify-between">
                  <span className="text-black/65">Recibido:</span>
                  <span>${Number(paidAmount).toLocaleString("es-CO")}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-black/65">Devuelta / Cambio:</span>
                  <span className="font-bold">
                    ${Number(changeAmount || 0).toLocaleString("es-CO")}
                  </span>
                </div>
              </>
            )}
          </div>

          <div className="text-center pt-1.5 border-t border-dashed border-black/30">
            <div className="flex justify-center gap-0.5 my-1" aria-hidden="true">
              {[2, 1, 3, 1, 2, 1, 1, 3, 2, 1, 2, 3, 1, 2, 1, 3, 1, 2].map(
                (w, i) => (
                  <span
                    key={i}
                    style={{ width: `${w}px` }}
                    className="h-5 bg-black/85 inline-block"
                  />
                )
              )}
            </div>
            <p className="text-[10px] tracking-widest font-bold">{receiptCode}</p>
            <p className="text-[10px] text-black/65 mt-0.5">
              {settings.receiptFooter || "¡Gracias por su visita!"}
            </p>
          </div>

          {/* Degradado inferior SOLO en móvil cuando está colapsado */}
          {!expandedMobile && (
            <div className="md:hidden absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#FAF8F4] via-[#FAF8F4]/90 to-transparent flex items-end justify-center pb-2">
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#1A1A1A] text-[#FAF8F4] text-[11px] font-sans font-bold shadow">
                <ChevronDown className="w-3.5 h-3.5" />
                Toca para ver recibo completo
              </span>
            </div>
          )}
        </div>

        {/* Botón para contraer de nuevo en móvil cuando está expandido */}
        {expandedMobile && (
          <button
            type="button"
            onClick={() => setExpandedMobile(false)}
            className="md:hidden mt-1.5 mx-auto inline-flex items-center gap-1 text-caption font-semibold text-[var(--color-brand)] cursor-pointer"
          >
            <ChevronUp className="w-3.5 h-3.5" />
            Contraer tirilla
          </button>
        )}
      </div>

      {/* Derecha: Estado de Confirmación + Acciones de Impresión / PDF */}
      <div className="md:col-span-5 min-w-0 flex flex-col justify-between gap-4 p-4 rounded-2xl bg-[var(--color-surface-dark)] border border-[var(--color-border)]/70 whitespace-normal">
        <div className="text-center space-y-2 pt-1">
          <div className="w-12 h-12 sm:w-14 sm:h-14 mx-auto rounded-full bg-[var(--color-success)]/15 border-2 border-[var(--color-success)]/50 flex items-center justify-center text-[var(--color-success)]">
            {showSuccessBanner ? (
              <CheckCircle2 className="w-7 h-7 sm:w-8 sm:h-8" />
            ) : (
              <Receipt className="w-6 h-6 sm:w-7 sm:h-7" />
            )}
          </div>
          <h3 className="text-base sm:text-lg font-bold font-[var(--font-heading)] text-[var(--color-text-inverse)] break-words">
            {showSuccessBanner
              ? "¡Pago registrado con éxito!"
              : `Recibo Orden #${orderId}`}
          </h3>
          <p className="text-small text-[var(--color-text-muted)] break-words leading-relaxed">
            {showSuccessBanner
              ? `Orden #${orderId} cerrada (${paymentMethod}). La mesa quedó libre para nuevos clientes.`
              : `Comprobante de venta registrado en caja (${paymentMethod}).`}
          </p>
        </div>

        <div className="flex flex-col gap-2.5 pt-3 border-t border-[var(--color-border)]/50">
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => downloadOrderReceiptPDF(receiptData)}
            className="w-full"
          >
            <Download className="w-4 h-4" />
            Descargar Recibo (PDF)
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => printOrderReceiptWindow(receiptData)}
            className="w-full"
          >
            <Printer className="w-4 h-4" />
            Imprimir Tirilla POS
          </Button>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onClose}
            className="w-full"
          >
            {closeLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function OrderReceiptModal({
  isOpen,
  receiptData,
  showSuccessBanner = false,
  onClose,
}) {
  return (
    <Modal
      isOpen={isOpen && Boolean(receiptData)}
      onClose={onClose}
      title={`Comprobante POS — Orden #${receiptData?.orderId || ""}`}
      className="!max-w-lg md:!max-w-3xl"
    >
      <OrderReceiptPanel
        receiptData={receiptData}
        showSuccessBanner={showSuccessBanner}
        onClose={onClose}
      />
    </Modal>
  );
}
