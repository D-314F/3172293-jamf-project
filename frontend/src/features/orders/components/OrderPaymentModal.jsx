import { useState, useEffect, useMemo } from "react";
import {
  Banknote,
  CreditCard,
  Smartphone,
  Receipt,
  CheckCircle2,
  Utensils,
  RotateCcw,
} from "lucide-react";
import { Modal, Button, Input } from "@/shared";
import { METODOS_PAGO } from "../data/ordersData";
import { getDishes } from "@/features/dishes/services/dishServices";
import {
  parseOrderObservations,
  buildOrderObservations,
  parseDishItemsWithPrices,
} from "../utils/orderMetadata";
import { OrderReceiptPanel } from "./OrderReceiptModal";
import { showUserErrorAlert } from "@/shared/services/alertService";

const PAYMENT_ICON_MAP = {
  Efectivo: Banknote,
  "Datáfono": CreditCard,
  "Transferencia / Nequi": Smartphone,
};

// Denominaciones de billetes colombianos para agilizar el cobro en caja
const CASH_DENOMINATIONS = [10000, 20000, 50000, 100000];

/**
 * Modal de Cobro POS (reutiliza Modal, Button e Input de @/shared y METODOS_PAGO de ordersData.js).
 * Paso 1: Registro de pago (Efectivo con billetes/devuelta, Datáfono o Nequi/Transf.).
 * Paso 2: Recibo POS imprimible / descargable en PDF 80mm inmediatamente tras confirmar el cobro.
 */
export default function OrderPaymentModal({
  isOpen,
  order,
  liveTotalOverride = null,
  onClose,
  onConfirmPayment,
  onReceiptDone,
  receiptCloseLabel = "Listo / Cerrar",
}) {
  const payableMethods = useMemo(
    () => METODOS_PAGO.filter((m) => m.value !== "Por cobrar"),
    []
  );

  const [catalogDishes, setCatalogDishes] = useState([]);
  const [selectedMethodOverride, setSelectedMethodOverride] = useState(null);
  const [receivedInputOverride, setReceivedInputOverride] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [completedReceipt, setCompletedReceipt] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    let mounted = true;
    getDishes()
      .then((list) => {
        if (mounted && Array.isArray(list)) setCatalogDishes(list);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [isOpen]);

  const parsedMeta = useMemo(
    () => parseOrderObservations(order?.observations || ""),
    [order?.observations]
  );

  const { items, totalAmount: computedTotal } = useMemo(
    () =>
      parseDishItemsWithPrices(
        order?.detalles || order?.dishId || "",
        catalogDishes
      ),
    [order?.detalles, order?.dishId, catalogDishes]
  );

  const totalToPay = useMemo(() => {
    if (typeof liveTotalOverride === "number" && liveTotalOverride > 0) {
      return liveTotalOverride;
    }
    if (computedTotal > 0) return computedTotal;
    return parsedMeta.totalFromMeta || 0;
  }, [liveTotalOverride, computedTotal, parsedMeta.totalFromMeta]);

  const defaultMethod =
    parsedMeta.paymentMethod &&
    payableMethods.some((m) => m.value === parsedMeta.paymentMethod)
      ? parsedMeta.paymentMethod
      : payableMethods[0]?.value || "Efectivo";

  const selectedMethod = selectedMethodOverride ?? defaultMethod;
  const receivedInput =
    receivedInputOverride ?? (totalToPay > 0 ? String(totalToPay) : "");

  const isCash = selectedMethod === "Efectivo";
  const receivedNumber =
    Number(String(receivedInput || "").replace(/[^\d]/g, "")) || 0;
  const changeAmount = isCash ? Math.max(0, receivedNumber - totalToPay) : 0;
  const missingAmount =
    isCash && receivedNumber > 0 ? Math.max(0, totalToPay - receivedNumber) : 0;

  const handleCloseModal = () => {
    const wasCompleted = Boolean(completedReceipt);
    setSelectedMethodOverride(null);
    setReceivedInputOverride(null);
    setCompletedReceipt(null);
    if (wasCompleted && onReceiptDone) {
      onReceiptDone();
    } else {
      onClose?.();
    }
  };

  const handleAddBill = (billValue) => {
    const base = receivedInputOverride === null ? 0 : receivedNumber;
    setReceivedInputOverride(String(base + billValue));
  };

  const handleConfirm = async () => {
    if (isCash && totalToPay > 0 && receivedNumber < totalToPay) {
      await showUserErrorAlert({
        title: "Monto insuficiente",
        text: `El monto recibido ($${receivedNumber.toLocaleString("es-CO")}) es menor al total de la cuenta ($${totalToPay.toLocaleString("es-CO")}).`,
      });
      return;
    }

    const tableLabelResolved =
      parsedMeta.tableLabel || String(order?.mesa ?? order?.tableNumber ?? "");

    const updatedObservations = buildOrderObservations({
      serviceType: parsedMeta.serviceType || "En Sala",
      tableLabel: tableLabelResolved,
      totalAmount: totalToPay > 0 ? totalToPay : null,
      paymentMethod: selectedMethod,
      paidAmount: isCash && receivedNumber > 0 ? receivedNumber : null,
      changeAmount: isCash && receivedNumber > 0 ? changeAmount : null,
      cleanNotes: parsedMeta.cleanNotes,
    });

    try {
      setSubmitting(true);
      await onConfirmPayment({
        paymentMethod: selectedMethod,
        totalAmount: totalToPay,
        paidAmount: isCash ? receivedNumber : totalToPay,
        changeAmount: isCash ? changeAmount : 0,
        observations: updatedObservations,
      });

      // Transicionar a la vista de Recibo POS imprimible / descargable en PDF
      setCompletedReceipt({
        orderId: order.id,
        tableLabel: tableLabelResolved,
        serviceType: parsedMeta.serviceType || "En Sala",
        waiterName: order.mesero || order.waiterId || "Sin asignar",
        dateStr: new Date().toLocaleString("es-CO"),
        items,
        totalAmount: totalToPay,
        paymentMethod: selectedMethod,
        paidAmount: isCash ? receivedNumber : null,
        changeAmount: isCash ? changeAmount : null,
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (!order) return null;

  const isShowingReceipt = Boolean(completedReceipt);

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleCloseModal}
      title={
        isShowingReceipt
          ? `Comprobante POS — Orden #${order.id || ""}`
          : `Cobrar Orden #${order.id || ""} — Mesa ${
              parsedMeta.tableLabel || order.mesa || order.tableNumber || ""
            }`
      }
      className={isShowingReceipt ? "!max-w-lg md:!max-w-3xl" : "!max-w-xl"}
    >
      {isShowingReceipt ? (
        <OrderReceiptPanel
          receiptData={completedReceipt}
          showSuccessBanner={true}
          onClose={handleCloseModal}
          closeLabel={receiptCloseLabel}
        />
      ) : (
        <div className="space-y-4">
          {/* Resumen superior: Total de factura + Modalidad */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-[var(--color-surface-dark)] border border-[var(--color-brand)]/40">
            <div>
              <p className="text-caption uppercase tracking-wider text-[var(--color-text-muted)]">
                Total a cobrar (impoconsumo incl.)
              </p>
              <p className="text-3xl font-extrabold font-[var(--font-heading)] text-[var(--color-brand)] mt-0.5">
                ${totalToPay.toLocaleString("es-CO")}
              </p>
            </div>
            <div className="flex flex-col sm:items-end justify-center gap-1">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-caption font-bold bg-[var(--color-brand)]/15 text-[var(--color-brand)] border border-[var(--color-brand)]/40 w-fit">
                <Receipt className="w-3.5 h-3.5" />
                {parsedMeta.serviceType || "En Sala"}
              </span>
              <p className="text-caption text-[var(--color-text-muted)]">
                {items.length} ítem(s) en la comanda
              </p>
            </div>
          </div>

          {/* Lista resumida de platillos */}
          {items.length > 0 && (
            <div className="max-h-32 overflow-y-auto rounded-2xl bg-[var(--color-surface-dark)]/70 border border-[var(--color-border)]/60 p-3 space-y-1.5">
              {items.map((it) => (
                <div
                  key={it.key}
                  className="flex items-center justify-between gap-2 text-small"
                >
                  <span className="text-[var(--color-text-inverse)] flex items-center gap-1.5 truncate">
                    <Utensils className="w-3.5 h-3.5 text-[var(--color-brand)] shrink-0" />
                    <span className="truncate">{it.raw}</span>
                  </span>
                  {it.lineTotal > 0 && (
                    <span className="text-[var(--color-text-muted)] font-semibold shrink-0">
                      ${it.lineTotal.toLocaleString("es-CO")}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Selector táctil de Método de Pago (usando METODOS_PAGO) */}
          <div className="space-y-2">
            <p className="text-small font-bold text-[var(--color-text-inverse)]">
              Selecciona el método de pago
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {payableMethods.map((method) => {
                const Icon = PAYMENT_ICON_MAP[method.value] || CreditCard;
                const active = selectedMethod === method.value;
                return (
                  <button
                    key={method.value}
                    type="button"
                    onClick={() => setSelectedMethodOverride(method.value)}
                    className={`min-h-[56px] px-3 py-2.5 rounded-2xl border font-bold text-small flex flex-col items-center justify-center gap-1.5 transition cursor-pointer ${
                      active
                        ? "bg-[var(--color-brand)] text-[var(--color-text-primary)] border-[var(--color-brand)] shadow-lg"
                        : "bg-[var(--color-surface-dark)] text-[var(--color-text-inverse)] border-[var(--color-border)] hover:border-[var(--color-brand)]/60"
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span>{method.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sección Efectivo: Monto recibido editable + Billetes colombianos + Devuelta / Cambio */}
          {isCash && (
            <div className="p-4 rounded-2xl bg-[var(--color-surface-dark)] border border-[var(--color-border)]/70 space-y-3">
              <Input
                label="Monto recibido del cliente (COP)"
                currency={true}
                name="receivedAmount"
                value={receivedInput}
                onChange={(e) => setReceivedInputOverride(e.target.value)}
                placeholder={`Escribe el monto recibido (ej. ${totalToPay.toLocaleString("es-CO")})`}
              />

              <div className="space-y-1.5">
                <p className="text-caption text-[var(--color-text-muted)]">
                  Atajos de billetes (toca para sumar o fijar exacto):
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setReceivedInputOverride(String(totalToPay))}
                    className="min-h-[38px] px-3 py-1 rounded-xl text-caption font-bold bg-[var(--color-brand)]/15 border border-[var(--color-brand)] text-[var(--color-brand)] hover:bg-[var(--color-brand)] hover:text-[var(--color-text-primary)] transition cursor-pointer"
                  >
                    Exacto (${totalToPay.toLocaleString("es-CO")})
                  </button>

                  {CASH_DENOMINATIONS.map((bill) => (
                    <button
                      key={bill}
                      type="button"
                      onClick={() => handleAddBill(bill)}
                      className="min-h-[38px] px-2.5 py-1 rounded-xl text-caption font-bold bg-[var(--color-background-inverse)] border border-[var(--color-border)] text-[var(--color-text-inverse)] hover:border-[var(--color-brand)] hover:text-[var(--color-brand)] transition cursor-pointer"
                    >
                      +${(bill / 1000).toFixed(0)}k
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() => setReceivedInputOverride("0")}
                    title="Limpiar monto recibido"
                    className="min-h-[38px] px-2.5 py-1 rounded-xl text-caption font-semibold bg-[var(--color-background-inverse)] border border-[var(--color-border)] text-[var(--color-text-muted)] hover:text-[var(--color-brand-soft)] hover:border-[var(--color-brand-soft)]/50 inline-flex items-center gap-1 transition cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Limpiar
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2.5 border-t border-[var(--color-border)]/50">
                <span className="text-small font-semibold text-[var(--color-text-muted)]">
                  {missingAmount > 0
                    ? "Falta por cubrir:"
                    : "Devuelta / Cambio al cliente:"}
                </span>
                <span
                  className={`text-xl font-extrabold font-[var(--font-heading)] ${
                    missingAmount > 0
                      ? "text-[var(--color-error)]"
                      : "text-[var(--color-success)]"
                  }`}
                >
                  $
                  {(missingAmount > 0
                    ? missingAmount
                    : changeAmount
                  ).toLocaleString("es-CO")}
                </span>
              </div>
            </div>
          )}

          {/* Acciones del Modal */}
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 pt-2 border-t border-[var(--color-border)]/40">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={submitting}
              onClick={handleCloseModal}
              className="w-full sm:w-auto"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={submitting}
              onClick={handleConfirm}
              className="w-full sm:w-auto"
            >
              <CheckCircle2 className="w-4 h-4" />
              {submitting
                ? "Registrando pago..."
                : `Confirmar Pago (${selectedMethod})`}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
