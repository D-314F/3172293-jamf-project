import { useState, useEffect, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Wallet,
  Banknote,
  CreditCard,
  Smartphone,
  Lock,
  Unlock,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  History,
  RefreshCw,
  Receipt,
  Plus,
  CalendarDays,
  RotateCcw,
  ArrowDownLeft,
  ArrowUpRight,
  Monitor,
  MapPin,
  UserCheck,
  ChevronRight,
} from "lucide-react";
import { Button, Input, Select, Modal } from "@/shared";
import { getProfile } from "@/features/auth/services/authService";
import { getUsers } from "@/features/users/services/userServices";
import { getOrderById, updateOrder } from "../services/orderServices";
import {
  getCashOverview,
  createCashRegister,
  openCashShift,
  closeCashShift,
} from "../services/cashServices";
import OrderPaymentModal from "../components/OrderPaymentModal";
import {
  showConfirmDeleteAlert,
  showSuccessAlert,
  showUserErrorAlert,
} from "@/shared/services/alertService";

function formatCOP(value = 0) {
  return `$${Math.round(Number(value) || 0).toLocaleString("es-CO")}`;
}

export default function CashRegisterPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const payOrderIdParam = searchParams.get("payOrderId");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loggedUserName, setLoggedUserName] = useState("");
  const [loggedUserEmail, setLoggedUserEmail] = useState("");

  // Datos cargados desde PostgreSQL
  const [registers, setRegisters] = useState([]);
  const [cashierOptions, setCashierOptions] = useState([]);
  const [selectedCashier, setSelectedCashier] = useState("");
  const [pendingOrders, setPendingOrders] = useState([]);
  const [history, setHistory] = useState([]);
  const [historyDateFilter, setHistoryDateFilter] = useState("");

  // Nivel actual: null = Lobby de todas las Cajas Registradoras | string (ej. "CAJA-01") = Dentro de esa caja
  const [activeRegisterCode, setActiveRegisterCode] = useState(null);

  // Modal para crear una nueva Caja Registradora física (solo Admin)
  const [isCreateRegisterOpen, setIsCreateRegisterOpen] = useState(false);
  const [newRegCode, setNewRegCode] = useState("");
  const [newRegName, setNewRegName] = useState("");
  const [newRegLocation, setNewRegLocation] = useState("");

  // Formulario de apertura de turno en la caja seleccionada
  const [openingBalance, setOpeningBalance] = useState("200000");
  const [openingNotes, setOpeningNotes] = useState("");

  // Formulario de cierre / arqueo
  const [countedCash, setCountedCash] = useState("");
  const [closingNotes, setClosingNotes] = useState("");

  // Orden en proceso de cobro (solo cuando el cajero ya eligió una caja abierta)
  const [manualOrderToPay, setManualOrderToPay] = useState(null);
  const [fetchedParamOrder, setFetchedParamOrder] = useState(null);

  useEffect(() => {
    let mounted = true;

    const loadCash = async () => {
      try {
        const [overview, profile, usersList] = await Promise.all([
          getCashOverview({ date: historyDateFilter }),
          getProfile().catch(() => null),
          getUsers().catch(() => []),
        ]);
        if (!mounted) return;

        setRegisters(Array.isArray(overview?.registers) ? overview.registers : []);
        setPendingOrders(
          Array.isArray(overview?.pendingOrders) ? overview.pendingOrders : []
        );
        setHistory(Array.isArray(overview?.history) ? overview.history : []);

        const loggedName = String(profile?.userName || "").trim();
        const loggedEmail = String(profile?.userEmail || "").trim();
        const loggedRole = String(
          profile?.userType || profile?.userRole || "Cajero"
        ).trim();
        const profileGroups = Array.isArray(profile?.groups)
          ? profile.groups.map((g) => String(g).trim().toLowerCase())
          : [];
        const userIsAdmin =
          loggedRole.toLowerCase() === "administrador" ||
          profileGroups.includes("administrador");
        setIsAdmin(userIsAdmin);
        setLoggedUserName(loggedName);
        setLoggedUserEmail(loggedEmail);

        let cashiers = (Array.isArray(usersList) ? usersList : [])
          .filter(
            (u) =>
              Boolean(u.isActive ?? u.is_active ?? true) &&
              ["cajero", "administrador", "mesero"].includes(
                String(u.userRole || u.userType || "").trim().toLowerCase()
              )
          )
          .map((u) => ({
            value: String(u.userName || "").trim(),
            label: `${String(u.userName || "").trim()} (${
              u.userRole || u.userType || "Cajero"
            })`,
          }));

        if (loggedName && !cashiers.some((c) => c.value === loggedName)) {
          cashiers = [
            { value: loggedName, label: `${loggedName} (${loggedRole})` },
            ...cashiers,
          ];
        }

        setCashierOptions(cashiers);
        setSelectedCashier((prev) =>
          userIsAdmin
            ? prev || loggedName || cashiers[0]?.value || "Cajero"
            : loggedName || loggedEmail || "Cajero"
        );
      } catch (err) {
        if (!mounted) return;
        console.error("Error cargando cajas:", err);
        showUserErrorAlert({
          title: "Error al cargar cajas",
          text: err.message || "No se pudo consultar el estado de cajas.",
        });
      } finally {
        if (mounted) setLoading(false);
      }
    };

    loadCash();
    return () => {
      mounted = false;
    };
  }, [reloadTick, historyDateFilter]);

  // Propiedad de caja: un turno abierto solo puede ser operado por su cajero titular o un Administrador
  const canAccessRegister = (reg) => {
    if (!reg?.isOpen || !reg?.activeShift) return true;
    if (isAdmin) return true;
    const ownerNorm = String(reg.activeShift.openedBy || "").trim().toLowerCase();
    const nameNorm = String(loggedUserName || "").trim().toLowerCase();
    const emailNorm = String(loggedUserEmail || "").trim().toLowerCase();
    return Boolean(
      (nameNorm && ownerNorm === nameNorm) || (emailNorm && ownerNorm === emailNorm)
    );
  };

  // Caja física seleccionada actualmente (o null si estamos en el Lobby)
  const selectedRegister = useMemo(
    () =>
      registers.find(
        (r) => String(r.code).toUpperCase() === String(activeRegisterCode || "").toUpperCase()
      ) || null,
    [registers, activeRegisterCode]
  );

  const activeShift = selectedRegister?.activeShift || null;

  // Solo abre automáticamente el Modal de Cobro de ?payOrderId= cuando el cajero YA eligió una caja abierta
  const orderFromPendingParam = useMemo(() => {
    if (!payOrderIdParam || !activeShift) return null;
    return (
      pendingOrders.find((o) => String(o.id) === String(payOrderIdParam)) ||
      null
    );
  }, [payOrderIdParam, activeShift, pendingOrders]);

  const orderToPay =
    manualOrderToPay ||
    orderFromPendingParam ||
    (payOrderIdParam &&
    activeShift &&
    String(fetchedParamOrder?.id) === String(payOrderIdParam)
      ? fetchedParamOrder
      : null);

  useEffect(() => {
    if (!payOrderIdParam || !activeShift || loading || orderFromPendingParam) {
      return;
    }

    let mounted = true;
    getOrderById(payOrderIdParam)
      .then((ord) => {
        if (!mounted || !ord) return;
        const st = String(ord.estado || "").trim().toLowerCase();
        if (st === "pagada" || st === "cancelada" || st === "cancelado") {
          setSearchParams({}, { replace: true });
          return;
        }
        setFetchedParamOrder(ord);
      })
      .catch(() => {
        if (mounted) setSearchParams({}, { replace: true });
      });

    return () => {
      mounted = false;
    };
  }, [payOrderIdParam, activeShift, loading, orderFromPendingParam, setSearchParams]);

  // Crear nueva Caja Registradora física (solo Admin)
  const handleCreateRegisterSubmit = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const res = await createCashRegister({
        code: newRegCode,
        name: newRegName,
        location: newRegLocation,
      });
      setIsCreateRegisterOpen(false);
      setNewRegCode("");
      setNewRegName("");
      setNewRegLocation("");
      setReloadTick((n) => n + 1);
      await showSuccessAlert({
        title: "Caja registradora creada",
        text: `Se agregó "${res.register?.code} — ${res.register?.name}" al restaurante.`,
        timer: 1800,
      });
    } catch (err) {
      showUserErrorAlert({
        title: "No se pudo crear la caja",
        text: err.message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  // Abrir turno en la Caja seleccionada
  const handleOpenShift = async (e) => {
    e.preventDefault();
    if (!selectedRegister) return;

    const numericBase = Number(openingBalance);
    if (!Number.isFinite(numericBase) || numericBase < 0) {
      await showUserErrorAlert({
        title: "Base inicial inválida",
        text: "Ingresa un monto numérico mayor o igual a $0.",
      });
      return;
    }

    if (!selectedCashier) {
      await showUserErrorAlert({
        title: "Selecciona el cajero",
        text: "Indica quién es el cajero responsable de esta caja.",
      });
      return;
    }

    try {
      setSubmitting(true);
      await openCashShift({
        registerCode: selectedRegister.code,
        openedBy: selectedCashier,
        openingBalance: numericBase,
        notes: openingNotes.trim(),
      });
      setOpeningNotes("");
      setReloadTick((n) => n + 1);
      await showSuccessAlert({
        title: `${selectedRegister.code} abierta`,
        text: `Turno iniciado por ${selectedCashier} con base de ${formatCOP(numericBase)}.`,
        timer: 1800,
      });
    } catch (err) {
      showUserErrorAlert({
        title: "No se pudo abrir la caja",
        text: err.message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  // Cobrar orden dentro de la caja seleccionada
  const handleConfirmOrderPayment = async ({ observations }) => {
    if (!orderToPay || !activeShift) return;
    try {
      await updateOrder(orderToPay.id, {
        estado: "Pagada",
        observations,
        cashShiftId: activeShift.id,
      });
      setReloadTick((n) => n + 1);
    } catch (err) {
      setReloadTick((n) => n + 1);
      showUserErrorAlert({
        title: "No se pudo registrar el cobro",
        text: err.message || "No se pudo registrar el cobro en caja.",
      });
      throw err;
    }
  };

  const handleFinishReceipt = () => {
    setManualOrderToPay(null);
    setFetchedParamOrder(null);
    if (payOrderIdParam) {
      setSearchParams({}, { replace: true });
    }
    setReloadTick((n) => n + 1);
  };

  const countedNumber =
    countedCash === ""
      ? null
      : Number(String(countedCash).replace(/[^\d]/g, ""));
  const liveDifference =
    activeShift && countedNumber !== null
      ? countedNumber - (activeShift.expectedCash || 0)
      : null;

  const handleCloseShift = async (e) => {
    e.preventDefault();
    if (!activeShift) return;

    if (
      countedNumber === null ||
      !Number.isFinite(countedNumber) ||
      countedNumber < 0
    ) {
      await showUserErrorAlert({
        title: "Ingresa el efectivo contado",
        text: "Cuenta el dinero físico del cajón e ingresa el monto antes de cerrar.",
      });
      return;
    }

    const diffLabel =
      liveDifference === 0
        ? "Cuadre exacto ($0)"
        : liveDifference > 0
        ? `Sobrante de +${formatCOP(liveDifference)}`
        : `Faltante de -${formatCOP(Math.abs(liveDifference))}`;

    const confirm = await showConfirmDeleteAlert({
      title: `¿Cerrar ${activeShift.registerCode} (Turno #${activeShift.id})?`,
      text: `Esperado: ${formatCOP(activeShift.expectedCash)} | Contado: ${formatCOP(
        countedNumber
      )} | Resultado: ${diffLabel}.`,
      confirmButtonText: "Sí, registrar cierre",
      cancelButtonText: "No, revisar",
    });

    if (!confirm.isConfirmed) return;

    try {
      setSubmitting(true);
      await closeCashShift(activeShift.id, {
        closedBy: selectedCashier || activeShift.openedBy,
        countedCash: countedNumber,
        notes: closingNotes.trim(),
      });
      setCountedCash("");
      setClosingNotes("");
      setActiveRegisterCode(null);
      setReloadTick((n) => n + 1);
      await showSuccessAlert({
        title: "Cierre de caja registrado",
        text: `${activeShift.registerCode} cerrada correctamente (${diffLabel}).`,
        timer: 2200,
      });
    } catch (err) {
      showUserErrorAlert({
        title: "No se pudo cerrar la caja",
        text: err.message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-12 space-y-6">
      {/* Cabecera Dinámica (Lobby de Cajas vs. Dentro de una Caja específica) */}
      <div className="bg-[var(--color-background-inverse)] border border-[var(--color-brand)]/40 rounded-3xl p-5 sm:p-6 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {selectedRegister ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setActiveRegisterCode(null);
                setManualOrderToPay(null);
              }}
              className="!w-auto"
            >
              <ArrowLeft className="w-4 h-4" />
              Cambiar de caja
            </Button>
          ) : (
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
          )}

          <div>
            <h1 className="text-xl sm:text-2xl font-bold font-[var(--font-heading)] text-[var(--color-text-inverse)] flex items-center gap-2">
              <Wallet className="w-6 h-6 text-[var(--color-brand)]" />
              {selectedRegister
                ? `${selectedRegister.code} — ${selectedRegister.name}`
                : "Administrador de Cajas Registradoras"}
            </h1>
            <p className="text-small text-[var(--color-text-muted)]">
              {selectedRegister
                ? `${selectedRegister.location} • Gestión de cobros, movimientos y arqueo de esta caja`
                : "Selecciona una caja registradora del restaurante para abrir turno, cobrar o hacer arqueo"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!selectedRegister && isAdmin && (
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => {
                const nextNum = String(registers.length + 1).padStart(2, "0");
                setNewRegCode(`CAJA-${nextNum}`);
                setNewRegName(`Caja ${registers.length + 1}`);
                setNewRegLocation("Piso 1 - Salón Principal");
                setIsCreateRegisterOpen(true);
              }}
              className="!w-auto"
            >
              <Plus className="w-4 h-4" />
              Nueva Caja Registradora
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setReloadTick((n) => n + 1)}
            className="!w-auto"
          >
            <RefreshCw className="w-4 h-4" />
            Actualizar
          </Button>
        </div>
      </div>

      {/* Banner guiado cuando vienes desde OrderList con ?payOrderId=XX */}
      {payOrderIdParam && !selectedRegister && !loading && (
        <div className="p-4 rounded-2xl bg-[var(--color-brand)]/15 border border-[var(--color-brand)] text-[var(--color-text-inverse)] flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <Receipt className="w-6 h-6 text-[var(--color-brand)] shrink-0" />
            <p className="text-small">
              Tienes la <strong className="text-[var(--color-brand)]">Orden #{payOrderIdParam}</strong> lista para cobrar.{" "}
              <strong>Elige abajo en cuál Caja Registradora</strong> vas a procesar el pago.
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setSearchParams({}, { replace: true })}
            className="!w-auto"
          >
            Cancelar cobro
          </Button>
        </div>
      )}

      {loading ? (
        <div className="bg-[var(--color-background-inverse)] border border-[var(--color-border)] rounded-3xl p-12 text-center text-[var(--color-text-muted)]">
          Cargando cajas registradoras del restaurante...
        </div>
      ) : !selectedRegister ? (
        /* ==================== NIVEL 1: LOBBY / SELECTOR DE CAJAS EN BOTONES ==================== */
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {registers.map((reg) => {
              const isOpen = reg.isOpen && reg.activeShift;
              const hasAccess = canAccessRegister(reg);
              const isLockedForMe = isOpen && !hasAccess;
              return (
                <article
                  key={reg.id}
                  className={`rounded-3xl p-5 border transition shadow-xl flex flex-col justify-between gap-4 bg-[var(--color-background-inverse)] ${
                    isLockedForMe
                      ? "border-[var(--color-border)] opacity-80"
                      : isOpen
                      ? "border-[var(--color-brand)]/70"
                      : "border-[var(--color-border)] hover:border-[var(--color-brand)]/40"
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <span
                          className={`w-12 h-12 rounded-2xl flex items-center justify-center border shrink-0 ${
                            isOpen
                              ? "bg-[var(--color-brand)] text-[var(--color-text-primary)] border-[var(--color-brand)]"
                              : "bg-[var(--color-surface-dark)] text-[var(--color-brand)] border-[var(--color-border)]"
                          }`}
                        >
                          <Monitor className="w-6 h-6" />
                        </span>
                        <div>
                          <p className="text-caption font-extrabold tracking-wider text-[var(--color-brand)]">
                            {reg.code}
                          </p>
                          <h2 className="text-lg font-bold font-[var(--font-heading)] text-[var(--color-text-inverse)] leading-tight">
                            {reg.name}
                          </h2>
                        </div>
                      </div>

                      <span
                        className={`px-2.5 py-1 rounded-full text-caption font-bold border shrink-0 ${
                          isOpen
                            ? "bg-[var(--color-success)]/15 text-[var(--color-success)] border-[var(--color-success)]/40"
                            : "bg-white/5 text-[var(--color-text-muted)] border-[var(--color-border)]"
                        }`}
                      >
                        {isOpen ? "Abierta" : "Cerrada"}
                      </span>
                    </div>

                    <p className="text-caption text-[var(--color-text-muted)] flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[var(--color-brand)] shrink-0" />
                      <span>{reg.location}</span>
                    </p>

                    {isOpen ? (
                      <div className="p-3 rounded-2xl bg-[var(--color-surface-dark)] border border-[var(--color-border)]/60 space-y-1.5 text-small">
                        <div className="flex items-center justify-between">
                          <span className="text-[var(--color-text-muted)] inline-flex items-center gap-1">
                            <UserCheck className="w-3.5 h-3.5 text-[var(--color-brand)]" />
                            Cajero:
                          </span>
                          <strong className="text-[var(--color-text-inverse)] truncate max-w-[160px]">
                            {reg.activeShift.openedBy}
                          </strong>
                        </div>
                        {isLockedForMe || reg.activeShift.isRestricted ? (
                          <div className="pt-1.5 mt-1 border-t border-[var(--color-border)]/40 text-caption text-[var(--color-text-muted)] flex items-center gap-1.5">
                            <Lock className="w-3.5 h-3.5 shrink-0" />
                            <span>Montos reservados (solo titular / Admin)</span>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center justify-between">
                              <span className="text-[var(--color-text-muted)]">
                                Ventas turno:
                              </span>
                              <strong className="text-[var(--color-brand)]">
                                {formatCOP(reg.activeShift.totalSales)}
                              </strong>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-[var(--color-text-muted)]">
                                Efectivo cajón:
                              </span>
                              <strong className="text-[var(--color-success)]">
                                {formatCOP(reg.activeShift.expectedCash)}
                              </strong>
                            </div>
                          </>
                        )}
                      </div>
                    ) : (
                      <div className="p-3 rounded-2xl bg-[var(--color-surface-dark)]/50 border border-dashed border-[var(--color-border)] text-caption text-[var(--color-text-muted)] text-center">
                        Turno cerrado — lista para asignar cajero y base inicial
                      </div>
                    )}
                  </div>

                  {isLockedForMe ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled
                      className="w-full !opacity-60 !cursor-not-allowed"
                    >
                      <Lock className="w-4 h-4" />
                      <span className="truncate">
                        Bloqueada • En uso por {reg.activeShift.openedBy}
                      </span>
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant={isOpen ? "primary" : "outline"}
                      size="sm"
                      onClick={() => setActiveRegisterCode(reg.code)}
                      className="w-full"
                    >
                      {isOpen ? (
                        <>
                          <span>
                            {payOrderIdParam
                              ? `Cobrar Orden #${payOrderIdParam} aquí`
                              : `Entrar a ${reg.code}`}
                          </span>
                          <ChevronRight className="w-4 h-4" />
                        </>
                      ) : (
                        <>
                          <Unlock className="w-4 h-4" />
                          <span>
                            {payOrderIdParam
                              ? `Abrir ${reg.code} y cobrar`
                              : `Abrir turno en ${reg.code}`}
                          </span>
                        </>
                      )}
                    </Button>
                  )}
                </article>
              );
            })}
          </div>

          {/* Historial global de Turnos y Cierres por Caja con filtro de fecha */}
          <div className="bg-[var(--color-background-inverse)] border border-[var(--color-border)] rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-subtitle font-bold font-[var(--font-heading)] text-[var(--color-text-inverse)] flex items-center gap-2">
                <History className="w-5 h-5 text-[var(--color-brand)]" />
                {isAdmin
                  ? "Historial de Turnos y Cierres por Caja"
                  : "Mis Turnos y Cierres de Caja"}
              </h2>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-caption text-[var(--color-text-muted)] inline-flex items-center gap-1">
                  <CalendarDays className="w-4 h-4 text-[var(--color-brand)]" />
                  Fecha:
                </span>
                <input
                  type="date"
                  value={historyDateFilter}
                  onChange={(e) => setHistoryDateFilter(e.target.value)}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[var(--color-surface-dark)] border border-[var(--color-border)] text-small text-[var(--color-text-inverse)] cursor-pointer focus:outline-none focus:border-[var(--color-brand)]"
                />
                {historyDateFilter && (
                  <button
                    type="button"
                    onClick={() => setHistoryDateFilter("")}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[var(--color-surface-dark)] border border-[var(--color-border)] text-caption font-semibold text-[var(--color-text-muted)] hover:text-[var(--color-brand)] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Ver todos
                  </button>
                )}
              </div>
            </div>

            {history.length === 0 ? (
              <p className="text-small text-[var(--color-text-muted)] py-4 text-center">
                No hay turnos de caja registrados para este filtro.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-small border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--color-border)] text-caption uppercase text-[var(--color-brand)]">
                      <th className="py-2.5 pr-3">Caja / Turno</th>
                      <th className="py-2.5 pr-3">Estado</th>
                      <th className="py-2.5 pr-3">Cajero</th>
                      <th className="py-2.5 pr-3">Base</th>
                      <th className="py-2.5 pr-3">Ventas</th>
                      <th className="py-2.5 pr-3">Esperado</th>
                      <th className="py-2.5 pr-3">Contado</th>
                      <th className="py-2.5">Diferencia</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]/40">
                    {history.map((s) => (
                      <tr key={s.id} className="text-[var(--color-text-inverse)]">
                        <td className="py-3 pr-3 font-bold">
                          {s.registerCode}{" "}
                          <span className="text-[var(--color-text-muted)] font-normal">
                            #{s.id}
                          </span>
                        </td>
                        <td className="py-3 pr-3">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-caption font-bold border ${
                              s.status === "OPEN"
                                ? "bg-[var(--color-brand)]/15 text-[var(--color-brand)] border-[var(--color-brand)]/40"
                                : "bg-[var(--color-success)]/15 text-[var(--color-success)] border-[var(--color-success)]/40"
                            }`}
                          >
                            {s.status === "OPEN" ? "Abierta" : "Cerrada"}
                          </span>
                        </td>
                        <td className="py-3 pr-3 text-[var(--color-text-muted)]">
                          {s.closedBy || s.openedBy}
                        </td>
                        <td className="py-3 pr-3">{formatCOP(s.openingBalance)}</td>
                        <td className="py-3 pr-3 font-semibold text-[var(--color-brand)]">
                          {formatCOP(s.totalSales)}
                        </td>
                        <td className="py-3 pr-3">{formatCOP(s.expectedCash)}</td>
                        <td className="py-3 pr-3">
                          {s.countedCash !== null ? formatCOP(s.countedCash) : "-"}
                        </td>
                        <td
                          className={`py-3 font-bold ${
                            s.difference === null
                              ? "text-[var(--color-text-muted)]"
                              : s.difference === 0
                              ? "text-[var(--color-success)]"
                              : s.difference > 0
                              ? "text-[var(--color-brand)]"
                              : "text-[var(--color-error)]"
                          }`}
                        >
                          {s.difference === null
                            ? "-"
                            : `${s.difference > 0 ? "+" : ""}${formatCOP(
                                s.difference
                              )}`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : !activeShift ? (
        /* ==================== NIVEL 2A: CAJA SELECCIONADA CERRADA -> ABRIR TURNO ==================== */
        <form
          onSubmit={handleOpenShift}
          className="bg-[var(--color-background-inverse)] border border-[var(--color-brand)]/50 rounded-3xl p-6 sm:p-8 shadow-2xl max-w-2xl mx-auto space-y-5"
        >
          <div className="flex items-center gap-3 pb-4 border-b border-[var(--color-border)]/50">
            <span className="w-12 h-12 rounded-2xl bg-[var(--color-brand)]/15 border border-[var(--color-brand)]/40 text-[var(--color-brand)] flex items-center justify-center">
              <Unlock className="w-6 h-6" />
            </span>
            <div>
              <h2 className="text-lg font-bold font-[var(--font-heading)] text-[var(--color-text-inverse)]">
                Abrir Turno en {selectedRegister.code} ({selectedRegister.name})
              </h2>
              <p className="text-small text-[var(--color-text-muted)]">
                {selectedRegister.location} • Indica el cajero responsable y la base inicial
              </p>
            </div>
          </div>

          {isAdmin ? (
            <Select
              label="Cajero responsable de este turno"
              name="selectedCashier"
              value={selectedCashier}
              hidePlaceholder={true}
              onChange={(e) => setSelectedCashier(e.target.value)}
              options={cashierOptions}
            />
          ) : (
            <div className="p-3.5 rounded-2xl bg-[var(--color-surface-dark)] border border-[var(--color-border)] flex items-center justify-between gap-2">
              <span className="text-small text-[var(--color-text-muted)] inline-flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-[var(--color-brand)]" />
                Cajero responsable asignado:
              </span>
              <strong className="text-small text-[var(--color-text-inverse)]">
                {loggedUserName || selectedCashier}
              </strong>
            </div>
          )}

          <Input
            label="Base inicial en efectivo (COP)"
            currency={true}
            name="openingBalance"
            value={openingBalance}
            onChange={(e) => setOpeningBalance(e.target.value)}
            placeholder="Ej: 200.000"
          />

          <Input
            label="Observaciones de apertura (opcional)"
            type="text"
            name="openingNotes"
            value={openingNotes}
            onChange={(e) => setOpeningNotes(e.target.value)}
            placeholder="Ej: Turno almuerzo, sencillo completo..."
          />

          <Button
            type="submit"
            variant="primary"
            disabled={submitting}
            className="w-full"
          >
            <Unlock className="w-4 h-4" />
            {submitting
              ? "Abriendo turno..."
              : `Abrir Turno en ${selectedRegister.code}`}
          </Button>
        </form>
      ) : (
        /* ==================== NIVEL 2B: DENTRO DE LA CAJA ABIERTA ==================== */
        <div className="space-y-6">
          {/* KPIs principales de ESTA caja */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-5 rounded-2xl bg-[var(--color-background-inverse)] border border-[var(--color-border)]">
              <p className="text-caption uppercase text-[var(--color-text-muted)]">
                {activeShift.registerCode} • Turno #{activeShift.id}
              </p>
              <p className="text-2xl font-extrabold font-[var(--font-heading)] text-[var(--color-text-inverse)] mt-1">
                {formatCOP(activeShift.openingBalance)}
              </p>
              <p className="text-caption text-[var(--color-text-muted)] mt-1">
                Cajero:{" "}
                <strong className="text-[var(--color-brand)]">
                  {activeShift.openedBy}
                </strong>
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-[var(--color-background-inverse)] border border-[var(--color-brand)]/50">
              <p className="text-caption uppercase text-[var(--color-brand)]">
                Ventas totales en esta caja
              </p>
              <p className="text-2xl font-extrabold font-[var(--font-heading)] text-[var(--color-brand)] mt-1">
                {formatCOP(activeShift.totalSales)}
              </p>
              <p className="text-caption text-[var(--color-text-muted)] mt-1">
                {activeShift.ordersCount} orden(es) cobradas
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-[var(--color-background-inverse)] border border-[var(--color-success)]/40">
              <p className="text-caption uppercase text-[var(--color-success)]">
                Efectivo esperado en cajón
              </p>
              <p className="text-2xl font-extrabold font-[var(--font-heading)] text-[var(--color-success)] mt-1">
                {formatCOP(activeShift.expectedCash)}
              </p>
              <p className="text-caption text-[var(--color-text-muted)] mt-1">
                Base ({formatCOP(activeShift.openingBalance)}) + Efectivo (
                {formatCOP(activeShift.totalCash)})
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-[var(--color-background-inverse)] border border-[var(--color-border)] space-y-1.5">
              <p className="text-caption uppercase text-[var(--color-text-muted)]">
                Desglose por método
              </p>
              <div className="text-small flex justify-between">
                <span className="inline-flex items-center gap-1 text-[var(--color-text-muted)]">
                  <Banknote className="w-3.5 h-3.5 text-[var(--color-brand)]" />{" "}
                  Efectivo
                </span>
                <strong className="text-[var(--color-text-inverse)]">
                  {formatCOP(activeShift.totalCash)}
                </strong>
              </div>
              <div className="text-small flex justify-between">
                <span className="inline-flex items-center gap-1 text-[var(--color-text-muted)]">
                  <CreditCard className="w-3.5 h-3.5 text-[var(--color-brand)]" />{" "}
                  Datáfono
                </span>
                <strong className="text-[var(--color-text-inverse)]">
                  {formatCOP(activeShift.totalCard)}
                </strong>
              </div>
              <div className="text-small flex justify-between">
                <span className="inline-flex items-center gap-1 text-[var(--color-text-muted)]">
                  <Smartphone className="w-3.5 h-3.5 text-[var(--color-brand)]" />{" "}
                  Nequi/Transf.
                </span>
                <strong className="text-[var(--color-text-inverse)]">
                  {formatCOP(activeShift.totalTransfer)}
                </strong>
              </div>
            </div>
          </div>

          {/* Cuentas Pendientes por Cobrar Hoy */}
          <div className="bg-[var(--color-background-inverse)] border border-[var(--color-brand)]/40 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-subtitle font-bold font-[var(--font-heading)] text-[var(--color-text-inverse)] flex items-center gap-2">
                <Receipt className="w-5 h-5 text-[var(--color-brand)]" />
                Cuentas Abiertas por Cobrar Hoy ({pendingOrders.length})
              </h2>
              <span className="text-caption text-[var(--color-text-muted)]">
                Cobros registrados en {activeShift.registerCode}
              </span>
            </div>

            {pendingOrders.length === 0 ? (
              <p className="text-small text-[var(--color-text-muted)] py-3 text-center">
                No hay cuentas pendientes por cobrar en este momento.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {pendingOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-4 rounded-2xl bg-[var(--color-surface-dark)] border border-[var(--color-border)] flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-medium text-[var(--color-text-inverse)]">
                          Orden #{ord.id} • Mesa {ord.tableLabel || ord.mesa}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-caption font-semibold bg-[var(--color-brand)]/15 text-[var(--color-brand)]">
                          {ord.estado}
                        </span>
                      </div>
                      <p className="text-caption text-[var(--color-text-muted)] truncate">
                        {ord.detalles}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--color-border)]/40">
                      <span className="text-base font-extrabold text-[var(--color-brand)]">
                        {formatCOP(ord.estimatedTotal)}
                      </span>
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={() => setManualOrderToPay(ord)}
                        className="!w-auto"
                      >
                        <Banknote className="w-4 h-4" />
                        Cobrar
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Movimientos Detallados de ESTA caja (Recibido, Devuelta y Neto) */}
          <div className="bg-[var(--color-background-inverse)] border border-[var(--color-border)] rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
            <h2 className="text-subtitle font-bold font-[var(--font-heading)] text-[var(--color-text-inverse)] flex items-center gap-2">
              <Banknote className="w-5 h-5 text-[var(--color-brand)]" />
              Movimientos de Dinero — {activeShift.registerCode} (Turno #
              {activeShift.id})
            </h2>

            {!activeShift.movements || activeShift.movements.length === 0 ? (
              <p className="text-small text-[var(--color-text-muted)] py-3 text-center">
                Aún no se han registrado cobros en este turno.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-small border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--color-border)] text-caption uppercase text-[var(--color-brand)]">
                      <th className="py-2.5 pr-3">Orden</th>
                      <th className="py-2.5 pr-3">Mesa</th>
                      <th className="py-2.5 pr-3">Método</th>
                      <th className="py-2.5 pr-3">Total Venta</th>
                      <th className="py-2.5 pr-3">Entregó Cliente</th>
                      <th className="py-2.5 pr-3">Devuelta</th>
                      <th className="py-2.5">Neto en Cajón</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]/40">
                    {activeShift.movements.map((mv) => (
                      <tr key={mv.orderId} className="text-[var(--color-text-inverse)]">
                        <td className="py-3 pr-3 font-bold">#{mv.orderId}</td>
                        <td className="py-3 pr-3">
                          Mesa {mv.tableLabel || mv.mesa}
                        </td>
                        <td className="py-3 pr-3">{mv.paymentMethod}</td>
                        <td className="py-3 pr-3 font-semibold text-[var(--color-brand)]">
                          {formatCOP(mv.total)}
                        </td>
                        <td className="py-3 pr-3 text-[var(--color-success)]">
                          <span className="inline-flex items-center gap-1">
                            <ArrowDownLeft className="w-3.5 h-3.5" />+
                            {formatCOP(mv.receivedAmount)}
                          </span>
                        </td>
                        <td className="py-3 pr-3 text-[var(--color-error)]">
                          {mv.changeAmount > 0 ? (
                            <span className="inline-flex items-center gap-1 font-semibold">
                              <ArrowUpRight className="w-3.5 h-3.5" />-
                              {formatCOP(mv.changeAmount)}
                            </span>
                          ) : (
                            <span className="text-[var(--color-text-muted)]">
                              $0
                            </span>
                          )}
                        </td>
                        <td className="py-3 font-bold text-[var(--color-success)]">
                          {mv.netCashImpact > 0
                            ? `+${formatCOP(mv.netCashImpact)}`
                            : "Digital ($0 cajón)"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Formulario de Arqueo y Cierre de ESTA caja */}
          <form
            onSubmit={handleCloseShift}
            className="bg-[var(--color-background-inverse)] border border-[var(--color-brand)]/50 rounded-3xl p-6 shadow-2xl grid grid-cols-1 lg:grid-cols-12 gap-5 items-end"
          >
            <div className="lg:col-span-4">
              <Input
                label="Efectivo físico contado en cajón (COP)"
                currency={true}
                name="countedCash"
                value={countedCash}
                onChange={(e) => setCountedCash(e.target.value)}
                placeholder={`Esperado: ${Number(
                  activeShift.expectedCash || 0
                ).toLocaleString("es-CO")}`}
              />
            </div>

            <div className="lg:col-span-4">
              <Input
                label="Notas del cierre (opcional)"
                type="text"
                name="closingNotes"
                value={closingNotes}
                onChange={(e) => setClosingNotes(e.target.value)}
                placeholder="Ej: Entrega de turno sin novedades"
              />
            </div>

            <div className="lg:col-span-4 space-y-2.5">
              {liveDifference !== null && (
                <div
                  className={`px-3.5 py-2 rounded-xl border text-small font-bold flex items-center justify-between ${
                    liveDifference === 0
                      ? "bg-[var(--color-success)]/15 border-[var(--color-success)]/40 text-[var(--color-success)]"
                      : liveDifference > 0
                      ? "bg-[var(--color-brand)]/15 border-[var(--color-brand)]/40 text-[var(--color-brand)]"
                      : "bg-[var(--color-error)]/15 border-[var(--color-error)]/40 text-[var(--color-error)]"
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    {liveDifference === 0 ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      <AlertTriangle className="w-4 h-4" />
                    )}
                    {liveDifference === 0
                      ? "Cuadre exacto"
                      : liveDifference > 0
                      ? "Sobrante"
                      : "Faltante"}
                  </span>
                  <span>
                    {liveDifference > 0 ? "+" : ""}
                    {formatCOP(liveDifference)}
                  </span>
                </div>
              )}

              <Button
                type="submit"
                variant="primary"
                disabled={submitting}
                className="w-full"
              >
                <Lock className="w-4 h-4" />
                {submitting
                  ? "Cerrando turno..."
                  : `Cerrar ${activeShift.registerCode} y Guardar Arqueo`}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Modal para Crear Nueva Caja Registradora Física (SOLO Admin) */}
      <Modal
        isOpen={isCreateRegisterOpen}
        onClose={() => setIsCreateRegisterOpen(false)}
        title="Registrar Nueva Caja Física"
      >
        <form onSubmit={handleCreateRegisterSubmit} className="space-y-4">
          <Input
            label="Código único de la caja"
            type="text"
            name="newRegCode"
            value={newRegCode}
            onChange={(e) => setNewRegCode(e.target.value.toUpperCase())}
            placeholder="Ej: CAJA-03 o CAJA-TERRAZA"
          />
          <Input
            label="Nombre descriptivo"
            type="text"
            name="newRegName"
            value={newRegName}
            onChange={(e) => setNewRegName(e.target.value)}
            placeholder="Ej: Caja Terraza Piso 2"
          />
          <Input
            label="Ubicación en el restaurante"
            type="text"
            name="newRegLocation"
            value={newRegLocation}
            onChange={(e) => setNewRegLocation(e.target.value)}
            placeholder="Ej: Piso 2 - Barra Exterior"
          />

          <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 pt-2 border-t border-[var(--color-border)]/40">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setIsCreateRegisterOpen(false)}
              className="w-full sm:w-auto"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={submitting}
              className="w-full sm:w-auto"
            >
              <Plus className="w-4 h-4" />
              {submitting ? "Creando..." : "Guardar Caja"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal de Cobro POS + Tirilla Térmica PDF integrado dentro de la Caja */}
      <OrderPaymentModal
        isOpen={Boolean(orderToPay)}
        order={orderToPay}
        onClose={() => {
          setManualOrderToPay(null);
          setFetchedParamOrder(null);
          if (payOrderIdParam) setSearchParams({}, { replace: true });
        }}
        onConfirmPayment={handleConfirmOrderPayment}
        onReceiptDone={handleFinishReceipt}
        receiptCloseLabel="Listo / Volver a Caja"
      />
    </section>
  );
}
