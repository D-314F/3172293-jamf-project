import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  ChefHat,
  Clock,
  RefreshCw,
  CheckCircle2,
  Flame,
  Utensils,
  ShoppingBag,
  Bike,
  MessageSquareText,
  ArrowLeft,
} from "lucide-react";
import { Button } from "@/shared";
import { getOrders, updateOrder } from "../services/orderServices";
import { parseOrderObservations } from "../utils/orderMetadata";
import {
  showSuccessAlert,
  showUserErrorAlert,
} from "@/shared/services/alertService";

const KDS_FILTERS = [
  { id: "active", label: "Activas en cocina" },
  { id: "Pendiente", label: "Pendientes" },
  { id: "En preparación", label: "En preparación" },
  { id: "Entregada", label: "Entregadas hoy" },
];

function getTodayKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
}

function getMinutesElapsed(fecha, nowMs) {
  if (!fecha) return 0;
  const diff = Math.max(0, nowMs - new Date(fecha).getTime());
  return Math.floor(diff / 60000);
}

/**
 * Pantalla de Cocina (KDS — Kitchen Display System) en tiempo real.
 * Auto-refresca cada 15 segundos para que cocina vea comandas nuevas y las marque listas con 1 toque.
 */
export default function KitchenDisplayPage() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshTick, setRefreshTick] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [activeFilter, setActiveFilter] = useState("active");
  const [updatingId, setUpdatingId] = useState(null);

  useEffect(() => {
    let mounted = true;

    const loadKitchenOrders = async () => {
      try {
        const data = await getOrders();
        if (mounted) {
          setOrders(Array.isArray(data) ? data : []);
          setNowMs(Date.now());
        }
      } catch (err) {
        console.error("Error cargando comandas KDS:", err);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    loadKitchenOrders();
    const interval = setInterval(loadKitchenOrders, 15000);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, [refreshTick]);

  // Filtrar comandas de hoy relevantes para cocina
  const todayOrders = useMemo(() => {
    const todayKey = getTodayKey();
    return orders.filter((o) => {
      if (!o.isActive) return false;
      if (!o.fecha) return true;
      const d = new Date(o.fecha);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
        d.getDate()
      ).padStart(2, "0")}`;
      return key === todayKey;
    });
  }, [orders]);

  const kitchenOrders = useMemo(() => {
    const list = todayOrders.filter((o) => {
      const st = String(o.estado || "").trim().toLowerCase();
      if (activeFilter === "active") {
        return st === "pendiente" || st === "en preparación" || st === "en preparacion";
      }
      if (activeFilter === "Pendiente") return st === "pendiente";
      if (activeFilter === "En preparación") {
        return st === "en preparación" || st === "en preparacion";
      }
      if (activeFilter === "Entregada") return st === "entregada";
      return false;
    });

    // En cocina conviene atender primero las más antiguas pendientes (FIFO)
    return [...list].sort((a, b) => Number(a.id) - Number(b.id));
  }, [todayOrders, activeFilter]);

  const counts = useMemo(() => {
    let pending = 0;
    let preparing = 0;
    let delivered = 0;
    todayOrders.forEach((o) => {
      const st = String(o.estado || "").trim().toLowerCase();
      if (st === "pendiente") pending += 1;
      else if (st === "en preparación" || st === "en preparacion") preparing += 1;
      else if (st === "entregada") delivered += 1;
    });
    return { pending, preparing, delivered, active: pending + preparing };
  }, [todayOrders]);

  const handleAdvanceStatus = async (order, nextStatus) => {
    try {
      setUpdatingId(order.id);
      await updateOrder(order.id, { estado: nextStatus });
      setOrders((prev) =>
        prev.map((o) => (o.id === order.id ? { ...o, estado: nextStatus } : o))
      );
      await showSuccessAlert({
        title:
          nextStatus === "Entregada"
            ? `Orden #${order.id} lista para servir`
            : `Orden #${order.id} en preparación`,
        text: `Mesa ${order.mesa} actualizada correctamente en cocina.`,
        timer: 1400,
      });
    } catch (err) {
      showUserErrorAlert({
        title: "No se pudo actualizar la comanda",
        text: err.message || "Error al cambiar el estado en cocina.",
      });
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-12 space-y-6">
      {/* Cabecera KDS */}
      <div className="bg-[var(--color-background-inverse)] border border-[var(--color-brand)]/40 rounded-3xl p-5 sm:p-6 shadow-xl flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => navigate("/dashboard/orderList")}
              className="!w-auto"
            >
              <ArrowLeft className="w-4 h-4" />
              Órdenes
            </Button>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold font-[var(--font-heading)] text-[var(--color-text-inverse)] flex items-center gap-2">
                <ChefHat className="w-6 h-6 text-[var(--color-brand)]" />
                Pantalla de Cocina (KDS)
              </h1>
              <p className="text-small text-[var(--color-text-muted)]">
                Comandas activas en tiempo real (orden de llegada • auto-actualización cada 15s)
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setRefreshTick((n) => n + 1)}
            className="!w-auto"
          >
            <RefreshCw className="w-4 h-4" />
            Actualizar ahora
          </Button>
        </div>

        {/* Pestañas de estado rápido */}
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[var(--color-border)]/40">
          {KDS_FILTERS.map((f) => {
            const active = activeFilter === f.id;
            const badgeCount =
              f.id === "active"
                ? counts.active
                : f.id === "Pendiente"
                ? counts.pending
                : f.id === "En preparación"
                ? counts.preparing
                : counts.delivered;

            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setActiveFilter(f.id)}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-small font-bold inline-flex items-center gap-2 border transition cursor-pointer ${
                  active
                    ? "bg-[var(--color-brand)] text-[var(--color-text-primary)] border-[var(--color-brand)] shadow"
                    : "bg-[var(--color-surface-dark)] text-[var(--color-text-muted)] border-[var(--color-border)] hover:text-[var(--color-text-inverse)]"
                }`}
              >
                <span>{f.label}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-caption font-extrabold ${
                    active
                      ? "bg-black/15 text-[var(--color-text-primary)]"
                      : "bg-[var(--color-background-inverse)] text-[var(--color-brand)]"
                  }`}
                >
                  {badgeCount}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tablero de Comandas KDS */}
      {loading ? (
        <div className="bg-[var(--color-background-inverse)] border border-[var(--color-border)] rounded-3xl p-12 text-center text-[var(--color-text-muted)]">
          Sincronizando comandas de cocina...
        </div>
      ) : kitchenOrders.length === 0 ? (
        <div className="bg-[var(--color-background-inverse)] border border-[var(--color-border)] rounded-3xl p-12 text-center space-y-2">
          <CheckCircle2 className="w-10 h-10 text-[var(--color-success)] mx-auto" />
          <h2 className="text-lg font-bold font-[var(--font-heading)] text-[var(--color-text-inverse)]">
            Cocina al día
          </h2>
          <p className="text-medium text-[var(--color-text-muted)]">
            No hay comandas en esta vista para el día de hoy.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {kitchenOrders.map((order) => {
            const meta = parseOrderObservations(order.observations);
            const mins = getMinutesElapsed(order.fecha, nowMs);
            const isPending =
              String(order.estado || "").trim().toLowerCase() === "pendiente";
            const isDelivered =
              String(order.estado || "").trim().toLowerCase() === "entregada";

            const timerTone =
              isDelivered
                ? "bg-[var(--color-success)]/15 text-[var(--color-success)] border-[var(--color-success)]/40"
                : mins >= 20
                ? "bg-[var(--color-error)]/20 text-[var(--color-error)] border-[var(--color-error)]/50"
                : mins >= 10
                ? "bg-[var(--color-warning)]/20 text-[var(--color-warning)] border-[var(--color-warning)]/50"
                : "bg-[var(--color-success)]/15 text-[var(--color-success)] border-[var(--color-success)]/40";

            const ServiceIcon =
              meta.serviceType === "Para Llevar"
                ? ShoppingBag
                : meta.serviceType === "Domicilio"
                ? Bike
                : Utensils;

            const dishList = String(order.detalles || order.dishId || "")
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean);

            return (
              <article
                key={order.id}
                className="flex flex-col justify-between rounded-3xl bg-[var(--color-background-inverse)] border border-[var(--color-brand)]/45 p-5 shadow-xl space-y-4"
              >
                <div className="space-y-3">
                  {/* Cabecera del Ticket */}
                  <div className="flex items-start justify-between gap-2 pb-3 border-b border-dashed border-[var(--color-border)]">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-lg font-extrabold font-[var(--font-heading)] text-[var(--color-text-inverse)]">
                          Mesa {meta.tableLabel || order.mesa}
                        </span>
                        <span className="px-2 py-0.5 rounded-lg text-caption font-bold bg-[var(--color-surface-dark)] text-[var(--color-brand)] border border-[var(--color-border)]">
                          #{order.id}
                        </span>
                      </div>
                      <p className="text-caption text-[var(--color-text-muted)] mt-1 inline-flex items-center gap-1.5">
                        <ServiceIcon className="w-3.5 h-3.5 text-[var(--color-brand)]" />
                        <span>{meta.serviceType || "En Sala"}</span>
                        <span>•</span>
                        <span>{order.mesero || "Mesero"}</span>
                      </p>
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded-xl text-caption font-bold border inline-flex items-center gap-1 shrink-0 ${timerTone}`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      {mins} min
                    </span>
                  </div>

                  {/* Platillos grandes para lectura rápida en cocina */}
                  <ul className="space-y-2">
                    {dishList.map((item, idx) => (
                      <li
                        key={`${order.id}-${idx}`}
                        className="px-3 py-2 rounded-xl bg-[var(--color-surface-dark)] border border-[var(--color-border)]/60 text-medium font-semibold text-[var(--color-text-inverse)] flex items-center gap-2"
                      >
                        <Flame className="w-4 h-4 text-[var(--color-brand)] shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>

                  {/* Notas limpias de cocina */}
                  {meta.cleanNotes && (
                    <div className="p-3 rounded-xl bg-[var(--color-brand)]/10 border border-[var(--color-brand)]/40 flex items-start gap-2">
                      <MessageSquareText className="w-4 h-4 text-[var(--color-brand)] shrink-0 mt-0.5" />
                      <p className="text-small text-[var(--color-text-inverse)] leading-snug">
                        <strong className="text-[var(--color-brand)]">Nota: </strong>
                        {meta.cleanNotes}
                      </p>
                    </div>
                  )}
                </div>

                {/* Acción rápida táctil */}
                <div className="pt-2 border-t border-[var(--color-border)]/40">
                  {isDelivered ? (
                    <div className="w-full min-h-[44px] rounded-xl bg-[var(--color-success)]/15 border border-[var(--color-success)]/40 text-[var(--color-success)] text-small font-bold flex items-center justify-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      Entregada a mesa
                    </div>
                  ) : isPending ? (
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      disabled={updatingId === order.id}
                      onClick={() => handleAdvanceStatus(order, "En preparación")}
                      className="w-full"
                    >
                      <Flame className="w-4 h-4" />
                      {updatingId === order.id
                        ? "Actualizando..."
                        : "Iniciar Preparación"}
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      disabled={updatingId === order.id}
                      onClick={() => handleAdvanceStatus(order, "Entregada")}
                      className="w-full"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {updatingId === order.id
                        ? "Actualizando..."
                        : "Marcar Lista / Entregada"}
                    </Button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
