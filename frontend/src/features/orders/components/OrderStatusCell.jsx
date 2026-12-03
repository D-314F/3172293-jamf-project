import { useState } from "react";
import { Select } from "@/shared";
import { ESTADOS_ORDEN } from "../data/ordersData";
import { updateOrder } from "../services/orderServices";
import OrderPaymentModal from "./OrderPaymentModal";
import {
  showConfirmDeleteAlert,
  showSuccessAlert,
  showCancelAlert,
  showUserErrorAlert,
} from "@/shared/services/alertService";

export default function OrderStatusCell({ order, canEdit = true }) {
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const status = order.estado || "En preparación";

  const handleStatusSelect = async (e) => {
    const newStatus = e.target.value;
    if (!newStatus || newStatus === status) return;

    // Al marcar "Pagada", se abre el Modal de Cobro POS para elegir método de pago y devuelta
    if (newStatus === "Pagada") {
      setIsPaymentModalOpen(true);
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

  const handleConfirmPayment = async ({
    observations,
  }) => {
    try {
      await updateOrder(order.id, {
        estado: "Pagada",
        observations,
      });

      window.dispatchEvent(
        new CustomEvent("jamf:order-status-updated", {
          detail: { id: order.id, estado: "Pagada", observations },
        })
      );
    } catch (err) {
      showUserErrorAlert({
        title: "Error al registrar pago",
        text: err.message || "No se pudo completar el cobro de la orden.",
      });
      throw err;
    }
  };

  return (
    <div className="min-w-[185px]">
      <Select
        value={status}
        options={ESTADOS_ORDEN}
        disabled={!canEdit}
        onChange={handleStatusSelect}
        confirmChange={false}
        hidePlaceholder={true}
        itemName={`la orden #${order.id} (Mesa ${order.mesa})`}
        className="bg-[var(--color-background)] text-[var(--color-text-primary)] min-h-[48px] text-medium font-medium border-[var(--color-brand)] cursor-pointer"
      />

      <OrderPaymentModal
        isOpen={isPaymentModalOpen}
        order={order}
        onClose={() => setIsPaymentModalOpen(false)}
        onConfirmPayment={handleConfirmPayment}
        onReceiptDone={() => setIsPaymentModalOpen(false)}
      />
    </div>
  );
}
