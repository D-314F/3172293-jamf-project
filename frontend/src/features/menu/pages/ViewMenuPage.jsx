import { useState, useEffect, useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  UtensilsCrossed,
  Sparkles,
  Search,
  Tag,
  PackageCheck,
  ChefHat,
  Info,
  WifiOff,
  RefreshCw,
} from "lucide-react";
import { Button, Card, Modal } from "@/shared";
import { getDishes } from "@/features/dishes/services/dishServices";
import { hasPermission } from "@/features/permissions/services/permissionServices";
import {
  resolveDishImage,
  normalizeCategoryLabel,
  formatCopPrice,
} from "@/features/dishes/utils/dishImages";

const CATEGORIES = [
  "Todas",
  "Entradas",
  "Platos Fuertes",
  "Ensaladas",
  "Postres",
  "Bebidas",
];

export default function ViewMenuPage() {
  const navigate = useNavigate();
  const { id: routeDishId } = useParams();
  const [dishes, setDishes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);
  const [activeCategory, setActiveCategory] = useState("Todas");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDish, setSelectedDish] = useState(null);
  const [canCreateOrder, setCanCreateOrder] = useState(false);

  const handleCloseModal = () => {
    setSelectedDish(null);
    if (routeDishId) {
      navigate("/dashboard/menu", { replace: true });
    }
  };

  const handleRetryLoad = () => {
    setLoading(true);
    setLoadError("");
    setReloadTick((prev) => prev + 1);
  };

  useEffect(() => {
    let isMounted = true;

    const fetchMenu = async () => {
      try {
        const [data, createOrderPerm] = await Promise.all([
          getDishes(),
          hasPermission("create_orders").catch(() => false),
        ]);

        if (!isMounted) return;

        // Deduplicación defensiva por nombre normalizado y filtro de platillos activos
        const seenNames = new Set();
        const uniqueActiveDishes = (Array.isArray(data) ? data : []).filter(
          (d) => {
            if (d.isActive === false || d.status === "Deshabilitado") return false;
            const key = String(d.dishName || d.nombre || d.id || "")
              .trim()
              .toLowerCase();
            if (!key || seenNames.has(key)) return false;
            seenNames.add(key);
            return true;
          }
        );

        setDishes(uniqueActiveDishes);
        setCanCreateOrder(Boolean(createOrderPerm));
        setLoadError("");
      } catch (err) {
        if (!isMounted) return;
        console.error("Error al cargar el menú:", err);
        setDishes([]);
        setLoadError(
          err.message ||
            "No pudimos conectar con el servidor del menú. Verifica la conexión o intenta nuevamente."
        );
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchMenu();
    return () => {
      isMounted = false;
    };
  }, [reloadTick]);

  const activeDish = useMemo(() => {
    if (selectedDish) return selectedDish;
    if (!routeDishId || dishes.length === 0) return null;
    return dishes.find((d) => String(d.id) === String(routeDishId)) || null;
  }, [selectedDish, routeDishId, dishes]);

  const filteredItems = useMemo(() => {
    return dishes.filter((item) => {
      const categoryLabel = normalizeCategoryLabel(item.category || item.dishCategory);
      const matchesCategory =
        activeCategory === "Todas" || categoryLabel === activeCategory;

      const name = (item.dishName || item.nombre || "").toLowerCase();
      const desc = (item.description || item.descripcion || "").toLowerCase();
      const q = searchQuery.toLowerCase().trim();

      const matchesSearch = !q || name.includes(q) || desc.includes(q);
      return matchesCategory && matchesSearch;
    });
  }, [dishes, activeCategory, searchQuery]);

  const selectedDishMeta = useMemo(() => {
    if (!activeDish) return null;
    const categoryLabel = normalizeCategoryLabel(
      activeDish.category || activeDish.dishCategory
    );
    const stock = Number(
      activeDish.effectiveStock ??
        activeDish.stock ??
        activeDish.dishStock ??
        0
    );
    return {
      name: activeDish.dishName || activeDish.nombre || "Platillo",
      description:
        activeDish.description ||
        activeDish.descripcion ||
        "Preparación artesanal elaborada al momento por nuestra cocina.",
      categoryLabel,
      stock,
      priceFormatted: formatCopPrice(activeDish.price),
      imageUrl: resolveDishImage(activeDish),
      inventoryName: activeDish.inventoryName || null,
    };
  }, [activeDish]);

  return (
    <div className="min-h-screen w-full px-4 sm:px-6 lg:px-10 py-6 sm:py-8">
      <div className="max-w-7xl mx-auto flex flex-col gap-4">
        {/* Cabecera compacta y simétrica */}
        <div className="bg-[var(--color-background-inverse)] border border-[var(--color-brand)]/30 rounded-3xl p-5 sm:p-6 shadow-xl flex flex-col gap-4">
          {/* Fila 1: Botón Volver + Título a la izquierda y Badge a la derecha */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[var(--color-border)]/15">
            <div className="flex items-center gap-4">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => navigate(-1)}
                className="!w-auto flex items-center gap-2"
              >
                <ArrowLeft className="w-4 h-4" />
                Volver
              </Button>

              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-[var(--color-text-inverse)] font-[var(--font-heading)] leading-tight">
                  Menú del Restaurante
                </h1>
                <p className="text-medium text-[var(--color-text-muted)]">
                  Toca cualquier platillo para consultar su descripción completa y disponibilidad en cocina
                </p>
              </div>
            </div>

            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--color-surface-dark)] border border-[var(--color-brand)]/30 text-[var(--color-brand)] text-medium font-semibold">
              <Sparkles className="w-4 h-4" />
              <span>{`${dishes.length} platillos disponibles`}</span>
            </div>
          </div>

          {/* Fila 2: Píldoras de Categorías (>= 48px táctil, gap-4 = 16px) + Buscador (60px área invisible) */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-4 overflow-x-auto pb-1 lg:pb-0">
              {CATEGORIES.map((category) => {
                const isActive = activeCategory === category;
                const count =
                  category === "Todas"
                    ? dishes.length
                    : dishes.filter(
                        (d) =>
                          normalizeCategoryLabel(d.category || d.dishCategory) ===
                          category
                      ).length;

                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setActiveCategory(category)}
                    className={`min-h-[48px] px-4 py-2 rounded-xl text-medium font-semibold transition-all cursor-pointer whitespace-nowrap flex items-center gap-2 ${
                      isActive
                        ? "bg-[var(--color-brand)] text-[var(--color-text-primary)] shadow-md"
                        : "bg-[var(--color-surface-dark)] text-[var(--color-text-muted)] hover:text-[var(--color-text-inverse)] border border-[var(--color-border)]/15"
                    }`}
                  >
                    <span>{category}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-small ${
                        isActive
                          ? "bg-black/15 text-[var(--color-text-primary)]"
                          : "bg-[var(--color-background-inverse)] text-[var(--color-text-muted)]"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Buscador rápido con área invisible recomendada de 60px */}
            <div className="relative w-full lg:w-72 shrink-0 min-h-[60px] flex items-center">
              <Search className="w-5 h-5 text-[var(--color-brand)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar platillo..."
                className="w-full h-12 min-h-[48px] pl-11 pr-4 rounded-xl bg-[var(--color-surface-dark)] text-[var(--color-text-inverse)] placeholder:text-[var(--color-text-muted)] text-medium border border-[var(--color-brand)]/30 focus:outline-none focus:border-[var(--color-brand)] transition-colors"
              />
            </div>
          </div>
        </div>

        {/* Grid de platillos */}
        {loading ? (
          <div className="bg-[var(--color-background-inverse)] border border-[var(--color-brand)]/20 rounded-3xl p-12 text-center text-[var(--color-text-muted)]">
            Cargando carta gastronómica...
          </div>
        ) : loadError ? (
          <div className="bg-[var(--color-background-inverse)] border border-[var(--color-brand-soft)]/40 rounded-3xl p-10 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--color-brand-soft)]/15 border border-[var(--color-brand-soft)]/40 flex items-center justify-center text-[var(--color-brand-soft)]">
              <WifiOff className="w-7 h-7" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <h2 className="text-lg font-bold font-[var(--font-heading)] text-[var(--color-text-inverse)]">
                No se pudo cargar el menú en este momento
              </h2>
              <p className="text-medium text-[var(--color-text-muted)]">
                {loadError}
              </p>
            </div>
            <div className="flex justify-center pt-2">
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={handleRetryLoad}
                className="!w-auto"
              >
                <RefreshCw className="w-4 h-4" />
                Reintentar conexión
              </Button>
            </div>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="bg-[var(--color-background-inverse)] border border-[var(--color-brand)]/20 rounded-3xl p-12 text-center text-[var(--color-text-muted)]">
            No se encontraron platillos en esta categoría.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {filteredItems.map((item) => {
              const categoryLabel = normalizeCategoryLabel(
                item.category || item.dishCategory
              );
              const stock = Number(
                item.effectiveStock ?? item.stock ?? item.dishStock ?? 0
              );
              return (
                <Card
                  key={item.id}
                  onClick={() => setSelectedDish(item)}
                  title={item.dishName}
                  description={item.description}
                  imageUrl={resolveDishImage(item)}
                  formattedPrice={formatCopPrice(item.price)}
                  categoryBadge={categoryLabel}
                  statusBadge={{
                    label: stock <= 0 ? "Agotado" : `${stock} disp.`,
                    tone: stock <= 0 ? "error" : "neutral",
                  }}
                  footerIcon={<UtensilsCrossed className="w-4 h-4" />}
                  className="hover:-translate-y-1"
                />
              );
            })}
          </div>
        )}
      </div>

      {/* Modal de Detalle Completo del Platillo (Vertical en mobile/tablet, Horizontal sin scroll en desktop) */}
      <Modal
        isOpen={Boolean(selectedDishMeta)}
        onClose={handleCloseModal}
        title={selectedDishMeta?.name || "Detalle del platillo"}
        className="!max-w-lg lg:!max-w-3xl"
      >
        {selectedDishMeta && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Columna Izquierda (en Desktop): Imagen principal en alta visibilidad */}
            <div className="lg:col-span-5 relative w-full h-56 sm:h-64 lg:h-auto lg:min-h-[320px] rounded-2xl overflow-hidden border border-[var(--color-brand)]/30 bg-[var(--color-surface-dark)]">
              <img
                src={selectedDishMeta.imageUrl}
                alt={selectedDishMeta.name}
                className="w-full h-full object-cover"
              />
              <span className="absolute top-3 left-3 px-3 py-1 rounded-full text-small font-semibold bg-[var(--color-background-inverse)]/90 text-[var(--color-brand)] border border-[var(--color-brand)]/40 backdrop-blur-sm">
                {selectedDishMeta.categoryLabel}
              </span>
              <span
                className={`absolute top-3 right-3 px-3 py-1 rounded-full text-small font-bold shadow ${
                  selectedDishMeta.stock <= 0
                    ? "bg-[var(--color-error)] text-[var(--color-text-on-solid)]"
                    : "bg-black/80 text-white backdrop-blur-sm"
                }`}
              >
                {selectedDishMeta.stock <= 0
                  ? "Agotado"
                  : `${selectedDishMeta.stock} porciones disp.`}
              </span>
            </div>

            {/* Columna Derecha (en Desktop): Precio, Descripción, Ficha y Acciones */}
            <div className="lg:col-span-7 flex flex-col justify-between gap-4">
              <div className="space-y-3.5">
                {/* Precio destacado y estado */}
                <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[var(--color-surface-dark)] border border-[var(--color-border)]/70">
                  <div>
                    <p className="text-caption uppercase tracking-wider text-[var(--color-text-muted)]">
                      Precio en carta (impoconsumo incl.)
                    </p>
                    <p className="text-2xl font-extrabold font-[var(--font-heading)] text-[var(--color-brand)]">
                      {selectedDishMeta.priceFormatted}
                    </p>
                  </div>
                  <span
                    className={`px-3 py-1.5 rounded-xl text-caption font-bold border ${
                      selectedDishMeta.stock > 0
                        ? "bg-[var(--color-success)]/15 text-[var(--color-success)] border-[var(--color-success)]/40"
                        : "bg-[var(--color-error)]/15 text-[var(--color-error)] border-[var(--color-error)]/40"
                    }`}
                  >
                    {selectedDishMeta.stock > 0 ? "Disponible ahora" : "Sin existencias"}
                  </span>
                </div>

                {/* Descripción completa sin recortes */}
                <div className="space-y-1.5">
                  <p className="text-small font-bold text-[var(--color-brand)] flex items-center gap-1.5">
                    <Info className="w-4 h-4" />
                    Descripción y preparación
                  </p>
                  <p className="text-medium text-[var(--color-text-inverse)]/90 leading-relaxed bg-[var(--color-surface-dark)]/60 p-3.5 rounded-2xl border border-[var(--color-border)]/50">
                    {selectedDishMeta.description}
                  </p>
                </div>

                {/* Ficha rápida de información */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-3 rounded-xl bg-[var(--color-surface-dark)] border border-[var(--color-border)]/50">
                    <p className="text-caption text-[var(--color-text-muted)] flex items-center gap-1">
                      <Tag className="w-3.5 h-3.5 text-[var(--color-brand)]" />
                      Categoría
                    </p>
                    <p className="text-small font-bold text-[var(--color-text-inverse)] mt-0.5">
                      {selectedDishMeta.categoryLabel}
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-[var(--color-surface-dark)] border border-[var(--color-border)]/50">
                    <p className="text-caption text-[var(--color-text-muted)] flex items-center gap-1">
                      <PackageCheck className="w-3.5 h-3.5 text-[var(--color-brand)]" />
                      Disponibilidad
                    </p>
                    <p className="text-small font-bold text-[var(--color-text-inverse)] mt-0.5">
                      {selectedDishMeta.stock > 0
                        ? `${selectedDishMeta.stock} unidades en cocina`
                        : "Temporalmente agotado"}
                    </p>
                  </div>

                  {selectedDishMeta.inventoryName && (
                    <div className="col-span-2 p-3 rounded-xl bg-[var(--color-surface-dark)] border border-[var(--color-border)]/50">
                      <p className="text-caption text-[var(--color-text-muted)] flex items-center gap-1">
                        <ChefHat className="w-3.5 h-3.5 text-[var(--color-brand)]" />
                        Ingrediente principal sincronizado
                      </p>
                      <p className="text-small font-bold text-[var(--color-text-inverse)] mt-0.5">
                        {selectedDishMeta.inventoryName}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Acciones del modal */}
              <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 pt-3 border-t border-[var(--color-border)]/40">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleCloseModal}
                  className="w-full sm:w-auto"
                >
                  Cerrar
                </Button>
                {canCreateOrder && selectedDishMeta.stock > 0 && (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setSelectedDish(null);
                      navigate("/dashboard/orders/create");
                    }}
                    className="w-full sm:w-auto"
                  >
                    <UtensilsCrossed className="w-4 h-4" />
                    Ir a tomar pedido
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
