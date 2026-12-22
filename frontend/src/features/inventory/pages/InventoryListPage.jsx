import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { FileSpreadsheet, Plus } from "lucide-react";
import { DataTable, Button } from "@/shared";
import { getInventoryColumns } from "../table/inventoryColumns";
import { getInventory } from "../services/inventoryServices";
import ReportConfigModal from "../reports/components/ReportConfigModal";
import { hasPermission } from "@/features/permissions/services/permissionServices";
import RestrictedListNotice from "@/features/permissions/components/RestrictedListNotice";

export default function InventoryListPage() {
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [inventoryData, setInventoryData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [canList, setCanList] = useState(false);
  const [canCreate, setCanCreate] = useState(false);
  const [canReport, setCanReport] = useState(false);
  const [canView, setCanView] = useState(false);
  const [canEdit, setCanEdit] = useState(false);

  useEffect(() => {
    const fetchInventory = async () => {
      try {
        const [listPerm, createPerm, reportPerm, viewPerm, editPerm] =
          await Promise.all([
            hasPermission("list_inventory"),
            hasPermission("create_inventory"),
            hasPermission("report_inventory"),
            hasPermission("view_inventory"),
            hasPermission("update_inventory"),
          ]);
        setCanList(listPerm);
        setCanCreate(createPerm);
        setCanReport(reportPerm);
        setCanView(viewPerm);
        setCanEdit(editPerm);

        if (listPerm) {
          const data = await getInventory();
          setInventoryData(Array.isArray(data) ? data : []);
        }
      } catch (error) {
        console.error("Error al obtener el inventario:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchInventory();
  }, []);

  useEffect(() => {
    const handleStatusUpdated = (event) => {
      const { id, status, isActive } = event.detail;
      setInventoryData((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, status, isActive } : item
        )
      );
    };

    window.addEventListener(
      "jamf:inventory-status-updated",
      handleStatusUpdated
    );
    return () => {
      window.removeEventListener(
        "jamf:inventory-status-updated",
        handleStatusUpdated
      );
    };
  }, []);

  const columns = useMemo(
    () => getInventoryColumns({ canView, canEdit }),
    [canView, canEdit]
  );

  return (
    <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-main font-[var(--font-heading)] text-[var(--color-text-inverse)]">
            Listado de Inventario
          </h1>
          <p className="text-medium text-[var(--color-text-muted)]">
            Control de insumos, existencias y estados de stock
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-start sm:justify-end gap-4">
          {canReport && (
            <Button
              variant="secondary"
              onClick={() => setIsReportModalOpen(true)}
            >
              <FileSpreadsheet className="w-4 h-4" />
              Reportar inventario
            </Button>
          )}

          {canCreate && (
            <Link to="/dashboard/createInventory">
              <Button variant="primary">
                <Plus className="w-4 h-4" />
                Crear inventario
              </Button>
            </Link>
          )}
        </div>
      </div>

      <div className="bg-[var(--color-background-inverse)] rounded-3xl border border-[var(--color-brand)]/50 shadow-2xl p-4 sm:p-6 md:p-8 overflow-hidden">
        {loading ? (
          <p className="text-[var(--color-text-inverse)] text-center py-8 text-body">
            Cargando inventario de la base de datos...
          </p>
        ) : !canList ? (
          <RestrictedListNotice resourceLabel="insumos del inventario" />
        ) : (
          <DataTable data={inventoryData} columns={columns} />
        )}
      </div>

      <ReportConfigModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
      />
    </section>
  );
}
