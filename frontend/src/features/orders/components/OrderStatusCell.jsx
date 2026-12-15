import { useNavigate } from "react-router-dom";
import { Select } from "@/shared";
import { ESTADOS_ORDEN } from "../data/ordersData";
import { updateOrder } from "../services/orderServices";
import {
  showConfirmDeleteAlert,
  showSuccessAlert,
  showCancelAlert,
  showUserErrorAlert,
} from "@/shared/services/alertService";

export default function OrderStatusCell({ order, canEdit = true }) {
  const navigate = useNavigate();
  const status = order.estado || "En preparación";
  const normalizedStatus = String(status).trim().toLowerCase();
  const isTerminalStatus =
    normalizedStatus === "pagada" ||
    normalizedStatus === "cancelada" ||
    normalizedStatus === "cancelado";

  const handleStatusSelect = async (e) => {
    const newStatus = e.target.value;
    if (!newStatus || newStatus === status || isTerminalStatus) return;

    // Todo cobro ("Pagada") pasa obligatoriamente por el módulo de Caja para registrar cajero, turno y movimiento de dinero
    if (newStatus === "Pagada") {
      navigate(`/dashboard/cash-register?payOrderId=${order.id}`);
      return;
    }

    const result = await showConfirmDeleteAlert({
      title: "¿Estás seguro?",
      text: `¿Deseas cambiar el estado de la orden #${order.id} (Mesa ${order.mesa}) a "${newStatus}"?`,
      confirmButtonText: "Sí, cambiar",
      cancelButtonText: "No, cancelar",
    });

    if (!result.isConfirmed) {
      showCancelAlert({
        title: "Cancelado",
        text: "El estado no sufrió ningún cambio.",
        timer: 1600,
      });
      return;
    }

    try {
      await updateOrder(order.id, { estado: newStatus });

      window.dispatchEvent(
        new CustomEvent("jamf:order-status-updated", {
          detail: { id: order.id, estado: newStatus },
        })
      );

      await showSuccessAlert({
        title: "¡Estado actualizado!",
        text: `El estado cambió a "${newStatus}" con éxito.`,
        timer: 1800,
      });
    } catch (err) {
      showUserErrorAlert({
        title: "No se pudo actualizar",
        text: err.message || "Error al actualizar el estado de la orden.",
      });
    }
  };

  return (
    <div
      className="min-w-[185px]"
      title={
        isTerminalStatus
          ? normalizedStatus === "pagada"
            ? "Orden ya pagada y registrada en caja (estado bloqueado)"
            : "Orden cancelada (estado bloqueado)"
          : undefined
      }
    >
      <Select
        value={status}
        options={ESTADOS_ORDEN}
        disabled={!canEdit || isTerminalStatus}
        onChange={handleStatusSelect}
        confirmChange={false}
        hidePlaceholder={true}
        itemName={`la orden #${order.id} (Mesa ${order.mesa})`}
        className={`bg-[var(--color-background)] text-[var(--color-text-primary)] min-h-[48px] text-medium font-medium border-[var(--color-brand)] ${
          !canEdit || isTerminalStatus ? "opacity-75 cursor-not-allowed" : "cursor-pointer"
        }`}
      />
    </div>
  );
}
