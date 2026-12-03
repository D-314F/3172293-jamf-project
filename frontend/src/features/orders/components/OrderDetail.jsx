import { useState, useEffect, useMemo } from "react";
import {
  Utensils,
  ShoppingBag,
  Bike,
  User,
  CalendarClock,
  CheckCircle2,
  ChefHat,
  Pencil,
  ArrowLeft,
  MessageSquareText,
  Lock,
  CreditCard,
  Receipt,
  Printer,
} from "lucide-react";
import { Button } from "@/shared";
import { getDishes } from "@/features/dishes/services/dishServices";
import {
  parseOrderObservations,
  parseDishItemsWithPrices,
} from "../utils/orderMetadata";
import OrderReceiptModal from "./OrderReceiptModal";

export default function OrderDetail({ order, onEdit, onBack }) {
  const [catalogDishes, setCatalogDishes] = useState([]);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);

  useEffect(() => {
    let mounted = true;
    getDishes()
      .then((list) => {
        if (mounted && Array.isArray(list)) setCatalogDishes(list);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const parsedMeta = useMemo(
    () => parseOrderObservations(order?.observations || ""),
    [order?.observations]
  );

  const { items: dishItems, totalAmount: computedTotal } = useMemo(
    () =>
      parseDishItemsWithPrices(
        order?.detalles || order?.dishId || "",
        catalogDishes
      ),
    [order?.detalles, order?.dishId, catalogDishes]
  );

  if (!order) return null;

  const isClosedOrder =
    order.estado === "Pagada" || order.estado === "Cancelada";

  const formattedDate = order.fecha
    ? new Date(order.fecha).toLocaleString("es-CO")
    : "Reciente";

  const totalToShow =
    computedTotal > 0 ? computedTotal : parsedMeta.totalFromMeta || 0;

  const ServiceIcon =
    parsedMeta.serviceType === "Para Llevar"
      ? ShoppingBag
      : parsedMeta.serviceType === "Domicilio"
      ? Bike
      : Utensils;

  return (
    <div className="bg-[var(--color-background-inverse)] text-[var(--color-text-inverse)] rounded-3xl p-6 sm:p-8 w-full space-y-6 border border-[var(--color-brand)]/50 shadow-2xl">
      {/* Cabecera con Modalidad al lado del # de Orden */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--color-border)]">
        <div className="space-y-1">
          <span className="text-caption uppercase tracking-wider text-[var(--color-brand)] font-[var(--font-heading)]">
            Comanda de Restaurante
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-main font-[var(--font-heading)] text-[var(--color-text-inverse)]">
              Detalle de la Orden #{order.id || "ORD"}
            </h2>
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-small font-bold bg-[var(--color-brand)]/15 text-[var(--color-brand)] border border-[var(--color-brand)]/40">
              <ServiceIcon className="w-4 h-4" />
              {parsedMeta.serviceType || "En Sala"}
            </span>
          </div>
        </div>

        <span className="px-4 py-1.5 rounded-full text-small font-[var(--font-heading)] bg-[var(--color-brand)] text-[var(--color-text-primary)]">
          {order.estado || "Pendiente"}
        </span>
      </div>

      {/* Distribución 2 Columnas */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* Columna Izquierda: Información de Mesa, Mesero, Pago y Observaciones limpias */}
        <div className="md:col-span-5 flex flex-col gap-3 p-5 rounded-2xl bg-[var(--color-surface-dark)] border border-[var(--color-border)]/70">
          <h3 className="text-subtitle font-[var(--font-heading)] text-[var(--color-text-inverse)] pb-2 border-b border-[var(--color-border)]/50">
            Información del Servicio
          </h3>

          <div className="flex items-center gap-3 py-2">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-brand)]/15 text-[var(--color-brand)]">
              <Utensils className="w-5 h-5" />
            </span>
            <div>
              <p className="text-small text-[var(--color-text-muted)]">
                Mesa asignada
              </p>
              <p className="text-body font-[var(--font-heading)] text-[var(--color-text-inverse)]">
                Mesa {parsedMeta.tableLabel || order.mesa || "-"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 py-2">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-brand)]/15 text-[var(--color-brand)]">
              <User className="w-5 h-5" />
            </span>
            <div>
              <p className="text-small text-[var(--color-text-muted)]">
                Mesero responsable
              </p>
              <p className="text-body font-[var(--font-heading)] text-[var(--color-text-inverse)]">
                {order.mesero || "No asignado"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 py-2">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-brand)]/15 text-[var(--color-brand)]">
              <CalendarClock className="w-5 h-5" />
            </span>
            <div>
              <p className="text-small text-[var(--color-text-muted)]">
                Fecha y hora de registro
              </p>
              <p className="text-medium font-[var(--font-body)] text-[var(--color-text-inverse)]">
                {formattedDate}
              </p>
            </div>
          </div>

          {/* Información de Pago / Caja */}
          <div className="flex items-start gap-3 py-2 pt-3 border-t border-[var(--color-border)]/40">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-brand)]/15 text-[var(--color-brand)]">
              <CreditCard className="w-5 h-5" />
            </span>
            <div className="space-y-0.5">
              <p className="text-small text-[var(--color-text-muted)]">
                Método de pago (Caja)
              </p>
              <p className="text-body font-[var(--font-heading)] text-[var(--color-text-inverse)]">
                {parsedMeta.paymentMethod ||
                  (order.estado === "Pagada"
                    ? "Pagada en caja"
                    : "Pendiente por cobrar")}
              </p>
              {parsedMeta.paidAmount > 0 && (
                <p className="text-caption text-[var(--color-text-muted)]">
                  Recibido: ${parsedMeta.paidAmount.toLocaleString("es-CO")} ·
                  Devuelta: ${(parsedMeta.changeAmount || 0).toLocaleString("es-CO")}
                </p>
              )}
            </div>
          </div>

          {parsedMeta.cleanNotes && (
            <div className="flex items-start gap-3 py-2 pt-3 border-t border-[var(--color-border)]/40">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-brand)]/15 text-[var(--color-brand)]">
                <MessageSquareText className="w-5 h-5" />
              </span>
              <div>
                <p className="text-small text-[var(--color-text-muted)]">
                  Observaciones de cocina
                </p>
                <p className="text-medium font-[var(--font-body)] text-[var(--color-text-inverse)]">
                  {parsedMeta.cleanNotes}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Columna Derecha: Platillos Solicitados + Total de la Cuenta */}
        <div className="md:col-span-7 flex flex-col justify-between p-5 rounded-2xl bg-[var(--color-surface-dark)] border border-[var(--color-border)]/70 space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[var(--color-border)]/50">
              <h3 className="text-subtitle font-[var(--font-heading)] text-[var(--color-text-inverse)] flex items-center gap-2">
                <ChefHat className="w-5 h-5 text-[var(--color-brand)]" />
                Platillos Solicitados
              </h3>
              <span className="text-small text-[var(--color-text-muted)]">
                {dishItems.length} ítem(s)
              </span>
            </div>

            {dishItems.length > 0 ? (
              <div className="space-y-2">
                {dishItems.map((item, idx) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-3 rounded-xl bg-[var(--color-background-inverse)] border border-[var(--color-border)]/60 px-4 py-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <CheckCircle2 className="w-4 h-4 text-[var(--color-brand)] shrink-0" />
                      <span className="text-medium font-[var(--font-body)] text-[var(--color-text-inverse)] break-words">
                        {item.raw}
                      </span>
                    </div>
                    <span className="text-small font-bold text-[var(--color-brand)] shrink-0">
                      {item.lineTotal > 0
                        ? `$${item.lineTotal.toLocaleString("es-CO")}`
                        : `Ítem #${idx + 1}`}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-medium text-[var(--color-text-muted)] py-4">
                No se especificaron detalles en esta orden.
              </p>
            )}
          </div>

          <div className="pt-3 border-t border-dashed border-[var(--color-border)] space-y-2">
            {totalToShow > 0 && (
              <div className="flex items-baseline justify-between">
                <span className="text-medium font-semibold text-[var(--color-text-inverse)] flex items-center gap-1.5">
                  <Receipt className="w-4 h-4 text-[var(--color-brand)]" />
                  Total de la comanda
                </span>
                <span className="text-2xl font-extrabold font-[var(--font-heading)] text-[var(--color-brand)]">
                  ${totalToShow.toLocaleString("es-CO")}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between text-small">
              <span className="text-[var(--color-text-muted)]">
                Estado actual en cocina / caja
              </span>
              <span className="font-[var(--font-heading)] text-[var(--color-brand)]">
                {order.estado || "Pendiente"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Acciones */}
      <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-2">
        {onBack && (
          <Button
            variant="secondary"
            type="button"
            onClick={onBack}
            className="w-full sm:w-auto"
          >
            <ArrowLeft className="w-4 h-4" />
            Volver a la lista
          </Button>
        )}

        {isClosedOrder ? (
          <div className="flex flex-wrap items-center justify-end gap-3 w-full sm:w-auto">
            {order.estado === "Pagada" && (
              <Button
                variant="primary"
                type="button"
                onClick={() => setIsReceiptModalOpen(true)}
                className="w-full sm:w-auto"
              >
                <Printer className="w-4 h-4" />
                Ver / Imprimir Recibo
              </Button>
            )}
            <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 border border-[var(--color-border)] text-small text-[var(--color-text-muted)]">
              <Lock className="w-4 h-4 text-[var(--color-brand)]" />
              Orden cerrada ({order.estado}) — No admite modificaciones
            </div>
          </div>
        ) : (
          onEdit && (
            <Button
              variant="primary"
              type="button"
              onClick={onEdit}
              className="w-full sm:w-auto"
            >
              <Pencil className="w-4 h-4" />
              Editar / Agregar Platillo
            </Button>
          )
        )}
      </div>

      {/* Modal de Reimpresión / Descarga PDF del Recibo POS para Órdenes Pagadas */}
      <OrderReceiptModal
        isOpen={isReceiptModalOpen}
        showSuccessBanner={false}
        onClose={() => setIsReceiptModalOpen(false)}
        receiptData={{
          orderId: order.id,
          tableLabel: parsedMeta.tableLabel || String(order.mesa ?? ""),
          serviceType: parsedMeta.serviceType || "En Sala",
          waiterName: order.mesero || "Sin asignar",
          dateStr: formattedDate,
          items: dishItems,
          totalAmount: totalToShow,
          paymentMethod: parsedMeta.paymentMethod || "Pagada en caja",
          paidAmount: parsedMeta.paidAmount,
          changeAmount: parsedMeta.changeAmount,
        }}
      />
    </div>
  );
}
