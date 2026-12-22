import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  LayoutGrid,
  ArrowLeft,
  Layers,
  Users,
  ShieldAlert,
  RefreshCw,
  Trash2,
  CheckCircle2,
  Clock,
} from "lucide-react";
import { Button } from "@/shared";
import { getProfile } from "@/features/auth/services/authService";
import { getOrders } from "../services/orderServices";
import {
  getFloorsAndTables,
  deleteRestaurantTable,
} from "../services/tableServices";
import TableFloorMap from "../components/TableFloorMap";
import {
  showConfirmDeleteAlert,
  showSuccessAlert,
  showUserErrorAlert,
} from "@/shared/services/alertService";

const SHAPE_LABELS = {
  square: "Cuadrada",
  rect: "Rectangular",
  round: "Redonda",
};

function getTodayKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(now.getDate()).padStart(2, "0")}`;
}

export default function TablesManagementPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [floors, setFloors] = useState([]);
  const [tables, setTables] = useState([]);
  const [orders, setOrders] = useState([]);
  const [selectedTableNumber, setSelectedTableNumber] = useState(null);
  const [floorFilter, setFloorFilter] = useState("all");
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let mounted = true;

    Promise.all([
      getProfile().catch(() => null),
      getFloorsAndTables().catch(() => ({ floors: [], tables: [] })),
      getOrders().catch(() => []),
    ])
      .then(([profile, layoutData, ordersList]) => {
        if (!mounted) return;
        const role = String(profile?.userType || profile?.userRole || "")
          .trim()
          .toLowerCase();
        const groups = Array.isArray(profile?.groups)
          ? profile.groups.map((g) => String(g).trim().toLowerCase())
          : [];
        setIsAdmin(
          Boolean(profile?.isSuperuser) ||
            role === "administrador" ||
            groups.includes("administrador")
        );
        setFloors(Array.isArray(layoutData?.floors) ? layoutData.floors : []);
        setTables(Array.isArray(layoutData?.tables) ? layoutData.tables : []);
        setOrders(Array.isArray(ordersList) ? ordersList : []);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [reloadTick]);

  // Mesas con orden activa hoy
  const occupiedTablesMap = useMemo(() => {
    const todayKey = getTodayKey();
    const map = {};
    orders.forEach((ord) => {
      if (!ord?.isActive) return;
      const st = String(ord.estado || "").trim().toLowerCase();
      if (st === "pagada" || st === "cancelada" || st === "cancelado") return;
      if (ord.fecha) {
        const d = new Date(ord.fecha);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
          2,
          "0"
        )}-${String(d.getDate()).padStart(2, "0")}`;
        if (key !== todayKey) return;
      }
      const num = Number(ord.mesa ?? ord.tableNumber);
      if (num) map[num] = ord;
    });
    return map;
  }, [orders]);

  const totalSeats = useMemo(
    () => tables.reduce((acc, t) => acc + (Number(t.capacity) || 4), 0),
    [tables]
  );

  const occupiedCount = useMemo(
    () =>
      tables.filter((t) => Boolean(occupiedTablesMap[Number(t.tableNumber)]))
        .length,
    [tables, occupiedTablesMap]
  );

  const filteredTables = useMemo(() => {
    if (floorFilter === "all") return tables;
    return tables.filter((t) => Number(t.floorId) === Number(floorFilter));
  }, [tables, floorFilter]);

  const handleDeleteFromList = async (table) => {
    const occ = occupiedTablesMap[Number(table.tableNumber)];
    if (occ) {
      await showUserErrorAlert({
        title: "Mesa ocupada",
        text: `La mesa ${table.displayName || table.tableCode} tiene la orden activa #${occ.id}. Cóbrala antes de eliminarla.`,
      });
      return;
    }

    const confirm = await showConfirmDeleteAlert({
      title: `¿Eliminar Mesa ${table.displayName || table.tableCode}?`,
      text: "Se quitará del plano del restaurante.",
      confirmButtonText: "Sí, eliminar",
      cancelButtonText: "Cancelar",
    });
    if (!confirm.isConfirmed) return;

    try {
      await deleteRestaurantTable(table.id);
      setTables((prev) => prev.filter((t) => Number(t.id) !== Number(table.id)));
      await showSuccessAlert({
        title: "Mesa eliminada",
        text: `Se eliminó la mesa ${table.displayName || table.tableCode}.`,
        timer: 1500,
      });
    } catch (err) {
      showUserErrorAlert({
        title: "Error al eliminar mesa",
        text: err.message,
      });
    }
  };

  return (
    <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-12 space-y-6">
      {/* Cabecera */}
      <div className="bg-[var(--color-background-inverse)] border border-[var(--color-brand)]/40 rounded-3xl p-5 sm:p-6 shadow-xl flex flex-wrap items-center justify-between gap-4">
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
              <LayoutGrid className="w-6 h-6 text-[var(--color-brand)]" />
              Gestionar Mesas y Pisos
            </h1>
            <p className="text-small text-[var(--color-text-muted)]">
              Diseña pisos, carga planos 2D de fondo, configura sillas y ubica las mesas del local
            </p>
          </div>
        </div>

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

      {loading ? (
        <div className="bg-[var(--color-background-inverse)] border border-[var(--color-border)] rounded-3xl p-12 text-center text-[var(--color-text-muted)]">
          Cargando planos, pisos y mesas del restaurante...
        </div>
      ) : !isAdmin ? (
        <div className="bg-[var(--color-background-inverse)] border border-[var(--color-error)]/40 rounded-3xl p-8 text-center space-y-3 max-w-xl mx-auto">
          <ShieldAlert className="w-10 h-10 text-[var(--color-error)] mx-auto" />
          <h2 className="text-lg font-bold text-[var(--color-text-inverse)]">
            Módulo exclusivo para Administrador
          </h2>
          <p className="text-small text-[var(--color-text-muted)]">
            Solo el rol Administrador puede crear pisos, cargar planos de fondo y editar la distribución de mesas.
          </p>
        </div>
      ) : (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-4 sm:p-5 rounded-2xl bg-[var(--color-background-inverse)] border border-[var(--color-border)]">
              <p className="text-caption uppercase text-[var(--color-text-muted)] flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-[var(--color-brand)]" />
                Pisos / Zonas
              </p>
              <p className="text-2xl font-extrabold font-[var(--font-heading)] text-[var(--color-text-inverse)] mt-1">
                {floors.length}
              </p>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-[var(--color-background-inverse)] border border-[var(--color-brand)]/40">
              <p className="text-caption uppercase text-[var(--color-brand)] flex items-center gap-1.5">
                <LayoutGrid className="w-4 h-4" />
                Mesas Activas
              </p>
              <p className="text-2xl font-extrabold font-[var(--font-heading)] text-[var(--color-text-inverse)] mt-1">
                {tables.length}
              </p>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-[var(--color-background-inverse)] border border-[var(--color-border)]">
              <p className="text-caption uppercase text-[var(--color-text-muted)] flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[var(--color-brand)]" />
                Capacidad Total
              </p>
              <p className="text-2xl font-extrabold font-[var(--font-heading)] text-[var(--color-text-inverse)] mt-1">
                {totalSeats}{" "}
                <span className="text-small font-normal text-[var(--color-text-muted)]">
                  sillas
                </span>
              </p>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-[var(--color-background-inverse)] border border-[var(--color-border)]">
              <p className="text-caption uppercase text-[var(--color-text-muted)] flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[var(--color-success)]" />
                Ocupación Hoy
              </p>
              <p className="text-2xl font-extrabold font-[var(--font-heading)] text-[var(--color-success)] mt-1">
                {occupiedCount} / {tables.length}
              </p>
            </div>
          </div>

          {/* Diseñador Interactivo del Plano 2D */}
          <div className="bg-[var(--color-background-inverse)] border border-[var(--color-brand)]/50 rounded-3xl p-4 sm:p-6 shadow-xl space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-subtitle font-bold font-[var(--font-heading)] text-[var(--color-brand)]">
                  Editor Visual de Pisos y Mesas
                </h2>
                <p className="text-caption text-[var(--color-text-muted)]">
                  Usa el botón del lápiz a la derecha para arrastrar mesas, cambiar la forma del salón o cargar un plano 2D de fondo.
                </p>
              </div>
            </div>

            <TableFloorMap
              floors={floors}
              tables={tables}
              selectedTableNumber={selectedTableNumber}
              occupiedTables={occupiedTablesMap}
              canEditLayout={true}
              initialCompact={false}
              onSelectTable={(tbl) =>
                setSelectedTableNumber(Number(tbl.tableNumber))
              }
              onFloorsAndTablesChange={(nextFloors, nextTables) => {
                setFloors(nextFloors);
                setTables(nextTables);
              }}
            />
          </div>

          {/* Listado Tabular de Mesas */}
          <div className="bg-[var(--color-background-inverse)] border border-[var(--color-border)] rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-subtitle font-bold font-[var(--font-heading)] text-[var(--color-text-inverse)]">
                Catálogo de Mesas ({filteredTables.length})
              </h2>

              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setFloorFilter("all")}
                  className={`min-h-[38px] px-3 py-1 rounded-xl text-caption font-bold border transition cursor-pointer ${
                    floorFilter === "all"
                      ? "bg-[var(--color-brand)] text-[var(--color-text-primary)] border-[var(--color-brand)]"
                      : "bg-[var(--color-surface-dark)] text-[var(--color-text-muted)] border-[var(--color-border)] hover:text-[var(--color-text-inverse)]"
                  }`}
                >
                  Todos los pisos
                </button>
                {floors.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFloorFilter(String(f.id))}
                    className={`min-h-[38px] px-3 py-1 rounded-xl text-caption font-bold border transition cursor-pointer ${
                      String(floorFilter) === String(f.id)
                        ? "bg-[var(--color-brand)] text-[var(--color-text-primary)] border-[var(--color-brand)]"
                        : "bg-[var(--color-surface-dark)] text-[var(--color-text-muted)] border-[var(--color-border)] hover:text-[var(--color-text-inverse)]"
                    }`}
                  >
                    {f.floorName}
                  </button>
                ))}
              </div>
            </div>

            {filteredTables.length === 0 ? (
              <p className="text-small text-[var(--color-text-muted)] text-center py-6">
                No hay mesas registradas en este piso.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-small border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--color-border)] text-caption uppercase text-[var(--color-brand)]">
                      <th className="py-2.5 pr-3">Mesa</th>
                      <th className="py-2.5 pr-3">Piso / Zona</th>
                      <th className="py-2.5 pr-3">Forma</th>
                      <th className="py-2.5 pr-3">Capacidad</th>
                      <th className="py-2.5 pr-3">Estado Hoy</th>
                      <th className="py-2.5 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]/40">
                    {filteredTables.map((tbl) => {
                      const occ = occupiedTablesMap[Number(tbl.tableNumber)];
                      return (
                        <tr
                          key={tbl.id}
                          className="text-[var(--color-text-inverse)]"
                        >
                          <td className="py-3 pr-3 font-bold">
                            {tbl.displayName || tbl.tableCode}
                          </td>
                          <td className="py-3 pr-3 text-[var(--color-text-muted)]">
                            {tbl.floorName || `Piso ${tbl.floorNumber || 1}`}
                          </td>
                          <td className="py-3 pr-3">
                            {SHAPE_LABELS[tbl.shape] || "Cuadrada"}
                          </td>
                          <td className="py-3 pr-3 font-semibold">
                            {Number(tbl.capacity) || 4} sillas
                          </td>
                          <td className="py-3 pr-3">
                            {occ ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-caption font-bold bg-[var(--color-brand-soft)]/15 text-[var(--color-brand-soft)] border border-[var(--color-brand-soft)]/40">
                                Ocupada (Orden #{occ.id})
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-caption font-bold bg-[var(--color-success)]/15 text-[var(--color-success)] border border-[var(--color-success)]/40">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Disponible
                              </span>
                            )}
                          </td>
                          <td className="py-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeleteFromList(tbl)}
                              className="min-h-[40px] px-3 py-1 rounded-xl text-caption font-semibold text-[var(--color-error)] bg-[var(--color-error)]/10 hover:bg-[var(--color-error)]/20 inline-flex items-center gap-1 transition cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Eliminar
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
