import { useState, useRef } from "react";
import {
  Pencil,
  Plus,
  Save,
  X,
  Users,
  Trash2,
  Move,
  Layers,
  Check,
  Maximize2,
  RectangleHorizontal,
  Square,
  RectangleVertical,
  ImagePlus,
  LayoutGrid,
  Map as MapIcon,
} from "lucide-react";
import { IconButton, resolveMediaUrl, resolveUploadedImageUrl } from "@/shared";
import {
  showConfirmDeleteAlert,
  showSuccessAlert,
  showUserErrorAlert,
} from "@/shared/services/alertService";
import {
  createRestaurantFloor,
  updateRestaurantFloor,
  deleteRestaurantFloor,
  createRestaurantTable,
  saveTablesLayout,
  deleteRestaurantTable,
} from "../services/tableServices";

// Formas arquitectónicas del piso (guardadas por cada piso individualmente)
const FLOOR_NAME_REGEX =
  /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9][A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9\s\-./]{1,49}$/;
const TABLE_CODE_REGEX =
  /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9][A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9\s-]{0,19}$/;

const FLOOR_LAYOUT_MODES = [
  {
    id: "horizontal",
    label: "Salón Horizontal",
    shortLabel: "Horizontal",
    icon: RectangleHorizontal,
    containerClass: "w-full h-[240px] sm:h-[340px] lg:h-[250px]",
  },
  {
    id: "square",
    label: "Salón Cuadrado",
    shortLabel: "Cuadrado",
    icon: Square,
    containerClass: "w-full max-w-[680px] mx-auto h-[260px] sm:h-[360px] lg:h-[290px]",
  },
  {
    id: "corridor",
    label: "Pasillo / Vertical",
    shortLabel: "Pasillo Vertical",
    icon: RectangleVertical,
    containerClass: "w-full max-w-[460px] mx-auto h-[300px] sm:h-[400px] lg:h-[340px]",
  },
];

/**
 * Subcomponente visual reutilizable de una Mesa con sus sillas alrededor (Material Design 3 >= 48x48px).
 */
function TableVisualNode({
  table,
  isSelected,
  isOccupied,
  occupiedInfo,
  isEditMode,
  isDragging,
  onSelect,
  onPointerDown,
  onDelete,
}) {
  const capacity = Math.max(2, Math.min(8, Number(table.capacity) || 4));
  const shape = table.shape || (capacity >= 6 ? "rect" : "square");

  // Distribución visual de sillas arriba y abajo de la mesa
  const topChairs = Math.ceil(capacity / 2);
  const bottomChairs = Math.floor(capacity / 2);

  // Paleta según estado: Seleccionada, Ocupada o Disponible
  const surfaceClasses = isSelected
    ? "bg-[var(--color-brand)] text-[var(--color-text-primary)] border-[var(--color-brand)] shadow-[0_0_18px_rgba(212,175,55,0.45)] ring-2 ring-[var(--color-brand)]/40"
    : isOccupied && !isEditMode
    ? "bg-[var(--color-brand-soft)]/18 text-[var(--color-brand-soft)] border-[var(--color-brand-soft)]/60 opacity-90"
    : "bg-[var(--color-surface-darker)]/95 text-[var(--color-text-inverse)] border-[var(--color-border)] hover:border-[var(--color-brand)]/70";

  const chairColor = isSelected
    ? "bg-[var(--color-brand)] border-[var(--color-text-primary)]/40"
    : isOccupied && !isEditMode
    ? "bg-[var(--color-brand-soft)]/45 border-[var(--color-brand-soft)]/70"
    : "bg-[var(--color-surface-dark)] border-[var(--color-brand)]/45";

  const widthClass =
    shape === "rect"
      ? "min-w-[78px] sm:min-w-[92px]"
      : "min-w-[58px] sm:min-w-[66px]";

  const radiusClass = shape === "round" ? "rounded-full" : "rounded-xl";

  return (
    <div
      style={{
        left: `${table.posX}%`,
        top: `${table.posY}%`,
      }}
      onPointerDown={(e) => {
        if (isEditMode) {
          onPointerDown(e, table);
        }
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (!isEditMode) {
          onSelect(table);
        }
      }}
      title={
        isEditMode
          ? `Arrastra para mover ${table.displayName || table.tableCode}`
          : isOccupied
          ? `Mesa ${table.tableCode} — Ocupada (Orden #${occupiedInfo.id}: ${occupiedInfo.estado})`
          : `Seleccionar Mesa ${table.tableCode} (${capacity} puestos)`
      }
      className={`absolute -translate-x-1/2 -translate-y-1/2 select-none transition-transform ${
        isEditMode
          ? isDragging
            ? "cursor-grabbing scale-110 z-30"
            : "cursor-grab hover:scale-105 z-20"
          : isOccupied
          ? "cursor-not-allowed z-10"
          : "cursor-pointer hover:scale-105 active:scale-95 z-10"
      }`}
    >
      {/* Sillas superiores */}
      <div className="flex items-center justify-center gap-1.5 mb-0.5 pointer-events-none">
        {Array.from({ length: topChairs }).map((_, idx) => (
          <span
            key={`top-${idx}`}
            className={`h-1.5 w-3.5 rounded-t-md border ${chairColor} transition-colors`}
          />
        ))}
      </div>

      {/* Superficie táctil de la mesa (Mínimo 48x48px MD3) */}
      <div
        className={`relative min-h-[48px] ${widthClass} px-2 py-1 ${radiusClass} border-2 flex flex-col items-center justify-center transition-all ${surfaceClasses}`}
      >
        {/* Indicador de arrastre o botón eliminar en modo edición */}
        {isEditMode && (
          <>
            <span className="absolute -top-2 -left-2 w-5 h-5 rounded-full bg-[var(--color-brand)] text-[var(--color-text-primary)] flex items-center justify-center shadow">
              <Move className="w-3 h-3" />
            </span>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onDelete(table);
              }}
              aria-label={`Eliminar mesa ${table.tableCode}`}
              className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-[var(--color-brand-soft)] text-white flex items-center justify-center shadow hover:scale-110 transition cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </>
        )}

        {/* Código / Nombre de la mesa (ej. A1, A2) */}
        <span className="text-xs sm:text-sm font-extrabold tracking-tight leading-none">
          {table.displayName || table.tableCode}
        </span>

        {/* Subtítulo: estado u ocupación / capacidad */}
        <div className="flex items-center gap-1 mt-0.5 text-[10px] font-semibold opacity-85 leading-none">
          {isOccupied && !isEditMode ? (
            <span className="uppercase tracking-wider text-[9px] font-bold">
              Ocupada
            </span>
          ) : (
            <>
              <Users className="w-2.5 h-2.5" />
              <span>{capacity}</span>
            </>
          )}
        </div>
      </div>

      {/* Sillas inferiores */}
      <div className="flex items-center justify-center gap-1.5 mt-0.5 pointer-events-none">
        {Array.from({ length: bottomChairs }).map((_, idx) => (
          <span
            key={`bot-${idx}`}
            className={`h-1.5 w-3.5 rounded-b-md border ${chairColor} transition-colors`}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * Mapa 2D interactivo de Gestión de Pisos y Mesas para Tablet/POS.
 * - Cada piso tiene su propia forma arquitectónica ("horizontal", "square", "corridor") configurable en Modo Edición.
 * - Permite eliminar un piso creado por error (con confirmación SweetAlert2) cuando hay más de 1 piso.
 */
export default function TableFloorMap({
  floors = [],
  tables = [],
  selectedTableNumber,
  occupiedTables = {},
  canEditLayout = false,
  initialCompact = true,
  onSelectTable,
  onFloorsAndTablesChange,
}) {
  const [activeFloorId, setActiveFloorId] = useState(
    () => floors[0]?.id || 1
  );
  // Modo compacto para ahorrar scroll en tablet durante la toma de pedidos
  const [compactTabletView, setCompactTabletView] = useState(initialCompact);
  // En móvil (< 640px) las tarjetas grandes son mucho más cómodas para el pulgar que un mapa diminuto
  const [viewMode, setViewMode] = useState(() =>
    typeof window !== "undefined" && window.innerWidth < 640 ? "cards" : "map"
  );
  const [isEditMode, setIsEditMode] = useState(false);
  const [draftFloors, setDraftFloors] = useState([]);
  const [draftTables, setDraftTables] = useState([]);
  const [draggingId, setDraggingId] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [uploadingBg, setUploadingBg] = useState(false);
  const bgFileInputRef = useRef(null);

  // Panel inline para agregar nueva mesa
  const [showAddTableForm, setShowAddTableForm] = useState(false);
  const [newTableName, setNewTableName] = useState("");
  const [newTableCapacity, setNewTableCapacity] = useState(4);
  const [newTableShape, setNewTableShape] = useState("square");

  // Panel inline para agregar nuevo piso (con su forma inicial)
  const [showAddFloorForm, setShowAddFloorForm] = useState(false);
  const [newFloorName, setNewFloorName] = useState("");
  const [newFloorLayoutMode, setNewFloorLayoutMode] = useState("horizontal");

  // Panel inline para editar el nombre del piso / zona actual (ej. "La Calle", "Terraza")
  const [showRenameFloorForm, setShowRenameFloorForm] = useState(false);
  const [renameFloorValue, setRenameFloorValue] = useState("");

  const canvasRef = useRef(null);

  const sourceFloors = isEditMode ? draftFloors : floors;
  const sourceTables = isEditMode ? draftTables : tables;

  // Garantizar piso activo válido
  const currentFloor =
    sourceFloors.find((f) => Number(f.id) === Number(activeFloorId)) ||
    sourceFloors[0];

  const floorTables = sourceTables.filter(
    (t) => Number(t.floorId) === Number(currentFloor?.id)
  );

  // Forma arquitectónica propia del piso actual (Piso 1 puede ser Horizontal y Piso 2 Pasillo Vertical)
  const currentFloorLayoutId = currentFloor?.layoutMode || "horizontal";
  const currentFloorLayoutConfig =
    FLOOR_LAYOUT_MODES.find((m) => m.id === currentFloorLayoutId) ||
    FLOOR_LAYOUT_MODES[0];

  // En tablet vertical (< lg) aprovechamos el alto disponible; en escritorio compacto ahorramos scroll
  const resolvedCanvasClass =
    !isEditMode && compactTabletView && currentFloorLayoutId === "horizontal"
      ? "w-full h-[220px] sm:h-[320px] lg:h-[195px]"
      : currentFloorLayoutConfig.containerClass;

  // Sugerencia automática por defecto para la siguiente mesa del piso (ej. A1, A2... o B1, B2...)
  const nextSuggestedCode = (() => {
    const prefix = currentFloor?.prefix || "A";
    const count = floorTables.length + 1;
    return `${prefix}${count}`;
  })();

  // 1. Activar Modo Edición con Confirmación previa
  const handleToggleEditClick = async () => {
    if (!isEditMode) {
      const result = await showConfirmDeleteAlert({
        title: "¿Estás seguro de editar las mesas?",
        text: "Se habilitará el modo de edición para mover las mesas, cambiar la forma de cada piso (Horizontal / Cuadrado / Pasillo Vertical), agregar o quitar pisos.",
        confirmButtonText: "Sí, editar mesas",
        cancelButtonText: "No, cancelar",
      });

      if (!result.isConfirmed) return;

      setDraftFloors(floors.map((f) => ({ ...f })));
      setDraftTables(tables.map((t) => ({ ...t })));
      setIsEditMode(true);
      setShowAddTableForm(false);
      setShowAddFloorForm(false);
    } else {
      // Salir sin guardar
      setIsEditMode(false);
      setDraftFloors([]);
      setDraftTables([]);
      setShowAddTableForm(false);
      setShowRenameFloorForm(false);
    }
  };

  // Cambiar la forma (Horizontal / Cuadrado / Pasillo Vertical) SOLO del piso actual en modo edición
  const handleChangeCurrentFloorLayout = (layoutId) => {
    if (!currentFloor) return;
    if (isEditMode) {
      setDraftFloors((prev) =>
        prev.map((f) =>
          Number(f.id) === Number(currentFloor.id)
            ? { ...f, layoutMode: layoutId }
            : f
        )
      );
    }
  };

  // Renombrar el piso / zona actual (ej. "Piso 1" -> "La Calle" o "Terraza Exterior")
  const handleRenameFloorSubmit = async (e) => {
    e.preventDefault();
    if (!currentFloor) return;
    const trimmed = renameFloorValue.replace(/\s+/g, " ").trim();
    if (!trimmed) {
      showUserErrorAlert({
        title: "Nombre requerido",
        text: "Escribe un nombre para identificar este piso o zona (ej. La Calle, Terraza, Salón Principal).",
      });
      return;
    }
    if (!FLOOR_NAME_REGEX.test(trimmed)) {
      showUserErrorAlert({
        title: "Nombre inválido",
        text: "El nombre del piso debe tener entre 2 y 50 caracteres y solo usar letras, números, espacios o guiones (sin símbolos raros).",
      });
      return;
    }
    const isDuplicateFloor = sourceFloors.some(
      (f) =>
        Number(f.id) !== Number(currentFloor.id) &&
        String(f.floorName || "").trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (isDuplicateFloor) {
      showUserErrorAlert({
        title: "Nombre duplicado",
        text: `Ya existe otro piso llamado "${trimmed}". Usa un nombre distinto.`,
      });
      return;
    }

    try {
      setIsSaving(true);
      await updateRestaurantFloor(currentFloor.id, {
        floorName: trimmed,
        layoutMode: currentFloor.layoutMode,
      });

      const updatedFloorsList = sourceFloors.map((f) =>
        Number(f.id) === Number(currentFloor.id)
          ? { ...f, floorName: trimmed }
          : f
      );
      if (isEditMode) {
        setDraftFloors(updatedFloorsList);
      }
      onFloorsAndTablesChange(updatedFloorsList, sourceTables);
      setShowRenameFloorForm(false);

      await showSuccessAlert({
        title: "Nombre actualizado",
        text: `Esta zona ahora se llama "${trimmed}".`,
        timer: 1500,
      });
    } catch (err) {
      showUserErrorAlert({
        title: "No se pudo renombrar",
        text: err.message || "Error al actualizar el nombre de la zona.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  // 2. Guardar posiciones de mesas y forma de cada piso con Confirmación previa
  const handleSaveLayout = async () => {
    const result = await showConfirmDeleteAlert({
      title: "¿Estás seguro de guardar la distribución de las mesas?",
      text: "Se guardarán las posiciones de las mesas y la forma configurada para cada piso.",
      confirmButtonText: "Sí, guardar cambios",
      cancelButtonText: "No, seguir editando",
    });

    if (!result.isConfirmed) return;

    try {
      setIsSaving(true);
      const res = await saveTablesLayout(draftTables, draftFloors);
      const updatedTables = res.tables || draftTables;
      const updatedFloors = res.floors || draftFloors;
      onFloorsAndTablesChange(updatedFloors, updatedTables);
      setIsEditMode(false);
      setDraftFloors([]);
      setDraftTables([]);
      setShowAddTableForm(false);
      await showSuccessAlert({
        title: "Distribución guardada",
        text: "El plano de pisos y mesas se actualizó correctamente.",
        timer: 1800,
      });
    } catch (err) {
      showUserErrorAlert({
        title: "No se pudo guardar",
        text: err.message || "Error al guardar la distribución de las mesas.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  // 3. Botón '+' debajo del lápiz para agregar un Segundo Piso / Nuevo Nivel
  const handleOpenAddFloor = async () => {
    const nextNum = sourceFloors.length + 1;
    const result = await showConfirmDeleteAlert({
      title: `¿Agregar Piso ${nextNum} al restaurante?`,
      text: `Se habilitará un nuevo nivel (Piso ${nextNum}) donde podrás elegir si es Horizontal, Cuadrado o Pasillo Vertical.`,
      confirmButtonText: "Sí, configurar piso",
      cancelButtonText: "No, cancelar",
    });

    if (!result.isConfirmed) return;
    setNewFloorName(`Piso ${nextNum} - Salón`);
    setNewFloorLayoutMode("horizontal");
    setShowAddFloorForm(true);
    setShowAddTableForm(false);
  };

  const handleCreateFloorSubmit = async (e) => {
    e.preventDefault();
    const nextNum = sourceFloors.length + 1;
    const cleanFloorName =
      newFloorName.replace(/\s+/g, " ").trim() || `Piso ${nextNum}`;

    if (!FLOOR_NAME_REGEX.test(cleanFloorName)) {
      showUserErrorAlert({
        title: "Nombre inválido",
        text: "El nombre del piso debe tener entre 2 y 50 caracteres y solo usar letras, números, espacios o guiones (sin símbolos raros).",
      });
      return;
    }

    const isDuplicateFloor = sourceFloors.some(
      (f) =>
        String(f.floorName || "").trim().toLowerCase() ===
        cleanFloorName.toLowerCase()
    );
    if (isDuplicateFloor) {
      showUserErrorAlert({
        title: "Piso duplicado",
        text: `Ya existe un piso llamado "${cleanFloorName}". Usa un nombre distinto.`,
      });
      return;
    }

    try {
      setIsSaving(true);
      const prefix = String.fromCharCode(64 + Math.min(26, nextNum));
      const res = await createRestaurantFloor({
        floorName: cleanFloorName,
        prefix,
        layoutMode: newFloorLayoutMode,
      });

      const createdFloor = res.floor;
      const nextFloors = [...sourceFloors, createdFloor];
      if (isEditMode) {
        setDraftFloors(nextFloors);
      }
      onFloorsAndTablesChange(nextFloors, isEditMode ? draftTables : tables);
      setActiveFloorId(createdFloor.id);
      setShowAddFloorForm(false);

      await showSuccessAlert({
        title: "Nuevo piso agregado",
        text: `Se creó "${createdFloor.floorName}". Ahora puedes agregarle mesas.`,
        timer: 1800,
      });
    } catch (err) {
      showUserErrorAlert({
        title: "Error al crear piso",
        text: err.message,
      });
    } finally {
      setIsSaving(false);
    }
  };

  // 3.5. Eliminar un piso si se creó por equivocación (con Confirmación SweetAlert2)
  const handleDeleteFloor = async (floorToDelete) => {
    if (sourceFloors.length <= 1) {
      showUserErrorAlert({
        title: "Acción no permitida",
        text: "El restaurante debe tener al menos un piso activo.",
      });
      return;
    }

    const tablesInThisFloor = sourceTables.filter(
      (t) => Number(t.floorId) === Number(floorToDelete.id)
    );
    const hasOccupied = tablesInThisFloor.some(
      (t) => Boolean(occupiedTables[Number(t.tableNumber)])
    );

    if (hasOccupied) {
      showUserErrorAlert({
        title: "Piso con mesas ocupadas",
        text: `No puedes eliminar "${floorToDelete.floorName}" porque tiene órdenes activas sin pagar.`,
      });
      return;
    }

    const result = await showConfirmDeleteAlert({
      title: `¿Eliminar "${floorToDelete.floorName}"?`,
      text:
        tablesInThisFloor.length > 0
          ? `Se eliminará este piso junto con sus ${tablesInThisFloor.length} mesa(s). ¿Estás seguro?`
          : "¿Estás seguro de quitar este piso del restaurante?",
      confirmButtonText: "Sí, eliminar piso",
      cancelButtonText: "No, conservar",
    });

    if (!result.isConfirmed) return;

    try {
      setIsSaving(true);
      await deleteRestaurantFloor(floorToDelete.id);

      const remainingFloors = sourceFloors.filter(
        (f) => Number(f.id) !== Number(floorToDelete.id)
      );
      const remainingTables = sourceTables.filter(
        (t) => Number(t.floorId) !== Number(floorToDelete.id)
      );

      if (isEditMode) {
        setDraftFloors(remainingFloors);
        setDraftTables(remainingTables);
      }
      onFloorsAndTablesChange(remainingFloors, remainingTables);

      if (Number(activeFloorId) === Number(floorToDelete.id)) {
        setActiveFloorId(remainingFloors[0]?.id || 1);
      }

      await showSuccessAlert({
        title: "Piso eliminado",
        text: `Se quitó "${floorToDelete.floorName}" correctamente.`,
        timer: 1600,
      });
    } catch (err) {
      showUserErrorAlert({
        title: "No se pudo eliminar el piso",
        text: err.message,
      });
    } finally {
      setIsSaving(false);
    }
  };

  // 4. Crear nueva mesa en el piso actual (por defecto A1, A2... o nombre personalizado)
  const handleCreateTableSubmit = async (e) => {
    e.preventDefault();
    if (!currentFloor) return;

    const codeToUse = (newTableName || nextSuggestedCode)
      .replace(/\s+/g, " ")
      .trim()
      .toUpperCase();

    if (!TABLE_CODE_REGEX.test(codeToUse)) {
      showUserErrorAlert({
        title: "Nombre de mesa inválido",
        text: "El código o nombre de la mesa debe tener entre 1 y 20 caracteres y solo usar letras, números, espacios o guiones (sin símbolos raros).",
      });
      return;
    }

    const isDuplicateTable = floorTables.some(
      (t) =>
        String(t.tableCode || "").trim().toLowerCase() === codeToUse.toLowerCase() ||
        String(t.displayName || "").trim().toLowerCase() === codeToUse.toLowerCase()
    );
    if (isDuplicateTable) {
      showUserErrorAlert({
        title: "Mesa duplicada",
        text: `Ya existe una mesa "${codeToUse}" en "${currentFloor.floorName}". Usa otro código o nombre.`,
      });
      return;
    }

    try {
      setIsSaving(true);
      const count = floorTables.length;
      const isCorridor = currentFloorLayoutId === "corridor";
      const colsPerRow = isCorridor ? 2 : 4;
      const col = count % colsPerRow;
      const row = Math.floor(count / colsPerRow) % 3;
      const defaultPosX = isCorridor
        ? 30 + col * 40
        : Math.min(86, 16 + col * 22);
      const defaultPosY = Math.min(82, 24 + row * 28);

      const res = await createRestaurantTable({
        floorId: currentFloor.id,
        tableCode: codeToUse,
        displayName: codeToUse,
        capacity: Number(newTableCapacity) || 4,
        shape: newTableShape,
        posX: defaultPosX,
        posY: defaultPosY,
      });

      const created = res.table;
      const updatedAll = [...sourceTables, created];
      if (isEditMode) {
        setDraftTables(updatedAll);
      }
      onFloorsAndTablesChange(sourceFloors, updatedAll);
      setNewTableName("");
      setShowAddTableForm(false);
    } catch (err) {
      showUserErrorAlert({
        title: "No se pudo crear la mesa",
        text: err.message,
      });
    } finally {
      setIsSaving(false);
    }
  };

  // 5. Eliminar mesa en modo edición con confirmación
  const handleDeleteTable = async (table) => {
    const occupiedInfo = occupiedTables[Number(table.tableNumber)];
    if (occupiedInfo) {
      showUserErrorAlert({
        title: `Mesa ${table.tableCode} ocupada`,
        text: `No puedes eliminar una mesa que tiene la orden #${occupiedInfo.id} activa.`,
      });
      return;
    }

    const result = await showConfirmDeleteAlert({
      title: `¿Eliminar la mesa "${table.displayName || table.tableCode}"?`,
      text: "Esta mesa se quitará del mapa del piso actual.",
      confirmButtonText: "Sí, eliminar mesa",
      cancelButtonText: "No, conservar",
    });

    if (!result.isConfirmed) return;

    try {
      setIsSaving(true);
      await deleteRestaurantTable(table.id);
      const nextList = sourceTables.filter(
        (t) => Number(t.id) !== Number(table.id)
      );
      if (isEditMode) {
        setDraftTables(nextList);
      }
      onFloorsAndTablesChange(sourceFloors, nextList);
    } catch (err) {
      showUserErrorAlert({
        title: "Error al eliminar mesa",
        text: err.message,
      });
    } finally {
      setIsSaving(false);
    }
  };

  // 6. Subir o quitar plano 2D de fondo para el piso actual (solo en Modo Edición)
  const handleUploadFloorBackground = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !currentFloor) return;

    try {
      setUploadingBg(true);
      const uploadedUrl = await resolveUploadedImageUrl(file, "floors");
      if (!uploadedUrl) {
        throw new Error("No se pudo obtener la URL del plano subido.");
      }
      const res = await updateRestaurantFloor(currentFloor.id, {
        backgroundImageUrl: uploadedUrl,
      });
      const updatedFloor = res.floor || {
        ...currentFloor,
        backgroundImageUrl: uploadedUrl,
      };
      const nextFloors = floors.map((f) =>
        Number(f.id) === Number(currentFloor.id) ? updatedFloor : f
      );
      onFloorsAndTablesChange?.(nextFloors, tables);
      setDraftFloors((prev) =>
        prev.map((f) =>
          Number(f.id) === Number(currentFloor.id) ? updatedFloor : f
        )
      );
      await showSuccessAlert({
        title: "Plano de fondo cargado",
        text: `Se aplicó el plano arquitectónico a "${currentFloor.floorName}". Ahora puedes arrastrar las mesas encima.`,
        timer: 1800,
      });
    } catch (err) {
      showUserErrorAlert({
        title: "Error al cargar plano",
        text: err.message || "Verifica que sea una imagen PNG, JPG o WEBP (máx. 5 MB).",
      });
    } finally {
      setUploadingBg(false);
    }
  };

  const handleRemoveFloorBackground = async () => {
    if (!currentFloor?.backgroundImageUrl) return;
    try {
      setUploadingBg(true);
      const res = await updateRestaurantFloor(currentFloor.id, {
        backgroundImageUrl: "",
      });
      const updatedFloor = res.floor || {
        ...currentFloor,
        backgroundImageUrl: null,
      };
      const nextFloors = floors.map((f) =>
        Number(f.id) === Number(currentFloor.id) ? updatedFloor : f
      );
      onFloorsAndTablesChange?.(nextFloors, tables);
      setDraftFloors((prev) =>
        prev.map((f) =>
          Number(f.id) === Number(currentFloor.id) ? updatedFloor : f
        )
      );
    } catch (err) {
      showUserErrorAlert({
        title: "Error al quitar fondo",
        text: err.message,
      });
    } finally {
      setUploadingBg(false);
    }
  };

  // 7. Arrastre táctil y con cursor (Pointer Events) dentro del mapa
  const handlePointerDownTable = (e, table) => {
    if (!isEditMode || !canvasRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    setDraggingId(table.id);

    if (e.currentTarget.setPointerCapture) {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignorar si el navegador no soporta captura en este nodo
      }
    }
  };

  const handleCanvasPointerMove = (e) => {
    if (!isEditMode || !draggingId || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const rawX = ((e.clientX - rect.left) / rect.width) * 100;
    const rawY = ((e.clientY - rect.top) / rect.height) * 100;

    const clampedX = Math.round(Math.max(8, Math.min(92, rawX)) * 10) / 10;
    const clampedY = Math.round(Math.max(18, Math.min(82, rawY)) * 10) / 10;

    setDraftTables((prev) =>
      prev.map((t) =>
        Number(t.id) === Number(draggingId)
          ? { ...t, posX: clampedX, posY: clampedY }
          : t
      )
    );
  };

  const handleCanvasPointerUp = () => {
    if (draggingId) {
      setDraggingId(null);
    }
  };

  return (
    <div className="space-y-2">
      {/* Barra superior del mapa: Pestañas de Pisos (con opción de eliminar piso) + Controles de Edición / Vista */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Pestañas de Pisos (Piso 1, Piso 2, Piso 3...) */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {sourceFloors.map((floor) => {
            const isActive = Number(floor.id) === Number(currentFloor?.id);
            const countInFloor = sourceTables.filter(
              (t) => Number(t.floorId) === Number(floor.id)
            ).length;

            return (
              <div
                key={floor.id}
                className={`inline-flex items-center rounded-xl border transition ${
                  isActive
                    ? "bg-[var(--color-brand)] text-[var(--color-text-primary)] border-[var(--color-brand)] shadow-sm"
                    : "bg-[var(--color-surface-darker)] text-[var(--color-text-muted)] border-[var(--color-border)] hover:text-[var(--color-text-inverse)] hover:border-[var(--color-brand)]/40"
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setActiveFloorId(floor.id);
                    setShowRenameFloorForm(false);
                  }}
                  className="min-h-[38px] px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>{floor.floorName}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold ${
                      isActive
                        ? "bg-black/15 text-[var(--color-text-primary)]"
                        : "bg-white/5 text-[var(--color-text-muted)]"
                    }`}
                  >
                    {countInFloor}
                  </span>
                </button>

                {/* Botón para eliminar el piso solo si tiene permisos de administrador y hay más de 1 piso */}
                {canEditLayout &&
                  sourceFloors.length > 1 &&
                  (isEditMode || countInFloor === 0) && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteFloor(floor);
                    }}
                    title={`Eliminar ${floor.floorName}`}
                    aria-label={`Eliminar ${floor.floorName}`}
                    className={`mr-1.5 p-1 rounded-lg transition cursor-pointer ${
                      isActive
                        ? "hover:bg-black/20 text-[var(--color-text-primary)]"
                        : "hover:bg-[var(--color-brand-soft)]/25 text-[var(--color-brand-soft)]"
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Controles derechos: En Modo Edición permite cambiar la Forma propia de ESTE piso; en Modo Normal muestra leyenda y toggle compacto */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {isEditMode ? (
            <div className="flex items-center gap-1.5 flex-wrap">
              {/* Selector de Forma Arquitectónica para el Piso Actual */}
              <div
                className="inline-flex items-center bg-[var(--color-surface-darker)] p-0.5 rounded-xl border border-[var(--color-brand)]/40"
                title="Configurar la forma física de este piso"
              >
                <span className="px-2 text-[11px] font-semibold text-[var(--color-brand)]">
                  Forma de este piso:
                </span>
                {FLOOR_LAYOUT_MODES.map((mode) => {
                  const ModeIcon = mode.icon;
                  const active = currentFloorLayoutId === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => handleChangeCurrentFloorLayout(mode.id)}
                      className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition cursor-pointer ${
                        active
                          ? "bg-[var(--color-brand)] text-[var(--color-text-primary)] shadow"
                          : "text-[var(--color-text-muted)] hover:text-[var(--color-text-inverse)]"
                      }`}
                    >
                      <ModeIcon className="w-3.5 h-3.5" />
                      <span>{mode.shortLabel}</span>
                    </button>
                  );
                })}
              </div>

              {/* Botón Editar Nombre del Piso / Zona (ej. "La Calle", "Terraza") justo al lado de Forma */}
              <button
                type="button"
                onClick={() => {
                  setRenameFloorValue(currentFloor?.floorName || "");
                  setShowRenameFloorForm((v) => !v);
                  setShowAddTableForm(false);
                  setShowAddFloorForm(false);
                }}
                className="min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-bold bg-[var(--color-surface-darker)] text-[var(--color-text-inverse)] border border-[var(--color-border)] hover:border-[var(--color-brand)] hover:text-[var(--color-brand)] flex items-center gap-1 transition cursor-pointer"
                title="Cambiar el nombre de este piso o zona (ej. La Calle, Terraza, Pasillo)"
              >
                <Pencil className="w-3.5 h-3.5 text-[var(--color-brand)]" />
                Editar nombre
              </button>

              {/* Botón Cargar / Quitar Plano de Fondo 2D del piso actual */}
              <input
                ref={bgFileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleUploadFloorBackground}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingBg}
                onClick={() => bgFileInputRef.current?.click()}
                className="min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-bold bg-[var(--color-surface-darker)] text-[var(--color-text-inverse)] border border-[var(--color-border)] hover:border-[var(--color-brand)] hover:text-[var(--color-brand)] flex items-center gap-1 transition cursor-pointer disabled:opacity-50"
                title="Subir una imagen de plano 2D del restaurante como fondo de este piso"
              >
                <ImagePlus className="w-3.5 h-3.5 text-[var(--color-brand)]" />
                {uploadingBg ? "Subiendo..." : currentFloor?.backgroundImageUrl ? "Cambiar fondo" : "Cargar fondo"}
              </button>

              {currentFloor?.backgroundImageUrl && (
                <button
                  type="button"
                  disabled={uploadingBg}
                  onClick={handleRemoveFloorBackground}
                  className="min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-semibold bg-[var(--color-surface-darker)] text-[var(--color-text-muted)] border border-[var(--color-border)] hover:text-[var(--color-error)] hover:border-[var(--color-error)]/40 flex items-center gap-1 transition cursor-pointer disabled:opacity-50"
                  title="Quitar imagen de plano de fondo de este piso"
                >
                  <X className="w-3.5 h-3.5" />
                  Quitar fondo
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setNewTableName(nextSuggestedCode);
                  setShowAddTableForm((v) => !v);
                  setShowAddFloorForm(false);
                  setShowRenameFloorForm(false);
                }}
                className="min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-bold bg-[var(--color-surface-darker)] text-[var(--color-brand)] border border-[var(--color-brand)]/50 hover:bg-[var(--color-brand)]/15 flex items-center gap-1 transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Mesa ({nextSuggestedCode})
              </button>

              {sourceFloors.length > 1 && currentFloor && (
                <button
                  type="button"
                  onClick={() => handleDeleteFloor(currentFloor)}
                  className="min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-bold bg-[var(--color-brand-soft)]/15 text-[var(--color-brand-soft)] border border-[var(--color-brand-soft)]/40 hover:bg-[var(--color-brand-soft)]/25 flex items-center gap-1 transition cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Quitar piso
                </button>
              )}

              <button
                type="button"
                disabled={isSaving}
                onClick={handleSaveLayout}
                className="min-h-[36px] px-3 py-1 rounded-xl text-xs font-bold bg-[var(--color-brand)] text-[var(--color-text-primary)] hover:brightness-110 flex items-center gap-1 shadow transition cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                Guardar
              </button>

              <button
                type="button"
                onClick={handleToggleEditClick}
                className="min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-semibold bg-[var(--color-surface-darker)] text-[var(--color-text-muted)] border border-[var(--color-border)] hover:text-[var(--color-text-inverse)] flex items-center gap-1 transition cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Salir
              </button>
            </div>
          ) : (
            <>
              {/* Selector de vista: Tarjetas grandes (ideal móvil) vs Mapa 2D */}
              <div className="inline-flex items-center bg-[var(--color-surface-darker)] p-0.5 rounded-xl border border-[var(--color-border)]">
                <button
                  type="button"
                  onClick={() => setViewMode("cards")}
                  className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition cursor-pointer ${
                    viewMode === "cards"
                      ? "bg-[var(--color-brand)] text-[var(--color-text-primary)] shadow"
                      : "text-[var(--color-text-muted)] hover:text-[var(--color-text-inverse)]"
                  }`}
                >
                  <LayoutGrid className="w-3 h-3" />
                  <span>Tarjetas</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("map")}
                  className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition cursor-pointer ${
                    viewMode === "map"
                      ? "bg-[var(--color-brand)] text-[var(--color-text-primary)] shadow"
                      : "text-[var(--color-text-muted)] hover:text-[var(--color-text-inverse)]"
                  }`}
                >
                  <MapIcon className="w-3 h-3" />
                  <span>Mapa 2D</span>
                </button>
              </div>

              {viewMode === "map" && (
                <button
                  type="button"
                  onClick={() => setCompactTabletView((v) => !v)}
                  className="hidden sm:inline-flex min-h-[32px] px-2.5 py-1 rounded-xl text-[11px] font-semibold bg-[var(--color-surface-darker)] text-[var(--color-text-muted)] border border-[var(--color-border)] hover:text-[var(--color-text-inverse)] items-center gap-1.5 cursor-pointer"
                  title="Alternar altura compacta para ahorrar scroll en tablet"
                >
                  <Maximize2 className="w-3 h-3 text-[var(--color-brand)]" />
                  <span>
                    {compactTabletView ? "Vista: Compacta" : "Vista: Completa"}
                  </span>
                </button>
              )}

              <div className="flex items-center gap-2.5 text-[11px] text-[var(--color-text-muted)]">
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-[var(--color-surface-darker)] border border-[var(--color-brand)]/60" />
                  Libre
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-[var(--color-brand)]" />
                  Seleccionada
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-[var(--color-brand-soft)]" />
                  Ocupada
                </span>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Formulario compacto inline para Editar Nombre del Piso / Zona (ej. "La Calle", "Terraza") */}
      {showRenameFloorForm && currentFloor && (
        <form
          onSubmit={handleRenameFloorSubmit}
          className="p-2.5 rounded-xl bg-[var(--color-surface-darker)] border border-[var(--color-brand)]/50 flex flex-wrap items-end gap-2.5"
        >
          <div className="flex-1 min-w-[200px]">
            <label className="block text-[11px] font-bold text-[var(--color-text-muted)] mb-1">
              Nombre del piso o zona (ej. La Calle, Terraza, Pasillo Exterior, Salón Principal)
            </label>
            <input
              type="text"
              value={renameFloorValue}
              onChange={(e) => setRenameFloorValue(e.target.value)}
              placeholder="Ej: Zona Exterior - La Calle"
              maxLength={45}
              autoFocus
              className="w-full h-9 px-2.5 rounded-lg bg-[var(--color-surface-dark)] border border-[var(--color-border)] text-xs font-bold text-[var(--color-text-inverse)] focus:outline-none focus:border-[var(--color-brand)]"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="submit"
              disabled={isSaving}
              className="h-9 px-3 rounded-lg bg-[var(--color-brand)] text-[var(--color-text-primary)] text-xs font-bold flex items-center gap-1 hover:brightness-110 transition cursor-pointer disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              Guardar nombre
            </button>
            <button
              type="button"
              onClick={() => setShowRenameFloorForm(false)}
              className="h-9 px-2.5 rounded-lg bg-[var(--color-surface-dark)] text-[var(--color-text-muted)] text-xs font-semibold border border-[var(--color-border)] hover:text-[var(--color-text-inverse)] cursor-pointer"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      {/* Formulario compacto inline para Crear Nueva Mesa */}
      {showAddTableForm && (
        <form
          onSubmit={handleCreateTableSubmit}
          className="p-2.5 rounded-xl bg-[var(--color-surface-darker)] border border-[var(--color-brand)]/40 flex flex-wrap items-end gap-2.5"
        >
          <div className="flex-1 min-w-[130px]">
            <label className="block text-[11px] font-bold text-[var(--color-text-muted)] mb-1">
              Nombre / Código (defecto {nextSuggestedCode})
            </label>
            <input
              type="text"
              value={newTableName}
              onChange={(e) => setNewTableName(e.target.value)}
              placeholder={nextSuggestedCode}
              maxLength={12}
              className="w-full h-9 px-2.5 rounded-lg bg-[var(--color-surface-dark)] border border-[var(--color-border)] text-xs font-bold text-[var(--color-text-inverse)] focus:outline-none focus:border-[var(--color-brand)]"
            />
          </div>

          <div className="w-24">
            <label className="block text-[11px] font-bold text-[var(--color-text-muted)] mb-1">
              Puestos
            </label>
            <select
              value={newTableCapacity}
              onChange={(e) => setNewTableCapacity(Number(e.target.value))}
              className="w-full h-9 px-2 rounded-lg bg-[var(--color-surface-dark)] border border-[var(--color-border)] text-xs font-bold text-[var(--color-text-inverse)] focus:outline-none focus:border-[var(--color-brand)]"
            >
              <option value={2}>2 sillas</option>
              <option value={4}>4 sillas</option>
              <option value={6}>6 sillas</option>
              <option value={8}>8 sillas</option>
            </select>
          </div>

          <div className="w-28">
            <label className="block text-[11px] font-bold text-[var(--color-text-muted)] mb-1">
              Forma
            </label>
            <select
              value={newTableShape}
              onChange={(e) => setNewTableShape(e.target.value)}
              className="w-full h-9 px-2 rounded-lg bg-[var(--color-surface-dark)] border border-[var(--color-border)] text-xs font-bold text-[var(--color-text-inverse)] focus:outline-none focus:border-[var(--color-brand)]"
            >
              <option value="square">Cuadrada</option>
              <option value="rect">Rectangular</option>
              <option value="round">Redonda</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="submit"
              disabled={isSaving}
              className="h-9 px-3 rounded-lg bg-[var(--color-brand)] text-[var(--color-text-primary)] text-xs font-bold flex items-center gap-1 hover:brightness-110 transition cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Crear mesa
            </button>
            <button
              type="button"
              onClick={() => setShowAddTableForm(false)}
              className="h-9 px-2.5 rounded-lg bg-[var(--color-surface-dark)] text-[var(--color-text-muted)] text-xs font-semibold border border-[var(--color-border)] hover:text-[var(--color-text-inverse)] cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        </form>
      )}

      {/* Formulario compacto inline para Agregar Segundo Piso / Nuevo Piso con su Forma */}
      {showAddFloorForm && (
        <form
          onSubmit={handleCreateFloorSubmit}
          className="p-2.5 rounded-xl bg-[var(--color-surface-darker)] border border-[var(--color-brand)]/40 flex flex-wrap items-end gap-2.5"
        >
          <div className="flex-1 min-w-[170px]">
            <label className="block text-[11px] font-bold text-[var(--color-text-muted)] mb-1">
              Nombre del nuevo piso (ej. Piso 2 - Terraza)
            </label>
            <input
              type="text"
              value={newFloorName}
              onChange={(e) => setNewFloorName(e.target.value)}
              placeholder={`Piso ${sourceFloors.length + 1}`}
              maxLength={45}
              className="w-full h-9 px-2.5 rounded-lg bg-[var(--color-surface-dark)] border border-[var(--color-border)] text-xs font-bold text-[var(--color-text-inverse)] focus:outline-none focus:border-[var(--color-brand)]"
            />
          </div>

          <div className="w-44">
            <label className="block text-[11px] font-bold text-[var(--color-text-muted)] mb-1">
              Forma física del piso
            </label>
            <select
              value={newFloorLayoutMode}
              onChange={(e) => setNewFloorLayoutMode(e.target.value)}
              className="w-full h-9 px-2 rounded-lg bg-[var(--color-surface-dark)] border border-[var(--color-border)] text-xs font-bold text-[var(--color-text-inverse)] focus:outline-none focus:border-[var(--color-brand)]"
            >
              <option value="horizontal">Salón Horizontal (Ancho)</option>
              <option value="square">Salón Cuadrado</option>
              <option value="corridor">Pasillo / Vertical (Alargado)</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="submit"
              disabled={isSaving}
              className="h-9 px-3 rounded-lg bg-[var(--color-brand)] text-[var(--color-text-primary)] text-xs font-bold flex items-center gap-1 hover:brightness-110 transition cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Guardar piso
            </button>
            <button
              type="button"
              onClick={() => setShowAddFloorForm(false)}
              className="h-9 px-2.5 rounded-lg bg-[var(--color-surface-dark)] text-[var(--color-text-muted)] text-xs font-semibold border border-[var(--color-border)] hover:text-[var(--color-text-inverse)] cursor-pointer"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      {/* Contenedor Principal: Tarjetas Grandes (móvil/lista) o Mapa 2D con Plano de Fondo + Acciones Admin */}
      <div className="flex items-stretch gap-2">
        {!isEditMode && viewMode === "cards" ? (
          <div className="flex-1 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
            {floorTables.length === 0 ? (
              <div className="col-span-full py-8 text-center rounded-2xl bg-[var(--color-surface-darker)]/70 border border-dashed border-[var(--color-border)] text-xs text-[var(--color-text-muted)]">
                Este piso aún no tiene mesas registradas.
              </div>
            ) : (
              floorTables.map((table) => {
                const occupiedInfo = occupiedTables[Number(table.tableNumber)];
                const isOccupied = Boolean(occupiedInfo);
                const isSelected =
                  Number(selectedTableNumber) === Number(table.tableNumber);
                const capacity = Math.max(1, Number(table.capacity) || 4);

                return (
                  <button
                    key={table.id}
                    type="button"
                    onClick={() => onSelectTable?.(table, occupiedInfo)}
                    className={`min-h-[76px] p-3.5 rounded-2xl border text-left flex flex-col justify-between gap-2 transition active:scale-[0.98] cursor-pointer ${
                      isSelected
                        ? "bg-[var(--color-brand)] text-[var(--color-text-primary)] border-[var(--color-brand)] shadow-lg ring-2 ring-[var(--color-brand)]/40"
                        : isOccupied
                        ? "bg-[var(--color-brand-soft)]/15 text-[var(--color-text-inverse)] border-[var(--color-brand-soft)]/60"
                        : "bg-[var(--color-surface-darker)] text-[var(--color-text-inverse)] border-[var(--color-border)] hover:border-[var(--color-brand)]/70"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 w-full">
                      <span className="text-base font-extrabold font-[var(--font-heading)] leading-none">
                        {table.displayName || table.tableCode}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          isSelected
                            ? "bg-black/15 text-[var(--color-text-primary)]"
                            : isOccupied
                            ? "bg-[var(--color-brand-soft)]/25 text-[var(--color-brand-soft)]"
                            : "bg-[var(--color-success)]/15 text-[var(--color-success)]"
                        }`}
                      >
                        {isSelected ? "Activa" : isOccupied ? "Ocupada" : "Libre"}
                      </span>
                    </div>
                    <div
                      className={`flex items-center gap-1.5 text-caption font-semibold ${
                        isSelected
                          ? "text-[var(--color-text-primary)]/85"
                          : "text-[var(--color-text-muted)]"
                      }`}
                    >
                      <Users className="w-3.5 h-3.5 shrink-0" />
                      <span>{capacity} sillas</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        ) : (
        <div className="flex-1 bg-[var(--color-surface-dark)]/40 rounded-2xl p-1.5 flex items-center justify-center">
          <div
            ref={canvasRef}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
            onPointerCancel={handleCanvasPointerUp}
            style={{
              touchAction: isEditMode ? "none" : "pan-y",
              backgroundImage:
                "radial-gradient(rgba(212, 175, 55, 0.14) 1px, transparent 1px)",
              backgroundSize: "18px 18px",
            }}
            className={`relative ${resolvedCanvasClass} rounded-2xl bg-[var(--color-surface-darker)]/95 border transition-all overflow-hidden ${
              isEditMode
                ? "border-dashed border-2 border-[var(--color-brand)] shadow-inner"
                : "border-[var(--color-border)]"
            }`}
          >
            {/* Plano arquitectónico 2D de fondo opcional del piso */}
            {currentFloor?.backgroundImageUrl && (
              <img
                src={resolveMediaUrl(currentFloor.backgroundImageUrl)}
                alt={`Plano de fondo ${currentFloor.floorName}`}
                className="absolute inset-0 w-full h-full object-contain opacity-30 pointer-events-none select-none"
              />
            )}

            {floorTables.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4">
                <p className="text-xs text-[var(--color-text-muted)]">
                  Este piso aún no tiene mesas ubicadas.
                </p>
                {!isEditMode && (
                  <p className="text-[11px] text-[var(--color-brand)] mt-1">
                    Presiona el botón del lápiz a la derecha para agregar mesas o
                    el ícono de papelera en la pestaña para quitar este piso.
                  </p>
                )}
              </div>
            ) : (
              floorTables.map((table) => {
                const occupiedInfo = occupiedTables[Number(table.tableNumber)];
                const isOccupied = Boolean(occupiedInfo);
                const isSelected =
                  Number(selectedTableNumber) === Number(table.tableNumber);

                return (
                  <TableVisualNode
                    key={table.id}
                    table={table}
                    isSelected={isSelected}
                    isOccupied={isOccupied}
                    occupiedInfo={occupiedInfo}
                    isEditMode={isEditMode}
                    isDragging={Number(draggingId) === Number(table.id)}
                    onSelect={(tbl) => onSelectTable(tbl, occupiedInfo)}
                    onPointerDown={handlePointerDownTable}
                    onDelete={handleDeleteTable}
                  />
                );
              })
            )}
          </div>
        </div>
        )}

        {/* Columna Lateral de Acciones Táctiles (48x48px MD3): SOLO visible para Administrador */}
        {canEditLayout && (
          <div className="flex flex-col items-center justify-start gap-2">
            <IconButton
              ariaLabel="Editar distribución de mesas"
              title="Editar distribución de mesas y forma del piso"
              variant={isEditMode ? "primary" : "default"}
              isActive={isEditMode}
              onClick={handleToggleEditClick}
              className={`!rounded-xl border ${
                isEditMode
                  ? "bg-[var(--color-brand)] text-[var(--color-text-primary)] border-[var(--color-brand)]"
                  : "bg-[var(--color-surface-darker)] !text-[var(--color-brand)] border-[var(--color-brand)]/50 hover:bg-[var(--color-brand)]/15"
              }`}
            >
              <Pencil />
            </IconButton>

            <IconButton
              ariaLabel="Agregar nuevo piso al restaurante"
              title="Agregar segundo piso / nuevo nivel"
              onClick={handleOpenAddFloor}
              className="!rounded-xl bg-[var(--color-surface-darker)] !text-[var(--color-text-inverse)] border border-[var(--color-border)] hover:border-[var(--color-brand)]/60 hover:!text-[var(--color-brand)]"
            >
              <Plus />
            </IconButton>
          </div>
        )}
      </div>
    </div>
  );
}
