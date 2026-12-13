import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Search,
  Plus,
  Minus,
  Trash2,
  Pencil,
  Utensils,
  ShoppingBag,
  Bike,
  UserCheck,
  ChefHat,
  LayoutGrid,
  ClipboardList,
  ArrowRight,
} from "lucide-react";
import { Button, Card } from "@/shared";
import { useRestaurantSettings } from "@/features/settings";
import { PLATILLOS, TIPOS_SERVICIO } from "../data/ordersData";
import {
  showSuccessAlert,
  showUserErrorAlert,
  showCancelAlert,
  showConfirmDeleteAlert,
} from "@/shared/services/alertService";
import { createOrder, getOrders } from "../services/orderServices";
import { getFloorsAndTables } from "../services/tableServices";
import TableFloorMap from "./TableFloorMap";
import { getUsers } from "@/features/users/services/userServices";
import { getProfile } from "@/features/auth/services/authService";
import { getDishes } from "@/features/dishes/services/dishServices";
import { getDishCategories } from "@/services/selectService";
import {
  resolveDishImage,
  normalizeCategoryLabel,
} from "@/features/dishes/utils/dishImages";

const FALLBACK_FLOORS = [
  { id: 1, floorNumber: 1, floorName: "Piso 1 - Salón Principal", prefix: "A" },
  { id: 2, floorNumber: 2, floorName: "Piso 2 - Terraza Lounge", prefix: "B" },
];

const FALLBACK_TABLES = [
  { id: 1, tableNumber: 1, tableCode: "A1", displayName: "A1", floorId: 1, capacity: 4, shape: "square", posX: 14, posY: 24 },
  { id: 2, tableNumber: 2, tableCode: "A2", displayName: "A2", floorId: 1, capacity: 4, shape: "square", posX: 38, posY: 24 },
  { id: 3, tableNumber: 3, tableCode: "A3", displayName: "A3", floorId: 1, capacity: 6, shape: "rect", posX: 62, posY: 24 },
  { id: 4, tableNumber: 4, tableCode: "A4", displayName: "A4", floorId: 1, capacity: 2, shape: "round", posX: 86, posY: 24 },
  { id: 5, tableNumber: 5, tableCode: "A5", displayName: "A5", floorId: 1, capacity: 4, shape: "square", posX: 14, posY: 72 },
  { id: 6, tableNumber: 6, tableCode: "A6", displayName: "A6", floorId: 1, capacity: 4, shape: "square", posX: 38, posY: 72 },
  { id: 7, tableNumber: 7, tableCode: "A7", displayName: "A7", floorId: 1, capacity: 6, shape: "rect", posX: 62, posY: 72 },
  { id: 8, tableNumber: 8, tableCode: "A8", displayName: "A8", floorId: 1, capacity: 4, shape: "round", posX: 86, posY: 72 },
  { id: 9, tableNumber: 9, tableCode: "B1", displayName: "B1", floorId: 2, capacity: 4, shape: "square", posX: 18, posY: 32 },
  { id: 10, tableNumber: 10, tableCode: "B2", displayName: "B2", floorId: 2, capacity: 4, shape: "square", posX: 44, posY: 32 },
  { id: 11, tableNumber: 11, tableCode: "B3", displayName: "B3", floorId: 2, capacity: 6, shape: "rect", posX: 72, posY: 32 },
  { id: 12, tableNumber: 12, tableCode: "B4", displayName: "B4", floorId: 2, capacity: 2, shape: "round", posX: 44, posY: 74 },
];

export default function OrderForm() {
  const navigate = useNavigate();
  const restaurantSettings = useRestaurantSettings();

  const [mobileStep, setMobileStep] = useState("table");
  const [categories, setCategories] = useState(["Todo el Menú"]);
  const [waiterOptions, setWaiterOptions] = useState([]);
  const [catalogDishes, setCatalogDishes] = useState([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Pisos y mesas dinámicas desde PostgreSQL (/api/tables)
  const [floors, setFloors] = useState(FALLBACK_FLOORS);
  const [restaurantTables, setRestaurantTables] = useState(FALLBACK_TABLES);

  // Lista y mapa de mesas que tienen comanda activa no pagada
  const [occupiedTables, setOccupiedTables] = useState([]);
  const [occupiedTablesMap, setOccupiedTablesMap] = useState({});

  // Estado del Terminal POS del Mesero (arranca sin mesa preseleccionada para evitar errores)
  const [selectedTable, setSelectedTable] = useState(null);
  const [showTablePicker, setShowTablePicker] = useState(true);
  const [canEditTables, setCanEditTables] = useState(false);
  const [serviceType, setServiceType] = useState("En Sala");
  const [waiterId, setWaiterId] = useState("");
  const [generalNotes, setGeneralNotes] = useState("");

  // Filtros del catálogo visual y densidad de tarjetas en Tablet (3 o 4 por fila)
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Todo el Menú");
  const [tabletCols, setTabletCols] = useState(3);

  // Carrito de comanda multi-platillo
  const [cart, setCart] = useState([]);
  const [editingNoteId, setEditingNoteId] = useState(null);

  const selectedTableObj = useMemo(
    () =>
      restaurantTables.find(
        (t) => Number(t.tableNumber) === Number(selectedTable)
      ) || null,
    [restaurantTables, selectedTable]
  );

  const selectedTableLabel = useMemo(
    () =>
      selectedTableObj
        ? `${selectedTableObj.displayName || selectedTableObj.tableCode}`
        : selectedTable
        ? `#${selectedTable}`
        : "Sin elegir",
    [selectedTableObj, selectedTable]
  );

  useEffect(() => {
    let mounted = true;

    Promise.all([
      getUsers().catch(() => []),
      getDishes().catch(() => []),
      getOrders().catch(() => []),
      getProfile().catch(() => null),
      getDishCategories().catch(() => []),
      getFloorsAndTables().catch(() => null),
    ])
      .then(([usersList, dishesList, ordersList, profileData, dishCategoriesList, floorsAndTablesData]) => {
        if (!mounted) return;

        // 0. Cargar categorías desde el catálogo JSON centralizado
        if (Array.isArray(dishCategoriesList) && dishCategoriesList.length > 0) {
          setCategories([
            "Todo el Menú",
            ...dishCategoriesList.map((c) => c.label),
          ]);
        }

        // 0.5. Cargar pisos y mesas desde PostgreSQL
        const activeFloors =
          Array.isArray(floorsAndTablesData?.floors) &&
          floorsAndTablesData.floors.length > 0
            ? floorsAndTablesData.floors
            : FALLBACK_FLOORS;
        const activeTables =
          Array.isArray(floorsAndTablesData?.tables) &&
          floorsAndTablesData.tables.length > 0
            ? floorsAndTablesData.tables
            : FALLBACK_TABLES;

        setFloors(activeFloors);
        setRestaurantTables(activeTables);

        // 1. Filtrar mesas ocupadas (solo órdenes activas del día de hoy que no estén Pagadas ni Canceladas)
        if (Array.isArray(ordersList)) {
          const now = new Date();
          const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
          const occMap = {};
          const occupied = [];

          ordersList.forEach((ord) => {
            const status = String(ord.estado || ord.orderStatus || "")
              .trim()
              .toLowerCase();
            const isActive = ord.isActive ?? ord.is_active ?? true;

            let isOrderFromToday = true;
            if (ord.fecha || ord.created_at) {
              const d = new Date(ord.fecha || ord.created_at);
              if (!Number.isNaN(d.getTime())) {
                const ordKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
                isOrderFromToday = ordKey === todayKey;
              }
            }

            if (
              isActive &&
              isOrderFromToday &&
              status !== "pagada" &&
              status !== "cancelado" &&
              status !== "cancelada"
            ) {
              const tNum = Number(ord.mesa ?? ord.tableNumber);
              if (tNum) {
                occupied.push(tNum);
                occMap[tNum] = {
                  id: ord.id,
                  estado: ord.estado || ord.orderStatus || "En preparación",
                };
              }
            }
          });

          setOccupiedTables(occupied);
          setOccupiedTablesMap(occMap);
        }

        // 2. Cargar meseros desde la base de datos y autoseleccionar al usuario que inició sesión (Obs 1.8 / 2.4)
        const loggedUserName = String(profileData?.userName || "").trim();
        const loggedUserRole = String(
          profileData?.userType || profileData?.userRole || "Sesión actual"
        ).trim();
        const profileGroups = Array.isArray(profileData?.groups)
          ? profileData.groups.map((g) => String(g).trim().toLowerCase())
          : [];
        const isAdminUser =
          loggedUserRole.toLowerCase() === "administrador" ||
          profileGroups.includes("administrador");
        setCanEditTables(isAdminUser);

        let finalWaiters = [];

        if (Array.isArray(usersList) && usersList.length > 0) {
          const onlyWaiters = usersList.filter(
            (u) =>
              Boolean(u.isActive ?? u.is_active ?? true) &&
              ["mesero", "administrador", "cajero"].includes(
                String(u.userRole || u.userType || "").trim().toLowerCase()
              )
          );

          if (onlyWaiters.length > 0) {
            finalWaiters = onlyWaiters.map((u) => ({
              value: u.userName.trim(),
              label: `${u.userName.trim()} (${u.userRole || u.userType || "Mesero"})`,
            }));
          }
        }

        if (
          loggedUserName &&
          !finalWaiters.some((w) => w.value === loggedUserName)
        ) {
          finalWaiters = [
            {
              value: loggedUserName,
              label: `${loggedUserName} (${loggedUserRole})`,
            },
            ...finalWaiters,
          ];
        }

        setWaiterOptions(finalWaiters);
        if (loggedUserName) {
          setWaiterId(loggedUserName);
        } else {
          setWaiterId(finalWaiters[0]?.value || "");
        }

        // 3. Cargar platillos
        if (Array.isArray(dishesList) && dishesList.length > 0) {
          const activeDishes = dishesList
            .filter((d) => d.activo ?? d.isActive ?? true)
            .map((d, idx) => {
              const name = d.nombre || d.dishName || `Platillo ${idx + 1}`;
              const category = normalizeCategoryLabel(
                d.categoria || d.dishCategory || "Platos Fuertes"
              );
              const price = Number(d.precio ?? d.dishPrice ?? 0);
              const stock = Number(d.effectiveStock ?? d.stock ?? d.dishStock ?? 0);
              return {
                id: d.id ?? idx + 1,
                name,
                category,
                price,
                stock,
                inventoryName: d.inventoryName || null,
                description: d.descripcion || d.dishDescription || "",
                image: resolveDishImage({
                  id: d.id,
                  nombre: name,
                  categoria: category,
                  dishImageUrl: d.dishImageUrl || d.imagen,
                }),
              };
            });
          setCatalogDishes(activeDishes);
        } else {
          setCatalogDishes(
            PLATILLOS.map((p) => ({
              id: p.id,
              name: p.label,
              category: p.category,
              price: p.price,
              description: "",
              image: resolveDishImage({
                id: p.id,
                nombre: p.label,
                categoria: p.category,
              }),
            }))
          );
        }
      })
      .finally(() => {
        if (mounted) setLoadingCatalog(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  // Filtrado en vivo por búsqueda y por categoría
  const filteredDishes = useMemo(() => {
    return catalogDishes.filter((dish) => {
      const matchesCat =
        selectedCategory === "Todo el Menú" ||
        dish.category.toLowerCase() === selectedCategory.toLowerCase();

      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        dish.name.toLowerCase().includes(q) ||
        dish.category.toLowerCase().includes(q) ||
        dish.description.toLowerCase().includes(q);

      return matchesCat && matchesSearch;
    });
  }, [catalogDishes, selectedCategory, searchQuery]);

  // Funciones del carrito POS con validación estricta de mesa y stock
  const handleAddDish = (dish) => {
    if (!selectedTable) {
      setShowTablePicker(true);
      setMobileStep("table");
      showUserErrorAlert({
        title: "Primero selecciona una mesa",
        text: "Elige una mesa libre en el plano antes de agregar platillos a la comanda.",
      });
      return;
    }

    const availableStock = Number(dish.stock ?? 0);
    if (availableStock <= 0) {
      showUserErrorAlert({
        title: "Platillo agotado",
        text: `No hay stock disponible de "${dish.name}" en cocina o inventario.`,
      });
      return;
    }

    const currentQty = getCartQty(dish.name);
    if (currentQty + 1 > availableStock) {
      showUserErrorAlert({
        title: "Stock insuficiente",
        text: `Solo quedan ${availableStock} unidad(es) disponibles de "${dish.name}".`,
      });
      return;
    }

    setCart((prev) => {
      const existing = prev.find((item) => item.name === dish.name);
      if (existing) {
        return prev.map((item) =>
          item.name === dish.name
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [
        ...prev,
        {
          id: dish.id,
          name: dish.name,
          price: dish.price,
          stock: availableStock,
          image: dish.image,
          quantity: 1,
          note: "",
        },
      ];
    });
  };

  const handleRemoveItem = async (dishName) => {
    const result = await showConfirmDeleteAlert({
      title: "¿Quitar platillo de la comanda?",
      text: `¿Estás seguro de eliminar "${dishName}" de la orden actual?`,
      confirmButtonText: "Sí, quitar",
      cancelButtonText: "No, conservar",
    });

    if (!result.isConfirmed) return;
    setCart((prev) => prev.filter((item) => item.name !== dishName));
  };

  const handleUpdateQty = async (dishName, delta) => {
    const currentQty = getCartQty(dishName);

    if (delta < 0 && currentQty + delta <= 0) {
      await handleRemoveItem(dishName);
      return;
    }

    if (delta > 0) {
      const catalogItem = catalogDishes.find((d) => d.name === dishName);
      const maxStock = Number(catalogItem?.stock ?? 0);
      if (catalogItem && currentQty + delta > maxStock) {
        showUserErrorAlert({
          title: "Stock insuficiente",
          text: `Solo hay ${maxStock} unidad(es) disponibles de "${dishName}". No puedes agregar más de lo que existe en stock.`,
        });
        return;
      }
    }

    setCart((prev) =>
      prev
        .map((item) =>
          item.name === dishName
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleItemNoteChange = (dishName, note) => {
    setCart((prev) =>
      prev.map((item) =>
        item.name === dishName ? { ...item, note } : item
      )
    );
  };

  const getCartQty = (dishName) => {
    const found = cart.find((item) => item.name === dishName);
    return found ? found.quantity : 0;
  };

  // Totales de la comanda para información del mesero y cocina
  const totalUnits = useMemo(
    () => cart.reduce((acc, item) => acc + item.quantity, 0),
    [cart]
  );

  const subtotalAmount = useMemo(
    () => cart.reduce((acc, item) => acc + item.price * item.quantity, 0),
    [cart]
  );

  const taxRate = Math.max(0, Number(restaurantSettings?.taxRate ?? 8));
  const taxIncluded = useMemo(
    () => Math.round(subtotalAmount * (taxRate / 100)),
    [subtotalAmount, taxRate]
  );

  const handleConfirmOrder = async (e) => {
    e.preventDefault();

    if (!selectedTable) {
      setShowTablePicker(true);
      setMobileStep("table");
      await showUserErrorAlert({
        title: "Selecciona una mesa",
        text: "Primero elige en el plano qué mesa vas a atender antes de enviar la comanda a cocina.",
      });
      return;
    }

    if (!waiterId) {
      await showUserErrorAlert({
        title: "Selecciona el mesero",
        text: "Por favor indica el mesero responsable de atender la mesa.",
      });
      return;
    }

    if (cart.length === 0) {
      await showUserErrorAlert({
        title: "Comanda vacía",
        text: "Toca al menos un platillo del catálogo para enviarlo a cocina.",
      });
      return;
    }

    // 🔒 Doble verificación de mesa ocupada antes de guardar
    if (occupiedTables.includes(Number(selectedTable))) {
      await showUserErrorAlert({
        title: "Mesa Ocupada",
        text: `La Mesa ${selectedTableLabel} ya tiene una comanda activa y no puede recibir una nueva orden hasta que esté Pagada.`,
      });
      return;
    }

    setSubmitting(true);

    try {
      const formattedDishes = cart
        .map((item) => `${item.quantity}x ${item.name}`)
        .join(", ");

      const itemNotes = cart
        .filter((item) => item.note && item.note.trim() !== "")
        .map((item) => `${item.name}: ${item.note.trim()}`)
        .join(" | ");

      const metadataPrefix = `[${serviceType} | Mesa ${selectedTableLabel} | Total: $${subtotalAmount.toLocaleString(
        "es-CO"
      )}]`;

      const combinedObservations = [
        metadataPrefix,
        itemNotes,
        generalNotes.trim(),
      ]
        .filter(Boolean)
        .join(" — ");

      // Toda orden tomada por el mesero nace en estado "En preparación" para cocina
      await createOrder({
        tableNumber: Number(selectedTable),
        waiterId,
        dishId: formattedDishes,
        quantity: totalUnits,
        estado: "En preparación",
        observations: combinedObservations,
        isActive: true,
      });

      await showSuccessAlert({
        title: "¡Comanda en preparación!",
        text: `Mesa ${selectedTableLabel} enviada a cocina (${totalUnits} platillos). El cajero podrá cobrarla al finalizar el servicio.`,
        timer: 2200,
      });

      navigate("/dashboard/orderList");
    } catch (error) {
      console.error("Error al registrar orden:", error);
      await showUserErrorAlert({
        title: "Error al crear la orden",
        text: error.message || "No se pudo registrar la comanda.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async () => {
    const result = await showCancelAlert({
      title: "¿Deseas cancelar la comanda?",
      text: "Los platillos seleccionados en esta orden no se guardarán.",
    });

    if (result.isConfirmed) {
      navigate("/dashboard/orderList");
    }
  };

  return (
    <section className="w-full max-w-7xl mx-auto px-3 sm:px-6 pt-4 pb-24 lg:pb-10 space-y-4">
      {/* Barra superior compacta */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            size="sm"
            type="button"
            onClick={handleCancel}
            className="!w-auto flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Atrás
          </Button>
          <div>
            <h1 className="text-lg sm:text-2xl font-bold font-[var(--font-heading)] text-[var(--color-text-inverse)] leading-tight">
              Terminal POS — Toma de Pedido
            </h1>
            <p className="text-caption sm:text-small text-[var(--color-text-muted)]">
              Selecciona la mesa, agrega los platillos y envía la comanda a cocina
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowTablePicker((prev) => !prev)}
          className="hidden lg:inline-flex items-center gap-2 min-h-[48px] px-4 py-2 rounded-2xl bg-[var(--color-background-inverse)] border border-[var(--color-brand)] text-[var(--color-brand)] font-semibold text-small shadow-lg hover:bg-[var(--color-brand)] hover:text-[var(--color-background-inverse)] transition cursor-pointer"
        >
          <LayoutGrid className="w-4 h-4" />
          Mesa actual: {selectedTableLabel} (
          {showTablePicker ? "Ocultar mapa" : "Ver mapa de mesas"})
        </button>
      </div>

      {/* Navegación por pasos SOLO en Móvil / Tablet vertical (< lg) para cero scroll */}
      <div className="lg:hidden grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-[var(--color-background-inverse)] border border-[var(--color-brand)]/40 shadow-lg">
        <button
          type="button"
          onClick={() => setMobileStep("table")}
          className={`min-h-[48px] px-2 py-2 rounded-xl text-caption font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
            mobileStep === "table"
              ? "bg-[var(--color-brand)] text-[var(--color-text-primary)] shadow"
              : "text-[var(--color-text-muted)] hover:text-[var(--color-text-inverse)]"
          }`}
        >
          <LayoutGrid className="w-4 h-4 shrink-0" />
          <span className="truncate">
            {selectedTable ? `1. Mesa ${selectedTableLabel}` : "1. Elegir Mesa"}
          </span>
        </button>

        <button
          type="button"
          disabled={!selectedTable}
          onClick={() => {
            if (!selectedTable) return;
            setMobileStep("menu");
          }}
          className={`min-h-[48px] px-2 py-2 rounded-xl text-caption font-bold flex items-center justify-center gap-1.5 transition ${
            mobileStep === "menu"
              ? "bg-[var(--color-brand)] text-[var(--color-text-primary)] shadow cursor-pointer"
              : !selectedTable
              ? "text-[var(--color-text-muted)]/45 cursor-not-allowed"
              : "text-[var(--color-text-muted)] hover:text-[var(--color-text-inverse)] cursor-pointer"
          }`}
        >
          <Utensils className="w-4 h-4 shrink-0" />
          <span>2. Carta</span>
        </button>

        <button
          type="button"
          disabled={!selectedTable || totalUnits === 0}
          onClick={() => {
            if (!selectedTable || totalUnits === 0) return;
            setMobileStep("cart");
          }}
          className={`min-h-[48px] px-2 py-2 rounded-xl text-caption font-bold flex items-center justify-center gap-1.5 transition ${
            mobileStep === "cart"
              ? "bg-[var(--color-brand)] text-[var(--color-text-primary)] shadow cursor-pointer"
              : !selectedTable || totalUnits === 0
              ? "text-[var(--color-text-muted)]/45 cursor-not-allowed"
              : "text-[var(--color-text-muted)] hover:text-[var(--color-text-inverse)] cursor-pointer"
          }`}
        >
          <ClipboardList className="w-4 h-4 shrink-0" />
          <span>3. Comanda</span>
          {totalUnits > 0 && (
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                mobileStep === "cart"
                  ? "bg-black/20 text-[var(--color-text-primary)]"
                  : "bg-[var(--color-brand)] text-[var(--color-text-primary)]"
              }`}
            >
              {totalUnits}
            </span>
          )}
        </button>
      </div>

      {/* Mapa 2D / Tarjetas de Pisos y Mesas (Desktop: según showTablePicker | Móvil: en Paso 1) */}
      <div
        className={`${
          mobileStep === "table" ? "block" : "hidden"
        } ${showTablePicker ? "lg:block" : "lg:hidden"}`}
      >
        <div className="bg-[var(--color-background-inverse)] rounded-3xl border border-[var(--color-brand)]/60 p-3.5 sm:p-4 shadow-xl space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-caption uppercase tracking-wider font-bold text-[var(--color-brand)] font-[var(--font-heading)]">
              1. Selecciona la Mesa ({selectedTableLabel})
            </span>
            <div className="flex items-center gap-3 flex-wrap">
              <span className="text-caption text-[var(--color-text-muted)]">
                Toca una mesa libre para asignarla a la comanda
              </span>
              {canEditTables && (
                <button
                  type="button"
                  onClick={() => navigate("/dashboard/tables")}
                  className="text-caption font-bold text-[var(--color-brand)] hover:underline cursor-pointer"
                >
                  Gestionar mesas y pisos →
                </button>
              )}
            </div>
          </div>

          <TableFloorMap
            floors={floors}
            tables={restaurantTables}
            selectedTableNumber={selectedTable}
            occupiedTables={occupiedTablesMap}
            canEditLayout={false}
            onSelectTable={(tbl, occInfo) => {
              if (occInfo) {
                showUserErrorAlert({
                  title: `Mesa ${tbl.displayName || tbl.tableCode} Ocupada`,
                  text: `Esta mesa ya tiene la orden activa #${occInfo.id} (${occInfo.estado}). Debe cobrarse en caja antes de asignarle un nuevo pedido.`,
                });
                return;
              }
              setSelectedTable(Number(tbl.tableNumber));
            }}
            onFloorsAndTablesChange={(nextFloors, nextTables) => {
              setFloors(nextFloors);
              setRestaurantTables(nextTables);
            }}
          />

          {/* Confirmación explícita de mesa en móvil/tablet (< lg) para evitar saltos por error */}
          <div className="lg:hidden pt-2 border-t border-[var(--color-border)]/40">
            {selectedTable ? (
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => setMobileStep("menu")}
                className="w-full"
              >
                <span>Confirmar Mesa {selectedTableLabel} e ir a la Carta</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            ) : (
              <p className="text-center text-caption text-[var(--color-text-muted)] py-2">
                Toca una mesa libre en el plano para seleccionarla y continuar
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Grid Principal POS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* ==================== IZQUIERDA: CATÁLOGO DE PLATILLOS ==================== */}
        <div
          className={`${
            mobileStep === "menu" ? "block" : "hidden"
          } lg:block lg:col-span-8 bg-[var(--color-background-inverse)] rounded-3xl border border-[var(--color-brand)]/50 p-3.5 sm:p-4 shadow-2xl space-y-3.5`}
        >
          <div className="space-y-3">
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[200px] min-h-[48px] flex items-center">
                <Search className="w-5 h-5 text-[var(--color-brand)] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar platillo, entrada, bebida o postre..."
                  className="w-full h-12 bg-[var(--color-surface-dark)] border border-[var(--color-border)] text-[var(--color-text-inverse)] placeholder:text-[var(--color-text-muted)] rounded-2xl pl-11 pr-4 text-medium focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)] transition"
                />
              </div>

              {/* Selector de densidad de Cards en Tablet (3 o 4 por fila) */}
              <div
                className="inline-flex items-center bg-[var(--color-surface-dark)] p-1 rounded-2xl border border-[var(--color-border)] shrink-0"
                title="Elegir cantidad de tarjetas por fila en tablet"
              >
                <span className="px-2.5 text-caption text-[var(--color-text-muted)] hidden sm:inline-flex items-center gap-1">
                  <LayoutGrid className="w-3.5 h-3.5 text-[var(--color-brand)]" />
                  Vista:
                </span>
                {[3, 4].map((cols) => {
                  const active = tabletCols === cols;
                  return (
                    <button
                      key={cols}
                      type="button"
                      onClick={() => setTabletCols(cols)}
                      className={`min-h-[40px] px-3 py-1.5 rounded-xl text-caption font-bold transition cursor-pointer ${
                        active
                          ? "bg-[var(--color-brand)] text-[var(--color-text-primary)] shadow"
                          : "text-[var(--color-text-muted)] hover:text-[var(--color-text-inverse)]"
                      }`}
                    >
                      {cols} cards
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
              {categories.map((category) => {
                const active = selectedCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setSelectedCategory(category)}
                    className={`min-h-[44px] px-3.5 py-1.5 rounded-full text-small sm:text-medium font-semibold whitespace-nowrap border transition cursor-pointer ${
                      active
                        ? "bg-[var(--color-brand)] text-[var(--color-text-primary)] border-[var(--color-brand)] shadow-md"
                        : "bg-[var(--color-surface-dark)] text-[var(--color-text-inverse)] border-[var(--color-border)] hover:border-[var(--color-brand)]/50"
                    }`}
                  >
                    {category}
                  </button>
                );
              })}
            </div>
          </div>

          {loadingCatalog ? (
            <div className="py-12 text-center text-[var(--color-text-muted)]">
              Cargando menú gastronómico en vivo...
            </div>
          ) : filteredDishes.length === 0 ? (
            <div className="py-12 text-center text-[var(--color-text-muted)]">
              No se encontraron platillos con ese filtro.
            </div>
          ) : (
            <div
              className={`grid grid-cols-2 ${
                tabletCols === 4
                  ? "sm:grid-cols-4 md:grid-cols-4 lg:grid-cols-4"
                  : "sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-3"
              } gap-2 sm:gap-2.5 max-h-[680px] overflow-y-auto pr-1`}
            >
              {filteredDishes.map((dish) => {
                const qtyInCart = getCartQty(dish.name);
                const statusBadge =
                  dish.stock <= 0
                    ? { label: "Agotado (0)", tone: "error" }
                    : qtyInCart > 0
                    ? { label: `${qtyInCart}x`, tone: "brand" }
                    : { label: `Stock: ${dish.stock}`, tone: "neutral" };

                return (
                  <Card
                    key={dish.id}
                    surface="dark"
                    compact={true}
                    imageHeightClass={
                      tabletCols === 4 ? "h-20 sm:h-24" : "h-24 sm:h-28"
                    }
                    highlighted={qtyInCart > 0}
                    title={dish.name}
                    imageUrl={dish.image}
                    price={dish.price}
                    categoryBadge={dish.category}
                    statusBadge={statusBadge}
                    metaRight={`Disp: ${dish.stock}`}
                  >
                    {qtyInCart === 0 ? (
                      <button
                        type="button"
                        onClick={() => handleAddDish(dish)}
                        className={`w-full min-h-[44px] px-2 rounded-xl border font-bold text-caption sm:text-small flex items-center justify-center gap-1.5 transition cursor-pointer ${
                          dish.stock <= 0
                            ? "bg-[var(--color-error)]/10 text-[var(--color-error)] border-[var(--color-error)]/40 hover:bg-[var(--color-error)]/20"
                            : "bg-[var(--color-brand)]/15 hover:bg-[var(--color-brand)] text-[var(--color-brand)] hover:text-[var(--color-text-primary)] border-[var(--color-brand)]/40"
                        }`}
                      >
                        <Plus className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">
                          {dish.stock <= 0 ? "Agotado" : "Agregar"}
                        </span>
                      </button>
                    ) : (
                      <div className="flex items-center justify-between gap-1 bg-[var(--color-background-inverse)] rounded-xl p-1 border border-[var(--color-brand)]/50">
                        <button
                          type="button"
                          onClick={() => handleUpdateQty(dish.name, -1)}
                          className="min-w-[40px] min-h-[40px] rounded-lg bg-[var(--color-surface-dark)] hover:bg-[var(--color-error)]/20 text-[var(--color-text-inverse)] flex items-center justify-center transition cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="font-bold text-medium text-[var(--color-brand)]">
                          {qtyInCart}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleUpdateQty(dish.name, 1)}
                          className="min-w-[40px] min-h-[40px] rounded-lg bg-[var(--color-brand)] text-[var(--color-text-primary)] flex items-center justify-center transition cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* ==================== DERECHA: COMANDA ACTUAL (MESERO ➔ COCINA) ==================== */}
        <form
          onSubmit={handleConfirmOrder}
          className={`${
            mobileStep === "cart" ? "flex" : "hidden"
          } lg:flex lg:col-span-4 bg-[var(--color-background-inverse)] rounded-3xl border border-[var(--color-brand)] p-4 shadow-2xl flex-col gap-3 lg:sticky lg:top-24`}
        >
          {/* Cabecera compacta unificada: Título + Iconos de Servicio en la mitad + Mesa # */}
          <div className="bg-[var(--color-surface-dark)] rounded-2xl p-3 border border-[var(--color-border)]/80 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-base font-bold font-[var(--font-heading)] text-[var(--color-text-inverse)] leading-tight">
                  Comanda Actual
                </h2>
                <p className="text-caption text-[var(--color-text-muted)]">
                  Estado: <strong className="text-[var(--color-brand)]">En preparación</strong>
                </p>
              </div>

              {/* Iconos de modalidad (En Sala / Para Llevar / Domicilio) en la mitad */}
              <div className="inline-flex items-center gap-1 bg-[var(--color-background-inverse)] p-1 rounded-xl border border-[var(--color-border)]">
                {TIPOS_SERVICIO.map((tipo) => {
                  const active = serviceType === tipo.value;
                  const ServiceIcon =
                    tipo.value === "Para Llevar"
                      ? ShoppingBag
                      : tipo.value === "Domicilio"
                      ? Bike
                      : Utensils;
                  const shortLabel =
                    tipo.value === "En Sala"
                      ? "Sala"
                      : tipo.value === "Para Llevar"
                      ? "Llevar"
                      : "Domic.";
                  return (
                    <button
                      key={tipo.value}
                      type="button"
                      onClick={() => setServiceType(tipo.value)}
                      title={tipo.label}
                      className={`min-h-[38px] px-2.5 py-1 rounded-lg text-caption font-bold inline-flex items-center gap-1 transition cursor-pointer ${
                        active
                          ? "bg-[var(--color-brand)] text-[var(--color-text-primary)] shadow"
                          : "text-[var(--color-text-muted)] hover:text-[var(--color-text-inverse)]"
                      }`}
                    >
                      <ServiceIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>{shortLabel}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setShowTablePicker((prev) => !prev)}
                className="px-2.5 py-1 rounded-full text-caption font-bold bg-[var(--color-brand)]/15 text-[var(--color-brand)] border border-[var(--color-brand)]/40 hover:bg-[var(--color-brand)]/25 transition cursor-pointer shrink-0"
              >
                Mesa {selectedTableLabel}
              </button>
            </div>

            {/* Mesero encargado unificado en una sola fila compacta */}
            <div className="flex items-center gap-2 pt-2 border-t border-[var(--color-border)]/50">
              <span className="text-caption text-[var(--color-text-muted)] inline-flex items-center gap-1 font-medium shrink-0">
                <UserCheck className="w-3.5 h-3.5 text-[var(--color-brand)]" />
                Mesero:
              </span>

              <div className="relative flex-1 flex items-center min-w-0">
                <select
                  value={waiterId}
                  onChange={(e) => setWaiterId(e.target.value)}
                  style={{
                    WebkitAppearance: "none",
                    MozAppearance: "none",
                    appearance: "none",
                  }}
                  className="w-full min-h-[40px] bg-[var(--color-background-inverse)] border border-[var(--color-border)] text-[var(--color-text-inverse)] rounded-xl pl-3 pr-8 py-1.5 text-small font-medium appearance-none whitespace-nowrap truncate cursor-pointer focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]"
                >
                  <option value="">Selecciona el mesero...</option>
                  {waiterOptions.map((w) => (
                    <option key={w.value} value={w.value}>
                      {w.label}
                    </option>
                  ))}
                </select>
                <div className="pointer-events-none absolute right-2.5 flex items-center justify-center text-[var(--color-brand)]">
                  <svg
                    className="w-3.5 h-3.5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2.5}
                      d="M19 9l-7 7-7-7"
                    />
                  </svg>
                </div>
              </div>
            </div>
          </div>

          {/* Lista de Platillos en el Carrito */}
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {cart.length === 0 ? (
              <div className="py-8 px-4 text-center rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface-dark)]/40 space-y-2">
                <Utensils className="w-8 h-8 text-[var(--color-brand)]/60 mx-auto" />
                <p className="text-medium font-medium text-[var(--color-text-inverse)]">
                  Aún no hay platillos en la comanda
                </p>
                <p className="text-medium text-[var(--color-text-muted)]">
                  Toca cualquier platillo del catálogo izquierdo para agregarlo a la Mesa {selectedTableLabel}.
                </p>
              </div>
            ) : (
              cart.map((item) => (
                <div
                  key={item.name}
                  className="rounded-2xl bg-[var(--color-surface-dark)] border border-[var(--color-border)]/80 p-3 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={item.image}
                        alt={item.name}
                        className="w-12 h-12 rounded-xl object-cover border border-[var(--color-brand)]/40 shrink-0"
                      />
                      <div className="min-w-0">
                        <h4 className="text-medium font-bold text-[var(--color-text-inverse)] truncate">
                          {item.name}
                        </h4>
                        <p className="text-medium text-[var(--color-text-muted)]">
                          ${item.price.toLocaleString("es-CO")} c/u
                        </p>
                        {item.note && (
                          <p className="text-caption text-[var(--color-brand)] italic mt-0.5">
                            Nota: {item.note}
                          </p>
                        )}
                      </div>
                    </div>

                    <span className="text-medium font-bold text-[var(--color-brand)] shrink-0">
                      ${(item.price * item.quantity).toLocaleString("es-CO")}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-4 pt-1">
                    <div className="flex items-center gap-4 bg-[var(--color-background-inverse)] rounded-xl p-1 border border-[var(--color-border)]">
                      <button
                        type="button"
                        onClick={() => handleUpdateQty(item.name, -1)}
                        className="min-w-[48px] min-h-[48px] rounded-lg bg-[var(--color-surface-dark)] hover:bg-white/10 text-[var(--color-text-inverse)] flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="w-6 text-center font-bold text-medium text-[var(--color-text-inverse)]">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleUpdateQty(item.name, 1)}
                        className="min-w-[48px] min-h-[48px] rounded-lg bg-[var(--color-brand)] text-[var(--color-text-primary)] flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() =>
                          setEditingNoteId(
                            editingNoteId === item.name ? null : item.name
                          )
                        }
                        title="Agregar nota para cocina en este plato"
                        className="min-w-[48px] min-h-[48px] rounded-xl bg-[var(--color-background-inverse)] border border-[var(--color-border)] hover:border-[var(--color-brand)] text-[var(--color-brand)] flex items-center justify-center cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(item.name)}
                        title="Eliminar platillo de la comanda"
                        className="min-w-[48px] min-h-[48px] rounded-xl bg-[var(--color-error)]/15 border border-[var(--color-error)]/30 hover:bg-[var(--color-error)]/25 text-[var(--color-error)] flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {editingNoteId === item.name && (
                    <input
                      type="text"
                      value={item.note}
                      onChange={(e) =>
                        handleItemNoteChange(item.name, e.target.value)
                      }
                      placeholder="Ej: Sin cebolla, término 3/4, salsa aparte..."
                      className="w-full min-h-[48px] bg-[var(--color-background-inverse)] border border-[var(--color-brand)]/50 rounded-xl px-3 py-2 text-medium text-[var(--color-text-inverse)] focus:outline-none"
                    />
                  )}
                </div>
              ))
            )}
          </div>

          {/* Observaciones generales para Cocina */}
          <div>
            <input
              type="text"
              value={generalNotes}
              onChange={(e) => setGeneralNotes(e.target.value)}
              placeholder="Observación general para cocina (ej: Alergia a maní, servir entradas primero...)"
              className="w-full min-h-[48px] bg-[var(--color-surface-dark)] border border-[var(--color-border)] text-[var(--color-text-inverse)] placeholder:text-[var(--color-text-muted)] rounded-xl px-3.5 py-2.5 text-medium focus:outline-none focus:ring-2 focus:ring-[var(--color-brand)]"
            />
          </div>

          {/* Resumen de Cuenta para cuando pase a Caja */}
          <div className="bg-[var(--color-surface-dark)] rounded-2xl p-4 border border-[var(--color-border)] space-y-2">
            <div className="flex items-center justify-between text-medium text-[var(--color-text-muted)]">
              <span>{`Subtotal (${totalUnits} platillos)`}</span>
              <span>
                {`$${(subtotalAmount - taxIncluded).toLocaleString("es-CO")}`}
              </span>
            </div>
            {taxRate > 0 && (
              <div className="flex items-center justify-between text-medium text-[var(--color-text-muted)]">
                <span>
                  {restaurantSettings?.taxLabel || "Impoconsumo"} ({taxRate}% incl.)
                </span>
                <span>{`$${taxIncluded.toLocaleString("es-CO")}`}</span>
              </div>
            )}
            <div className="pt-2 border-t border-[var(--color-border)] flex items-baseline justify-between">
              <span className="text-sm font-bold text-[var(--color-text-inverse)]">
                {`Total Cuenta Mesa ${selectedTableLabel}`}
              </span>
              <span className="text-2xl font-extrabold font-[var(--font-heading)] text-[var(--color-brand)]">
                {`$${subtotalAmount.toLocaleString("es-CO")}`}
              </span>
            </div>
          </div>
          
          {/* Botones de Acción (gap-4 = 16px entre botones, pt-6 = 24px desde el resumen) */}
          <div className="flex flex-col gap-4 pt-6">
            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={submitting}
              className="w-full !py-3.5 text-base font-bold shadow-xl"
            >
              <ChefHat className="w-5 h-5" />
              {submitting
                ? "Enviando a cocina..."
                : `Enviar a Cocina — $${subtotalAmount.toLocaleString("es-CO")}`}
            </Button>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleCancel}
              disabled={submitting}
              className="w-full"
            >
              Cancelar comanda
            </Button>
          </div>
        </form>
      </div>

      {/* Barra inferior acoplada de ancho completo en móvil/tablet (< lg) cuando hay platillos en el Paso 2 */}
      {mobileStep === "menu" && selectedTable && totalUnits > 0 && (
        <div className="lg:hidden fixed bottom-[72px] md:bottom-0 inset-x-0 z-30 bg-[var(--color-background-inverse)]/95 backdrop-blur-md border-t-2 border-[var(--color-brand)] px-4 py-3 shadow-[0_-10px_30px_rgba(0,0,0,0.45)]">
          <div className="max-w-3xl mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <span className="min-w-[40px] h-10 px-2.5 rounded-xl bg-[var(--color-brand)]/15 border border-[var(--color-brand)]/50 text-[var(--color-brand)] text-base font-extrabold flex items-center justify-center shrink-0">
                {totalUnits}
              </span>
              <div className="min-w-0 leading-tight">
                <p className="text-caption font-semibold text-[var(--color-text-muted)] truncate">
                  Mesa {selectedTableLabel} • {totalUnits} platillo(s)
                </p>
                <p className="text-lg font-extrabold font-[var(--font-heading)] text-[var(--color-brand)]">
                  ${subtotalAmount.toLocaleString("es-CO")}
                </p>
              </div>
            </div>

            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => setMobileStep("cart")}
              className="!w-auto px-5 shrink-0 font-bold"
            >
              <span>Ver Comanda</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}