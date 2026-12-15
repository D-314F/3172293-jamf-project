import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Save,
  Plus,
  UtensilsCrossed,
  ClipboardList,
  Trash2,
  Utensils,
  ShoppingBag,
  Bike,
  CreditCard,
} from "lucide-react";
import { Select, Input, Button, Checkbox, IconButton } from "@/shared";
import { ESTADOS_ORDEN, TIPOS_SERVICIO } from "../data/ordersData";
import { orderSchema } from "../schemas/orderSchema";
import { getUsers } from "@/features/users/services/userServices";
import { getDishes } from "@/features/dishes/services/dishServices";
import { getDishCategories } from "@/services/selectService";
import { normalizeCategoryLabel } from "@/features/dishes/utils/dishImages";
import {
  parseOrderObservations,
  buildOrderObservations,
  parseDishItemsWithPrices,
} from "../utils/orderMetadata";
import OrderPaymentModal from "./OrderPaymentModal";
import {
  showSuccessAlert,
  showCancelAlert,
  showUserErrorAlert,
  showConfirmDeleteAlert,
} from "@/shared/services/alertService";

function countDishesInString(rawDishStr = "") {
  const map = new Map();
  String(rawDishStr || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .forEach((entry) => {
      const m = entry.match(/^(\d+)x\s+(.+)$/i);
      const qty = m ? Number(m[1]) : 1;
      const name = (m ? m[2] : entry).trim().toLowerCase();
      map.set(name, (map.get(name) || 0) + qty);
    });
  return map;
}

export default function EditOrderContent({
  initialFormData = {},
  onSubmit,
}) {
  const navigate = useNavigate();

  // Extraer metadatos estructurados [En Sala | Mesa A6 | Total: $X | Pago: Y] para no mostrarlos crudos en Observaciones
  const initialMeta = useMemo(
    () => parseOrderObservations(initialFormData?.observations || ""),
    [initialFormData?.observations]
  );

  const [formData, setFormData] = useState(() => ({
    ...initialFormData,
    observations: initialMeta.cleanNotes,
  }));
  const [serviceType, setServiceType] = useState(
    initialMeta.serviceType || "En Sala"
  );
  const [paymentInfo, setPaymentInfo] = useState({
    paymentMethod: initialMeta.paymentMethod || "",
    paidAmount: initialMeta.paidAmount,
    changeAmount: initialMeta.changeAmount,
  });
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);

  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const [categoryOptions, setCategoryOptions] = useState(["Todas"]);
  const [waiterOptions, setWaiterOptions] = useState([]);
  const [menuDishes, setMenuDishes] = useState([]);
  const [extraCategory, setExtraCategory] = useState("Todas");
  const [extraDishName, setExtraDishName] = useState("");
  const [extraDishQty, setExtraDishQty] = useState(1);
  const [initialDishCounts] = useState(() =>
    countDishesInString(initialFormData?.dishId || "")
  );

  useEffect(() => {
    let mounted = true;
    async function loadOptions() {
      try {
        const [usersList, dishesList, dishCategoriesList] = await Promise.all([
          getUsers().catch(() => []),
          getDishes().catch(() => []),
          getDishCategories().catch(() => []),
        ]);
        if (!mounted) return;

        if (Array.isArray(dishCategoriesList) && dishCategoriesList.length > 0) {
          setCategoryOptions([
            "Todas",
            ...dishCategoriesList.map((c) => c.label),
          ]);
        }

        const waiters = (Array.isArray(usersList) ? usersList : [])
          .filter(
            (u) =>
              Boolean(u.isActive ?? u.is_active ?? true) &&
              ["mesero", "administrador", "cajero"].includes(
                String(u.userRole || u.userType || "").trim().toLowerCase()
              )
          )
          .map((u) => {
            const name = String(u.userName || "").trim();
            return {
              value: name,
              label: `${name} (${u.userRole || u.userType || "Mesero"})`,
            };
          });

        setWaiterOptions(waiters);

        const activeDishes = (Array.isArray(dishesList) ? dishesList : [])
          .filter((d) => d.activo ?? d.isActive ?? true)
          .map((d, idx) => ({
            id: d.id ?? idx + 1,
            name: d.nombre || d.dishName || d.name || `Platillo ${idx + 1}`,
            category: normalizeCategoryLabel(
              d.categoria || d.dishCategory || "Platos Fuertes"
            ),
            price: Number(d.precio ?? d.dishPrice ?? d.price ?? 0),
            stock: Number(d.effectiveStock ?? d.stock ?? d.dishStock ?? 0),
          }));

        setMenuDishes(activeDishes);
      } catch (err) {
        console.error("Error cargando meseros y platillos:", err);
      }
    }
    loadOptions();
    return () => {
      mounted = false;
    };
  }, []);

  // Lista desglosada de platillos con cálculo EN VIVO de precio por ítem y total general
  const { items: parsedDishItems, totalAmount: liveTotalAmount } = useMemo(
    () => parseDishItemsWithPrices(formData?.dishId || "", menuDishes),
    [formData?.dishId, menuDishes]
  );

  const dishItems = parsedDishItems.map((i) => i.raw);

  const effectiveTotal =
    liveTotalAmount > 0 ? liveTotalAmount : initialMeta.totalFromMeta || 0;
  const taxIncluded = Math.round(effectiveTotal * 0.08);

  const recalculateQuantity = (itemsArray) => {
    return itemsArray.reduce((acc, itemStr) => {
      const match = itemStr.match(/^(\d+)x\s+/i);
      return acc + (match ? Number(match[1]) : 1);
    }, 0);
  };

  const handleChange = (e) => {
    const { name, type, value, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));

    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  const handleAppendDish = async () => {
    if (!extraDishName) return;
    const qty = Math.max(1, Number(extraDishQty) || 1);
    const selectedDish = menuDishes.find((d) => d.name === extraDishName);

    if (selectedDish) {
      const currentCounts = countDishesInString(formData?.dishId || "");
      const key = extraDishName.trim().toLowerCase();
      const reservedOriginally = initialDishCounts.get(key) || 0;
      const maxAllowedTotal = reservedOriginally + Number(selectedDish.stock ?? 0);
      const currentInForm = currentCounts.get(key) || 0;

      if (currentInForm + qty > maxAllowedTotal) {
        const remainingToAdd = Math.max(0, maxAllowedTotal - currentInForm);
        await showUserErrorAlert({
          title: "Stock insuficiente",
          text:
            remainingToAdd === 0
              ? `Ya alcanzaste el límite máximo en stock para "${extraDishName}".`
              : `Solo puedes agregar ${remainingToAdd} unidad(es) adicional(es) de "${extraDishName}".`,
        });
        return;
      }
    }

    const newEntry = `${qty}x ${extraDishName}`;
    const updatedList = [...dishItems, newEntry];

    setFormData((prev) => ({
      ...prev,
      dishId: updatedList.join(", "),
      quantity: recalculateQuantity(updatedList),
    }));
    setExtraDishName("");
    setExtraDishQty(1);
    if (errors.dishId) {
      setErrors((prev) => ({ ...prev, dishId: "" }));
    }
  };

  const handleRemoveDishItem = async (indexToRemove) => {
    const targetItem = dishItems[indexToRemove] || "este platillo";
    const result = await showConfirmDeleteAlert({
      title: "¿Quitar platillo de la orden?",
      text: `¿Estás seguro de eliminar "${targetItem}" de la comanda?`,
      confirmButtonText: "Sí, quitar",
      cancelButtonText: "No, conservar",
    });
    if (!result.isConfirmed) return;

    const updatedList = dishItems.filter((_, idx) => idx !== indexToRemove);
    setFormData((prev) => ({
      ...prev,
      dishId: updatedList.join(", "),
      quantity: Math.max(1, recalculateQuantity(updatedList)),
    }));
  };

  const persistOrder = async (overridePayment = null, { skipNavigate = false } = {}) => {
    const activePayment = overridePayment || paymentInfo;
    const composedObservations = buildOrderObservations({
      serviceType,
      tableLabel: initialMeta.tableLabel || String(formData?.tableNumber || ""),
      totalAmount: effectiveTotal > 0 ? effectiveTotal : null,
      paymentMethod: activePayment.paymentMethod || "",
      paidAmount: activePayment.paidAmount ?? null,
      changeAmount: activePayment.changeAmount ?? null,
      cleanNotes: formData?.observations || "",
    });

    const dataToValidate = {
      ...formData,
      dishId: dishItems.join(", "),
      quantity: recalculateQuantity(dishItems),
      observations: composedObservations,
    };

    const result = orderSchema.safeParse(dataToValidate);

    if (!result.success) {
      const fieldErrors = {};
      result.error.issues.forEach((issue) => {
        const fieldName = issue.path[0];
        if (!fieldErrors[fieldName]) fieldErrors[fieldName] = issue.message;
      });
      setErrors(fieldErrors);

      await showUserErrorAlert({
        title: "Campos inválidos",
        text: "Por favor revisa los datos de la orden antes de guardar.",
      });
      throw new Error("Campos inválidos");
    }

    setErrors({});
    setLoading(true);

    try {
      if (onSubmit) {
        await onSubmit(dataToValidate);
      }

      if (!skipNavigate) {
        await showSuccessAlert({
          title: "Orden actualizada",
          text: "Los cambios de la orden se guardaron correctamente.",
          timer: 2000,
        });

        navigate("/dashboard/orderList");
      }
    } catch (error) {
      console.error("Error al actualizar la orden:", error);
      await showUserErrorAlert({
        title: "Error al actualizar",
        text: error.message || "No se pudieron guardar los cambios en el servidor.",
      });
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const initialStatusNormalized = String(initialFormData?.estado || "")
    .trim()
    .toLowerCase();
  const isTerminalStatus =
    initialStatusNormalized === "pagada" ||
    initialStatusNormalized === "cancelada" ||
    initialStatusNormalized === "cancelado";

  const handleStatusChange = (e) => {
    const nextStatus = e.target.value;
    if (isTerminalStatus) return;

    if (nextStatus === "Pagada" && formData?.id) {
      navigate(`/dashboard/cash-register?payOrderId=${formData.id}`);
      return;
    }

    handleChange(e);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (dishItems.length === 0) {
      setErrors((prev) => ({
        ...prev,
        dishId: "La orden debe tener al menos un platillo en la lista",
      }));
      await showUserErrorAlert({
        title: "Comanda sin platillos",
        text: "Agrega al menos un platillo a la orden antes de guardar.",
      });
      return;
    }

    // Si el usuario selecciona "Pagada" y aún no se ha registrado método de pago, abrir Modal de Cobro POS
    if (formData?.estado === "Pagada" && !paymentInfo.paymentMethod) {
      setIsPaymentModalOpen(true);
      return;
    }

    await persistOrder();
  };

  const handleCancel = async () => {
    const result = await showCancelAlert({
      title: "¿Deseas cancelar?",
      text: "Los cambios realizados no se guardarán.",
      timer: 3000,
    });

    if (result.isConfirmed) {
      navigate(-1);
    }
  };

  const ensuredWaiters =
    formData?.waiterId &&
    !waiterOptions.some((w) => w.value === formData.waiterId)
      ? [
          {
            value: formData.waiterId,
            label: `${formData.waiterId} (Asignado)`,
          },
          ...waiterOptions,
        ]
      : waiterOptions;

  const filteredExtraDishes =
    extraCategory === "Todas"
      ? menuDishes
      : menuDishes.filter((d) => d.category === extraCategory);

  const extraDishOptions = filteredExtraDishes.map((d) => ({
    value: d.name,
    label: `${d.name} ($${d.price.toLocaleString("es-CO")} · Stock: ${d.stock})`,
  }));

  const ServiceIcon =
    serviceType === "Para Llevar"
      ? ShoppingBag
      : serviceType === "Domicilio"
      ? Bike
      : Utensils;

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 pt-20 md:pt-28 pb-10 flex flex-col gap-4">
      <div className="flex justify-start">
        <Button
          variant="secondary"
          size="sm"
          type="button"
          onClick={() => navigate(-1)}
          className="!w-auto flex items-center gap-2"
        >
          <ArrowLeft className="w-4 h-4" />
          Atrás
        </Button>
      </div>

      {/* Formulario 3 Columnas usando exclusivamente componentes de @/shared */}
      <form onSubmit={handleSubmit}>
        <div className="bg-[var(--color-background-inverse)] text-[var(--color-text-inverse)] rounded-3xl p-6 sm:p-10 w-full grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 items-start border border-[var(--color-brand)]/60 shadow-2xl">
          {/* Encabezado con Badge destacado de Modalidad (En Sala / Para Llevar / Domicilio) al lado del # de Orden */}
          <div className="col-span-1 md:col-span-2 lg:col-span-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--color-border)] pb-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-xl sm:text-2xl font-bold font-[var(--font-heading)] text-[var(--color-text-inverse)]">
                  Editar Orden #{formData?.id}
                </h1>
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-small font-bold bg-[var(--color-brand)] text-[var(--color-text-primary)] shadow-sm">
                  <ServiceIcon className="w-4 h-4" />
                  {serviceType}
                </span>
              </div>
              <p className="text-small text-[var(--color-text-muted)]">
                Ajusta la mesa, la modalidad, el mesero o modifica los platillos de la comanda abierta
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              {paymentInfo.paymentMethod && (
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-small font-semibold bg-[var(--color-success)]/15 text-[var(--color-success)] border border-[var(--color-success)]/40">
                  <CreditCard className="w-3.5 h-3.5" />
                  Pago: {paymentInfo.paymentMethod}
                </span>
              )}
              <span className="px-4 py-1.5 rounded-full text-small font-[var(--font-heading)] bg-[var(--color-brand)]/15 text-[var(--color-brand)] border border-[var(--color-brand)]/40">
                Estado: {formData?.estado || "Pendiente"}
              </span>
            </div>
          </div>

          {/* Columna 1: Datos de Mesa, Modalidad, Mesero y Estado */}
          <div className="flex flex-col gap-5 bg-[var(--color-surface-dark)]/50 p-6 rounded-2xl border border-[var(--color-border)]/60">
            <Input
              label="Número de mesa"
              type="text"
              name="tableNumber"
              value={formData?.tableNumber || ""}
              onChange={handleChange}
              placeholder="Ej. 5"
              error={errors.tableNumber}
            />

            <Select
              label="Modalidad del servicio"
              name="serviceType"
              value={serviceType}
              hidePlaceholder={true}
              onChange={(e) => setServiceType(e.target.value)}
              options={TIPOS_SERVICIO}
            />

            <Select
              label="Mesero responsable"
              name="waiterId"
              value={formData?.waiterId || ""}
              onChange={handleChange}
              options={ensuredWaiters}
              error={errors.waiterId}
            />

            <Select
              label="Estado de la Orden"
              name="estado"
              value={formData?.estado || ""}
              disabled={isTerminalStatus}
              onChange={handleStatusChange}
              options={ESTADOS_ORDEN.map((estado) => ({
                value:
                  typeof estado === "object"
                    ? estado.id || estado.value
                    : estado,
                label:
                  typeof estado === "object"
                    ? estado.label || estado.nombre
                    : estado,
              }))}
              error={errors.estado}
            />
          </div>

          {/* Columna 2: Agregar Platillo Adicional + Observaciones Limpias de Cocina */}
          <div className="flex flex-col gap-5 bg-[var(--color-surface-dark)]/50 p-6 rounded-2xl border border-[var(--color-border)]/60">
            <div className="p-4 rounded-xl bg-[var(--color-background-inverse)] border border-[var(--color-border)]/70 space-y-4">
              <p className="text-medium font-semibold text-[var(--color-brand)] flex items-center gap-1.5">
                <UtensilsCrossed className="w-4 h-4" />
                ¿Pidieron otro platillo o bebida?
              </p>

              <Select
                label="Filtrar por categoría"
                name="extraCategory"
                value={extraCategory}
                hidePlaceholder={true}
                onChange={(e) => {
                  setExtraCategory(e.target.value);
                  setExtraDishName("");
                }}
                options={categoryOptions.map((c) => ({ value: c, label: c }))}
              />

              <Select
                label="Platillo adicional"
                name="extraDishName"
                value={extraDishName}
                onChange={(e) => setExtraDishName(e.target.value)}
                options={extraDishOptions}
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                <Input
                  label="Cant."
                  type="number"
                  name="extraDishQty"
                  min={1}
                  max={20}
                  value={extraDishQty}
                  onChange={(e) => setExtraDishQty(e.target.value)}
                />

                <div className="sm:col-span-2">
                  <Button
                    type="button"
                    variant="primary"
                    onClick={handleAppendDish}
                    disabled={!extraDishName}
                    className="w-full"
                  >
                    <Plus className="w-4 h-4" />
                    Anexar
                  </Button>
                </div>
              </div>
            </div>

            <Input
              label="Observaciones de cocina"
              type="text"
              name="observations"
              value={formData?.observations || ""}
              onChange={handleChange}
              placeholder="Ej: Sin cebolla, término 3/4, salsa aparte..."
              error={errors.observations}
            />
          </div>

          {/* Columna 3: Lista de Platillos + Precio Total en Vivo + Botones */}
          <div className="flex flex-col items-center justify-between gap-5 bg-[var(--color-surface-dark)]/50 p-6 rounded-2xl border border-[var(--color-border)]/60 w-full h-full">
            <div className="w-full flex flex-col p-4 rounded-xl bg-[var(--color-background-inverse)] border border-[var(--color-border)]/60 space-y-3">
              <div className="flex items-center justify-between border-b border-[var(--color-border)]/50 pb-2.5">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-full bg-[var(--color-brand)]/15 border border-[var(--color-brand)]/40 flex items-center justify-center text-[var(--color-brand)] shrink-0">
                    <ClipboardList className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-body font-bold leading-tight">
                      Mesa {initialMeta.tableLabel || `#${formData?.tableNumber || "S/N"}`}
                    </p>
                    <p className="text-caption text-[var(--color-text-muted)]">
                      {parsedDishItems.length} ítem(s) en la comanda
                    </p>
                  </div>
                </div>
              </div>

              {/* Lista vertical con precio individual por platillo y botón de quitar */}
              {parsedDishItems.length > 0 ? (
                <div className="flex flex-col gap-2 w-full">
                  {parsedDishItems.map((item, idx) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--color-surface-dark)] border border-[var(--color-border)]/60"
                    >
                      <div className="min-w-0 flex-1 text-left">
                        <p className="text-small text-[var(--color-text-inverse)] break-words leading-snug">
                          {item.raw}
                        </p>
                        {item.lineTotal > 0 && (
                          <p className="text-caption text-[var(--color-brand)] font-semibold">
                            ${item.lineTotal.toLocaleString("es-CO")}
                          </p>
                        )}
                      </div>

                      <IconButton
                        variant="danger"
                        size="sm"
                        ariaLabel={`Quitar ${item.raw} de la orden`}
                        onClick={() => handleRemoveDishItem(idx)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </IconButton>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-small text-[var(--color-brand-soft)] text-center py-3">
                  {errors.dishId || "No hay platillos en la orden. Anexa al menos uno."}
                </p>
              )}

              {/* Resumen de Total en Vivo que se recalcula al agregar o quitar platos */}
              <div className="pt-3 mt-1 border-t border-dashed border-[var(--color-border)] space-y-1.5">
                <div className="flex items-center justify-between text-caption text-[var(--color-text-muted)]">
                  <span>Subtotal base</span>
                  <span>
                    ${Math.max(0, effectiveTotal - taxIncluded).toLocaleString("es-CO")}
                  </span>
                </div>
                <div className="flex items-center justify-between text-caption text-[var(--color-text-muted)]">
                  <span>Impoconsumo (8% incl.)</span>
                  <span>${taxIncluded.toLocaleString("es-CO")}</span>
                </div>
                <div className="flex items-baseline justify-between pt-1.5 border-t border-[var(--color-border)]/50">
                  <span className="text-small font-bold text-[var(--color-text-inverse)]">
                    Total actualizado
                  </span>
                  <span className="text-xl font-extrabold font-[var(--font-heading)] text-[var(--color-brand)]">
                    ${effectiveTotal.toLocaleString("es-CO")}
                  </span>
                </div>
              </div>
            </div>

            <div className="w-full pt-1">
              <Checkbox
                id="isActive"
                name="isActive"
                label="Estado del registro (Activo)"
                checked={Boolean(formData?.isActive)}
                onChange={handleChange}
              />
            </div>

            <div className="w-full flex flex-col gap-4 pt-6 border-t border-[var(--color-border)]/60">
              <Button
                variant="secondary"
                type="button"
                disabled={loading}
                onClick={handleCancel}
                className="w-full"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={loading}
                className="w-full"
              >
                <Save className="w-4 h-4" />
                {loading
                  ? "Guardando..."
                  : formData?.estado === "Pagada" && !paymentInfo.paymentMethod
                  ? "Cobrar y Cerrar Orden"
                  : "Aplicar Cambios"}
              </Button>
            </div>
          </div>
        </div>
      </form>

      {/* Modal de Cobro POS + Recibo imprimible si el usuario marca "Pagada" desde Editar Orden */}
      <OrderPaymentModal
        isOpen={isPaymentModalOpen}
        order={{
          ...formData,
          detalles: dishItems.join(", "),
          observations: buildOrderObservations({
            serviceType,
            tableLabel: initialMeta.tableLabel || String(formData?.tableNumber || ""),
            totalAmount: effectiveTotal,
            cleanNotes: formData?.observations || "",
          }),
        }}
        liveTotalOverride={effectiveTotal}
        onClose={() => setIsPaymentModalOpen(false)}
        onConfirmPayment={async (paymentData) => {
          setPaymentInfo(paymentData);
          await persistOrder(paymentData, { skipNavigate: true });
        }}
        onReceiptDone={() => {
          setIsPaymentModalOpen(false);
          navigate("/dashboard/orderList");
        }}
        receiptCloseLabel="Listo / Volver al listado"
      />
    </div>
  );
}
