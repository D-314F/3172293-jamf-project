// Reemplaza todo: frontend/src/shared/layouts/Navbar.jsx
import { useState, useEffect } from "react";
import {
  Menu,
  Users,
  BookOpen,
  UtensilsCrossed,
  Logs,
  Truck,
  Boxes,
  LogIn,
  LogOut,
  ShieldCheck,
  ChevronRight,
  ChevronDown,
  Settings,
  Sun,
  Moon,
  BadgeCheck,
  Home,
  LayoutGrid,
  X,
  ChefHat,
  Wallet,
  Store,
  Flame,
  ArrowRight,
  AlertTriangle,
} from "lucide-react";
import {
  Button,
  IconButton,
  Dropdown,
  DropdownTrigger,
  DropdownContent,
  DropdownItem,
  useTheme,
  resolveMediaUrl,
} from "@/shared";
import logo from "@/assets/images/1-logo.png";
import logo2 from "@/assets/images/2-logo.png";
import { Link, useNavigate, useLocation } from "react-router-dom";

import {
  showOpsAlert,
  showConfirmDeleteAlert,
} from "@/shared/services/alertService";
import { getMyEffectivePermissions } from "@/features/permissions/services/permissionServices";
import {
  getProfile,
  getUserInitials,
} from "@/features/auth/services/authService";
import UserProfileModal from "@/features/auth/components/UserProfileModal";
import { useRestaurantSettings } from "@/features/settings";
import { getTrendingDishes } from "@/features/dishes/services/dishServices";
import {
  resolveDishImage,
  normalizeCategoryLabel,
  formatCopPrice,
} from "@/features/dishes/utils/dishImages";

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const token = sessionStorage.getItem("token");
  const isAuthenticated = Boolean(token);
  const { theme, setTheme } = useTheme();
  const restaurantSettings = useRestaurantSettings();

  const [profile, setProfile] = useState(null);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState(null);
  const [failedBrandLogoUrl, setFailedBrandLogoUrl] = useState(null);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isDesktopMenuOpen, setIsDesktopMenuOpen] = useState(false);
  const [openSheetPath, setOpenSheetPath] = useState(null);
  const [trendingDishes, setTrendingDishes] = useState([]);
  const [trendingMeta, setTrendingMeta] = useState({
    paidOrdersAnalyzed: 0,
    activeKitchenOrders: 0,
    lowStockDishes: 0,
  });
  const [failedTrendImgs, setFailedTrendImgs] = useState({});

  const isMobileSheetOpen = openSheetPath === location.pathname;
  const setIsMobileSheetOpen = (valueOrUpdater) => {
    setOpenSheetPath((prevPath) => {
      const currentlyOpen = prevPath === location.pathname;
      const nextOpen =
        typeof valueOrUpdater === "function"
          ? valueOrUpdater(currentlyOpen)
          : valueOrUpdater;
      return nextOpen ? location.pathname : null;
    });
  };

  const [allowedModules, setAllowedModules] = useState({
    users: false,
    dishes: false,
    orders: false,
    providers: false,
    inventory: false,
    permissions: false,
  });

  useEffect(() => {
    let isMounted = true;

    const loadUserContext = async () => {
      if (!isAuthenticated) {
        if (isMounted) {
          setProfile(null);
          setAllowedModules({
            users: false,
            dishes: false,
            orders: false,
            providers: false,
            inventory: false,
            permissions: false,
          });
        }
        return;
      }

      try {
        const [profileData, effectivePerms] = await Promise.all([
          getProfile().catch(() => null),
          getMyEffectivePermissions().catch(() => []),
        ]);

        const permSet = new Set(
          (Array.isArray(effectivePerms) ? effectivePerms : []).map(
            (p) => p.permission_codename
          )
        );
        const hasAnyOf = (...codes) => codes.some((code) => permSet.has(code));

        const users = hasAnyOf(
          "list_users",
          "create_users",
          "report_users",
          "view_users",
          "update_users"
        );
        const dishes = hasAnyOf(
          "list_dishes",
          "create_dishes",
          "report_dishes",
          "view_dishes",
          "update_dishes"
        );
        const orders = hasAnyOf(
          "list_orders",
          "create_orders",
          "report_orders",
          "view_orders",
          "update_orders"
        );
        const providers = hasAnyOf(
          "list_providers",
          "create_providers",
          "report_providers",
          "view_providers",
          "update_providers"
        );
        const inventory = hasAnyOf(
          "list_inventory",
          "create_inventory",
          "report_inventory",
          "view_inventory",
          "update_inventory"
        );

        if (isMounted) {
          setProfile(profileData);
          setAllowedModules({
            users,
            dishes,
            orders,
            providers,
            inventory,
            permissions:
              Boolean(profileData?.isSuperuser) ||
              (permSet.has("list_users") && permSet.has("create_users")),
          });
        }
      } catch (error) {
        console.error("Error verificando permisos y perfil:", error);
      }
    };

    loadUserContext();
    return () => {
      isMounted = false;
    };
  }, [isAuthenticated, location.pathname]);

  useEffect(() => {
    if (!isAuthenticated) return;
    let isMounted = true;

    getTrendingDishes({ limit: 3, days: 30 })
      .then((res) => {
        if (!isMounted) return;
        setTrendingDishes(Array.isArray(res?.dishes) ? res.dishes : []);
        if (res?.meta) {
          setTrendingMeta({
            paidOrdersAnalyzed: Number(res.meta.paidOrdersAnalyzed || 0),
            activeKitchenOrders: Number(res.meta.activeKitchenOrders || 0),
            lowStockDishes: Number(res.meta.lowStockDishes || 0),
          });
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [isAuthenticated, isDesktopMenuOpen]);

  const handleLoginRedirect = async () => {
    setIsMobileSheetOpen(false);
    const result = await showConfirmDeleteAlert({
      title: "¿Cerrar sesión?",
      text: "¿Estás seguro de que deseas cerrar tu sesión actual en el sistema?",
      confirmButtonText: "Confirmar",
      cancelButtonText: "Cancelar",
    });

    if (result.isConfirmed) {
      sessionStorage.removeItem("token");
      setProfile(null);
      setIsProfileOpen(false);
      navigate("/login", { replace: true });
    }
  };

  const renderThemeSwitch = () => (
    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[var(--color-surface-dark)] border border-[var(--color-border)]/40">
      {[
        { id: "light", label: "Claro", Icon: Sun },
        { id: "dark", label: "Oscuro", Icon: Moon },
      ].map(({ id, label, Icon }) => {
        const active = theme === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => setTheme(id)}
            aria-pressed={active}
            className={`flex items-center justify-center gap-2 py-1.5 px-3 rounded-xl text-xs transition ${
              active
                ? "font-bold bg-[var(--color-background-inverse)] text-[var(--color-brand)] border border-[var(--color-brand)]/40 shadow-sm cursor-default"
                : "font-semibold text-[var(--color-text-muted)] hover:text-[var(--color-brand)] hover:bg-[var(--color-brand)]/10 cursor-pointer"
            }`}
          >
            <Icon
              className={`w-4 h-4 ${
                id === "light"
                  ? "text-[var(--color-warning)]"
                  : "text-[var(--color-brand)]"
              }`}
            />
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );

  const handleCursosClick = (e) => {
    e.preventDefault();
    showOpsAlert({
      title: "Ops, hubo un error",
      text: "El módulo de Cursos no está disponible en este momento.",
    });
  };

  const handleMultimediaClick = (e) => {
    e.preventDefault();
    showOpsAlert({
      title: "Ops, hubo un error",
      text: "No se pudieron cargar los recursos multimedia del sistema.",
    });
  };

  const handleContactoClick = (e) => {
    e.preventDefault();
    showOpsAlert({
      title: "Ops, hubo un error",
      text: "El servicio de contacto no responde. Inténtalo más tarde.",
    });
  };

  const firstName = profile?.userName?.trim()
    ? profile.userName.trim().split(/\s+/)[0]
    : "Perfil";
  const initials = getUserInitials(profile?.userName || "");
  const rawAvatarUrl = resolveMediaUrl(profile?.userAvatarUrl);
  const avatarUrl =
    rawAvatarUrl && failedAvatarUrl !== rawAvatarUrl ? rawAvatarUrl : null;

  const isAdmin =
    Boolean(profile?.isSuperuser) ||
    String(profile?.userType || profile?.userRole || "")
      .trim()
      .toLowerCase() === "administrador" ||
    (Array.isArray(profile?.groups) &&
      profile.groups.some(
        (g) => String(g || "").trim().toLowerCase() === "administrador"
      ));

  const rawBrandLogoUrl = restaurantSettings?.logoUrl
    ? resolveMediaUrl(restaurantSettings.logoUrl)
    : null;
  const activeBrandLogo =
    rawBrandLogoUrl && failedBrandLogoUrl !== rawBrandLogoUrl
      ? rawBrandLogoUrl
      : logo;

  const operationModuleItems = [
    {
      label: "Menú",
      fullLabel: "Ver Menú Gastronómico",
      description: "Carta digital y disponibilidad",
      to: "/dashboard/menu",
      icon: BookOpen,
    },
    allowedModules.orders && {
      label: "Órdenes",
      fullLabel: "Gestionar Órdenes",
      description: "Comandas activas e historial",
      to: "/dashboard/orderList",
      icon: Logs,
    },
    allowedModules.orders && {
      label: "Cocina",
      fullLabel: "Pantalla de Cocina (KDS)",
      description: "Cola en tiempo real cada 15s",
      to: "/dashboard/kitchen",
      icon: ChefHat,
    },
    allowedModules.orders && {
      label: "Caja",
      fullLabel: "Arqueo y Cierre de Caja",
      description: "Cajas físicas, cobros y turnos",
      to: "/dashboard/cash-register",
      icon: Wallet,
    },
    allowedModules.dishes && {
      label: "Platillos",
      fullLabel: "Gestionar Platillos",
      description: "Catálogo, precios y stock",
      to: "/dashboard/dishList",
      icon: UtensilsCrossed,
    },
    allowedModules.inventory && {
      label: "Inventario",
      fullLabel: "Gestionar Inventario",
      description: "Insumos y existencias",
      to: "/dashboard/inventoryList",
      icon: Boxes,
    },
    allowedModules.providers && {
      label: "Proveedores",
      fullLabel: "Gestionar Proveedores",
      description: "Directorio y abastecimiento",
      to: "/dashboard/providerList",
      icon: Truck,
    },
  ].filter(Boolean);

  const adminSectionItems = [
    allowedModules.users && {
      label: "Usuarios",
      fullLabel: "Gestionar Usuarios",
      description: "Personal, roles y accesos",
      to: "/dashboard/userList",
      icon: Users,
    },
    allowedModules.permissions && {
      label: "Permisos",
      fullLabel: "Gestionar Permisos",
      description: "Matriz de grupos y permisos",
      to: "/dashboard/permissions",
      icon: ShieldCheck,
    },
    isAdmin && {
      label: "Mesas",
      fullLabel: "Gestionar Mesas y Pisos",
      description: "Planos 2D, pisos y capacidad",
      to: "/dashboard/tables",
      icon: LayoutGrid,
    },
    isAdmin && {
      label: "Negocio",
      fullLabel: "Configuración del Negocio",
      description: "Marca blanca, logo y tirilla",
      to: "/dashboard/settings",
      icon: Store,
    },
  ].filter(Boolean);

  const adminModuleItems = [
    ...operationModuleItems.filter((i) => i.to !== "/dashboard/menu"),
    ...adminSectionItems,
  ];

  const featuredDish = trendingDishes[0] || null;
  const secondaryTrending = trendingDishes.slice(1, 3);

  const isHomeActive = location.pathname === "/dashboard/home";
  const isMenuActive = location.pathname === "/dashboard/menu";
  const isOrdersActive = location.pathname.startsWith("/dashboard/order");
  const isModuleRouteActive =
    location.pathname.startsWith("/dashboard/user") ||
    location.pathname.startsWith("/dashboard/dish") ||
    location.pathname.startsWith("/dashboard/provider") ||
    location.pathname.startsWith("/dashboard/inventory") ||
    location.pathname.startsWith("/dashboard/permissions") ||
    location.pathname.startsWith("/dashboard/kitchen") ||
    location.pathname.startsWith("/dashboard/cash-register") ||
    location.pathname.startsWith("/dashboard/tables") ||
    location.pathname.startsWith("/dashboard/settings");

  return (
    <>
      {/* BARRA SUPERIOR (Sticky fija al hacer scroll) */}
      <nav className="sticky top-0 z-40 w-full bg-[var(--color-brand)] border-b-2 border-[var(--color-background-inverse)] text-[var(--color-text-primary)] shadow-md">
        <div className="mx-auto max-w-7xl px-3 sm:px-4 py-2">
          <div className="flex items-center justify-between gap-2 sm:gap-4 h-14 md:h-16">
            {/* 1. Logos independientes (Izquierda) */}
            <div className="flex items-center gap-2.5 sm:gap-4 shrink-0">
              <a
                href="https://senarisaraldadosquebradas.blogspot.com/"
                target="_blank"
                rel="noopener noreferrer"
                title="Centro de Formación SENA Dosquebradas"
                className="inline-flex items-center transition-transform duration-200 hover:scale-110 active:scale-95"
              >
                <img
                  src={logo2}
                  alt="Logo SENA"
                  className="h-7 sm:h-10 object-contain"
                />
              </a>

              <span className="h-6 sm:h-9 w-[2px] bg-[var(--color-background-inverse)] rounded-full" />

              <Link
                to="/dashboard/home"
                title={`Ir al Inicio - ${restaurantSettings?.restaurantName || "JAMF"}`}
                className="inline-flex items-center transition-transform duration-200 hover:scale-110 active:scale-95"
              >
                <img
                  src={activeBrandLogo}
                  alt={`Logo ${restaurantSettings?.restaurantName || "JAMF"}`}
                  onError={() => {
                    if (rawBrandLogoUrl) setFailedBrandLogoUrl(rawBrandLogoUrl);
                  }}
                  className="h-7 sm:h-10 max-w-[120px] object-contain"
                />
              </Link>
            </div>

            {/* 2. Links de navegación centrados (Solo Desktop) */}
            <ul className="hidden md:flex items-center gap-8 font-medium">
              <li>
                <Link
                  to="/dashboard/home"
                  className="hover:opacity-75 transition cursor-pointer font-semibold"
                >
                  Inicio
                </Link>
              </li>
              <li>
                <button
                  onClick={handleCursosClick}
                  className="hover:opacity-75 transition cursor-pointer font-semibold"
                >
                  Cursos
                </button>
              </li>
              <li>
                <button
                  onClick={handleMultimediaClick}
                  className="hover:opacity-75 transition cursor-pointer font-semibold"
                >
                  Multimedia
                </button>
              </li>
              <li>
                <button
                  onClick={handleContactoClick}
                  className="hover:opacity-75 transition cursor-pointer font-semibold"
                >
                  Contacto
                </button>
              </li>
            </ul>

            {/* 3. Acciones Derecha */}
            <div className="flex items-center gap-4 shrink-0">
              {!isAuthenticated ? (
                <>
                  <Link
                    to="/login"
                    className="inline-flex items-center justify-center min-h-[48px] px-4 py-2 rounded-full text-medium font-semibold border border-[var(--color-background-inverse)]/40 text-[var(--color-text-primary)] hover:bg-[var(--color-background-inverse)]/10 transition-all duration-200 active:scale-95"
                  >
                    Iniciar sesión
                  </Link>

                  <Link
                    to="/register"
                    className="group inline-flex items-center gap-1 min-h-[48px] px-4 sm:px-5 py-2 rounded-full text-medium font-semibold bg-[var(--color-background-inverse)] text-[var(--color-brand)] shadow-md hover:scale-105 active:scale-95 transition-all duration-200"
                  >
                    <span>Registrarse</span>
                    <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </Link>

                  <span className="hidden md:inline-block h-6 w-[1.5px] bg-[var(--color-background-inverse)]/25 rounded-full mx-0.5" />

                  {/* Dropdown para visitantes en Desktop */}
                  <div className="relative hidden md:block">
                    <Dropdown className="z-15">
                      <DropdownTrigger>
                        <IconButton ariaLabel="Abrir menú de navegación">
                          <Menu />
                        </IconButton>
                      </DropdownTrigger>

                      <DropdownContent>
                        <DropdownItem>
                          <Link
                            to="/dashboard/menu"
                            className="flex items-center gap-3 w-full text-[var(--color-text-inverse)] hover:text-[var(--color-brand)] transition"
                          >
                            <BookOpen
                              size={18}
                              className="text-[var(--color-brand)] shrink-0"
                            />
                            <span>Ver Menú Gastronómico</span>
                          </Link>
                        </DropdownItem>
                      </DropdownContent>
                    </Dropdown>
                  </div>
                </>
              ) : (
                <>
                  {/* MOBILE (< md) */}
                  {profile && (
                    <button
                      type="button"
                      onClick={() => setIsProfileOpen(true)}
                      title="Ver mi perfil"
                      className="md:hidden inline-flex items-center gap-2 min-h-[48px] p-1.5 pr-3 rounded-full bg-[var(--color-background-inverse)] text-[var(--color-brand)] shadow-sm active:scale-95 transition-all duration-200 cursor-pointer"
                    >
                      <span className="relative w-9 h-9 rounded-full bg-[var(--color-brand)] text-[var(--color-text-primary)] flex items-center justify-center text-caption font-bold">
                        {avatarUrl ? (
                          <img
                            src={avatarUrl}
                            alt={firstName}
                            onError={() => setFailedAvatarUrl(rawAvatarUrl)}
                            className="w-full h-full rounded-full object-cover"
                          />
                        ) : (
                          initials
                        )}
                        <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[var(--color-success)] ring-2 ring-[var(--color-background-inverse)]" />
                      </span>
                      <span className="text-caption font-semibold text-[var(--color-text-inverse)] max-w-[95px] truncate">
                        {firstName}
                      </span>
                    </button>
                  )}

                  {/* DESKTOP (md+): Extensión de Perfil */}
                  <div className="relative hidden md:block">
                    <Dropdown
                      className="z-30"
                      open={isDesktopMenuOpen}
                      onOpenChange={setIsDesktopMenuOpen}
                    >
                      <DropdownTrigger>
                        <button
                          type="button"
                          title="Abrir menú de cuenta y sistema"
                          className="group inline-flex items-center gap-2.5 min-h-[48px] pl-1.5 pr-3.5 py-1.5 rounded-full bg-[var(--color-background-inverse)] text-[var(--color-text-inverse)] border border-[var(--color-background-inverse)] shadow-lg hover:scale-[1.02] active:scale-95 transition-all duration-200 cursor-pointer"
                        >
                          <span className="relative w-9 h-9 rounded-full bg-[var(--color-brand)] text-[var(--color-text-primary)] flex items-center justify-center text-caption font-extrabold shrink-0 shadow">
                            {avatarUrl ? (
                              <img
                                src={avatarUrl}
                                alt={firstName}
                                onError={() => setFailedAvatarUrl(rawAvatarUrl)}
                                className="w-full h-full rounded-full object-cover"
                              />
                            ) : (
                              initials
                            )}
                            <span
                              title="En línea"
                              className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[var(--color-success)] ring-2 ring-[var(--color-background-inverse)]"
                            />
                          </span>

                          <div className="flex flex-col items-start text-left leading-tight">
                            <span className="text-caption font-bold text-[var(--color-text-inverse)] max-w-[140px] truncate">
                              {profile?.userName || firstName}
                            </span>
                            <span className="text-caption text-[var(--color-text-muted)] max-w-[140px] truncate">
                              {profile?.userEmail || "Activo ahora"}
                            </span>
                          </div>

                          <ChevronDown className="w-4 h-4 text-[var(--color-brand)] transition-transform duration-200 group-aria-expanded:rotate-180 ml-0.5" />
                        </button>
                      </DropdownTrigger>

                      <DropdownContent className="!w-[calc(100vw-2rem)] xl:!w-[1248px] !max-w-[calc(100vw-2rem)] !mt-5 !p-4 rounded-3xl">
                        {/* 1. Cabecera Horizontal Compacta */}
                        <div className="flex items-center justify-between gap-4 pb-2.5 border-b border-[var(--color-border)]/20">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="relative w-11 h-11 rounded-full bg-[var(--color-brand)] text-[var(--color-text-primary)] flex items-center justify-center text-medium font-extrabold shrink-0 shadow-md">
                              {avatarUrl ? (
                                <img
                                  src={avatarUrl}
                                  alt={firstName}
                                  onError={() => setFailedAvatarUrl(rawAvatarUrl)}
                                  className="w-full h-full rounded-full object-cover"
                                />
                              ) : (
                                initials
                              )}
                              <span
                                title="Activo"
                                className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-[var(--color-success)] ring-2 ring-[var(--color-background-inverse)]"
                              />
                            </div>

                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="text-medium font-bold text-[var(--color-text-inverse)] truncate">
                                  {profile?.userName || "Usuario JAMF"}
                                </p>
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--color-surface-dark)] border border-[var(--color-brand)]/30 text-caption font-semibold text-[var(--color-brand)] shrink-0">
                                  <span>{profile?.userType || profile?.userRole || "Usuario"}</span>
                                  <BadgeCheck className="w-3.5 h-3.5 text-[var(--color-brand)]" />
                                </span>
                              </div>
                              <p className="text-caption text-[var(--color-text-muted)] truncate">
                                {profile?.userEmail || "sesion@jamf.com"}
                              </p>
                            </div>
                          </div>

                          <div className="w-48 shrink-0">
                            {renderThemeSwitch()}
                          </div>
                        </div>

                        {/* 2. Cuerpo Horizontal en 2 Zonas sin scroll interno */}
                        <div className="grid grid-cols-12 gap-4 py-3 border-b border-[var(--color-border)]/20 items-stretch">
                          {/* Izquierda: Módulos separados en Operación del Día + Sección Administrador */}
                          <div className="col-span-7 lg:col-span-8 flex flex-col justify-between gap-4">
                            <div className="space-y-2">
                              <p className="text-[11px] font-bold uppercase tracking-widest text-[var(--color-text-muted)] px-1">
                                Operación del Día
                              </p>
                              <div className="grid grid-cols-2 xl:grid-cols-3 gap-2">
                                {operationModuleItems.map((item) => {
                                  const Icon = item.icon;
                                  const active = location.pathname === item.to;
                                  return (
                                    <DropdownItem
                                      key={item.to}
                                      onClick={() => navigate(item.to)}
                                      className={`!min-h-[48px] !px-3 !py-2 rounded-2xl border transition ${
                                        active
                                          ? "bg-[var(--color-brand)]/12 border-[var(--color-brand)]/50"
                                          : "border-transparent hover:border-[var(--color-brand)]/25"
                                      }`}
                                    >
                                      <div className="flex items-center gap-3 w-full min-w-0">
                                        <span
                                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border transition ${
                                            active
                                              ? "bg-[var(--color-brand)] text-[var(--color-text-primary)] border-[var(--color-brand)]"
                                              : "bg-[var(--color-surface-dark)] text-[var(--color-brand)] border-[var(--color-border)]/40"
                                          }`}
                                        >
                                          <Icon size={18} />
                                        </span>
                                        <span
                                          className={`text-small font-semibold truncate ${
                                            active
                                              ? "text-[var(--color-brand)]"
                                              : "text-[var(--color-text-inverse)]"
                                          }`}
                                        >
                                          {item.fullLabel}
                                        </span>
                                      </div>
                                    </DropdownItem>
                                  );
                                })}
                              </div>
                            </div>

                            {adminSectionItems.length > 0 && (
                              <div className="pt-3 border-t border-[var(--color-brand)]/20 space-y-2">
                                <p className="text-[11px] font-bold uppercase tracking-widest text-[var(--color-brand)] px-1 flex items-center gap-1.5">
                                  <ShieldCheck className="w-3.5 h-3.5" />
                                  Sección Administrador
                                </p>
                                <div className="grid grid-cols-2 xl:grid-cols-3 gap-2">
                                  {adminSectionItems.map((item) => {
                                    const Icon = item.icon;
                                    const active = location.pathname === item.to;
                                    return (
                                      <DropdownItem
                                        key={item.to}
                                        onClick={() => navigate(item.to)}
                                        className={`!min-h-[48px] !px-3 !py-2 rounded-2xl border transition ${
                                          active
                                            ? "bg-[var(--color-brand)]/12 border-[var(--color-brand)]/50"
                                            : "border-transparent hover:border-[var(--color-brand)]/25"
                                        }`}
                                      >
                                        <div className="flex items-center gap-3 w-full min-w-0">
                                          <span
                                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border transition ${
                                              active
                                                ? "bg-[var(--color-brand)] text-[var(--color-text-primary)] border-[var(--color-brand)]"
                                                : "bg-[var(--color-surface-dark)] text-[var(--color-brand)] border-[var(--color-brand)]/30"
                                            }`}
                                          >
                                            <Icon size={18} />
                                          </span>
                                          <span
                                            className={`text-small font-semibold truncate ${
                                              active
                                                ? "text-[var(--color-brand)]"
                                                : "text-[var(--color-text-inverse)]"
                                            }`}
                                          >
                                            {item.fullLabel}
                                          </span>
                                        </div>
                                      </DropdownItem>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Derecha: Cuadro compacto de Tendencias de Platillos */}
                          <div className="col-span-5 lg:col-span-4 rounded-2xl bg-[var(--color-surface-dark)] border border-[var(--color-brand)]/30 p-3 flex flex-col justify-between gap-2">
                            <div className="space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[var(--color-brand)]">
                                  <Flame className="w-3.5 h-3.5" />
                                  Más Vendidos
                                </span>
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--color-success)]/15 text-[var(--color-success)] text-[10px] font-bold">
                                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-success)]" />
                                  {trendingMeta.paidOrdersAnalyzed > 0
                                    ? `${trendingMeta.paidOrdersAnalyzed} ventas`
                                    : "Carta activa"}
                                </span>
                              </div>

                              {featuredDish ? (
                                <>
                                  {/* Platillo principal destacado */}
                                  <DropdownItem
                                    onClick={() =>
                                      navigate(
                                        featuredDish.id
                                          ? `/dashboard/menu/view/${featuredDish.id}`
                                          : "/dashboard/menu"
                                      )
                                    }
                                    className="!p-0 !min-h-0 rounded-xl overflow-hidden border border-[var(--color-border)]/40 hover:border-[var(--color-brand)]/60 bg-[var(--color-background-inverse)] !block"
                                  >
                                    <div className="relative h-20 w-full bg-[var(--color-surface-dark)] overflow-hidden">
                                      {!failedTrendImgs[featuredDish.id] ? (
                                        <img
                                          src={resolveDishImage(featuredDish)}
                                          alt={featuredDish.dishName || featuredDish.dish_name}
                                          onError={() =>
                                            setFailedTrendImgs((prev) => ({
                                              ...prev,
                                              [featuredDish.id]: true,
                                            }))
                                          }
                                          className="w-full h-full object-cover"
                                        />
                                      ) : (
                                        <div className="w-full h-full flex items-center justify-center text-[var(--color-brand)]/60">
                                          <UtensilsCrossed className="w-7 h-7" />
                                        </div>
                                      )}
                                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/75 text-[var(--color-brand)] text-[10px] font-bold">
                                        {normalizeCategoryLabel(
                                          featuredDish.dishCategory || featuredDish.dish_category
                                        )}
                                      </span>
                                      <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-black/80 text-white text-[10px] font-bold">
                                        {featuredDish.soldCount > 0
                                          ? `${featuredDish.soldCount} vendidos`
                                          : `${Number(featuredDish.effectiveStock ?? featuredDish.dishStock ?? 0)} disp.`}
                                      </span>
                                    </div>
                                    <div className="px-2.5 py-2 flex items-center justify-between gap-2">
                                      <p className="text-caption font-bold text-[var(--color-text-inverse)] truncate">
                                        {featuredDish.dishName || featuredDish.dish_name}
                                      </p>
                                      <span className="text-caption font-extrabold text-[var(--color-brand)] shrink-0">
                                        {formatCopPrice(
                                          featuredDish.dishPrice ?? featuredDish.dish_price
                                        )}
                                      </span>
                                    </div>
                                  </DropdownItem>

                                  {/* Otros 2 platillos en tendencia */}
                                  {secondaryTrending.length > 0 && (
                                    <div className="space-y-1.5">
                                      {secondaryTrending.map((dish) => {
                                        const dName = dish.dishName || dish.dish_name;
                                        return (
                                          <DropdownItem
                                            key={dish.id || dName}
                                            onClick={() =>
                                              navigate(
                                                dish.id
                                                  ? `/dashboard/menu/view/${dish.id}`
                                                  : "/dashboard/menu"
                                              )
                                            }
                                            className="!min-h-[48px] !px-2.5 !py-1.5 rounded-xl bg-[var(--color-background-inverse)]/60 hover:bg-[var(--color-background-inverse)]"
                                          >
                                            <div className="flex items-center justify-between gap-2 w-full min-w-0">
                                              <div className="flex items-center gap-2.5 min-w-0">
                                                <span className="w-8 h-8 rounded-lg overflow-hidden bg-[var(--color-surface-dark)] shrink-0 flex items-center justify-center">
                                                  {!failedTrendImgs[dish.id] ? (
                                                    <img
                                                      src={resolveDishImage(dish)}
                                                      alt={dName}
                                                      onError={() =>
                                                        setFailedTrendImgs((prev) => ({
                                                          ...prev,
                                                          [dish.id]: true,
                                                        }))
                                                      }
                                                      className="w-full h-full object-cover"
                                                    />
                                                  ) : (
                                                    <UtensilsCrossed className="w-3.5 h-3.5 text-[var(--color-brand)]/70" />
                                                  )}
                                                </span>
                                                <div className="min-w-0">
                                                  <p className="text-caption font-semibold text-[var(--color-text-inverse)] truncate leading-tight">
                                                    {dName}
                                                  </p>
                                                  {dish.soldCount > 0 && (
                                                    <p className="text-[10px] text-[var(--color-text-muted)]">
                                                      {dish.soldCount} vendidos
                                                    </p>
                                                  )}
                                                </div>
                                              </div>
                                              <span className="text-caption font-bold text-[var(--color-brand)] shrink-0">
                                                {formatCopPrice(dish.dishPrice ?? dish.dish_price)}
                                              </span>
                                            </div>
                                          </DropdownItem>
                                        );
                                      })}
                                    </div>
                                  )}
                                </>
                              ) : (
                                <div className="p-4 rounded-xl bg-[var(--color-background-inverse)]/60 text-center space-y-1.5">
                                  <UtensilsCrossed className="w-6 h-6 text-[var(--color-brand)] mx-auto opacity-80" />
                                  <p className="text-caption text-[var(--color-text-muted)]">
                                    Explora los platillos disponibles en la carta digital.
                                  </p>
                                </div>
                              )}
                            </div>

                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              onClick={() => {
                                setIsDesktopMenuOpen(false);
                                navigate("/dashboard/menu");
                              }}
                              className="w-full"
                            >
                              <span>Explorar carta completa</span>
                              <ArrowRight className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>

                        {/* 3. Pie Horizontal Compacto con iconografía (M3 >= 48px) */}
                        <div className="pt-2 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <DropdownItem
                              onClick={() => setIsProfileOpen(true)}
                              className="!w-auto !min-h-[48px] !px-3 !py-1.5"
                            >
                              <div className="flex items-center gap-2 text-small text-[var(--color-text-inverse)] hover:text-[var(--color-brand)] transition">
                                <Settings
                                  size={16}
                                  className="text-[var(--color-brand)] shrink-0"
                                />
                                <span>Ajustes de perfil</span>
                              </div>
                            </DropdownItem>

                            {allowedModules.orders && (
                              <DropdownItem
                                onClick={() => navigate("/dashboard/kitchen")}
                                className="!w-auto !min-h-[48px] !px-3 !py-1.5 bg-[var(--color-surface-dark)] border border-[var(--color-border)]/40"
                              >
                                <div
                                  title="Comandas activas hoy en cocina (KDS)"
                                  className="flex items-center gap-1.5 text-caption text-[var(--color-text-inverse)]"
                                >
                                  <ChefHat className="w-4 h-4 text-[var(--color-brand)] shrink-0" />
                                  <strong className="text-[var(--color-brand)]">
                                    {trendingMeta.activeKitchenOrders}
                                  </strong>
                                  <span className="text-[var(--color-text-muted)]">KDS</span>
                                </div>
                              </DropdownItem>
                            )}

                            {allowedModules.dishes && trendingMeta.lowStockDishes > 0 && (
                              <DropdownItem
                                onClick={() => navigate("/dashboard/dishList")}
                                className="!w-auto !min-h-[48px] !px-3 !py-1.5 bg-[var(--color-warning)]/10 border border-[var(--color-warning)]/40"
                              >
                                <div
                                  title="Platillos con stock bajo (<= 5 unidades)"
                                  className="flex items-center gap-1.5 text-caption text-[var(--color-warning)] font-bold"
                                >
                                  <AlertTriangle className="w-4 h-4 shrink-0" />
                                  <span>{trendingMeta.lowStockDishes}</span>
                                </div>
                              </DropdownItem>
                            )}
                          </div>

                          <DropdownItem
                            onClick={handleLoginRedirect}
                            className="!w-auto !min-h-[48px] !px-3 !py-1.5 hover:!bg-[var(--color-error)]/10"
                          >
                            <div className="flex items-center gap-2 text-small text-[var(--color-error)] font-semibold transition">
                              <LogOut size={16} className="shrink-0" />
                              <span>Cerrar sesión</span>
                            </div>
                          </DropdownItem>
                        </div>
                      </DropdownContent>
                    </Dropdown>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* PANEL TÁCTIL INFERIOR DE MÓDULOS EN MOBILE */}
      {isMobileSheetOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs md:hidden flex flex-col justify-end pb-24 px-3"
          onClick={() => setIsMobileSheetOpen(false)}
        >
          <div
            className="w-full max-w-md mx-auto bg-[var(--color-background-inverse)] border border-[var(--color-brand)]/40 rounded-3xl p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-[var(--color-border)]/15">
              <div>
                <h3 className="text-medium font-bold text-[var(--color-text-inverse)] font-[var(--font-heading)]">
                  Módulos del Sistema POS
                </h3>
                <p className="text-medium text-[var(--color-text-muted)]">
                  Selecciona un área de gestión
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsMobileSheetOpen(false)}
                aria-label="Cerrar panel de módulos"
                className="min-w-[48px] min-h-[48px] rounded-full bg-[var(--color-surface-dark)] text-[var(--color-text-muted)] hover:text-[var(--color-brand)] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="pb-1">{renderThemeSwitch()}</div>

            {adminModuleItems.length > 0 ? (
              <div className="grid grid-cols-2 gap-2">
                {adminModuleItems.map((item) => {
                  const Icon = item.icon;
                  const active = location.pathname === item.to;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setIsMobileSheetOpen(false)}
                      className={`flex items-center gap-3 min-h-[48px] p-3.5 rounded-2xl border transition-all active:scale-95 ${
                        active
                          ? "bg-[var(--color-brand)] text-[var(--color-text-primary)] border-[var(--color-brand)] font-bold shadow-md"
                          : "bg-[var(--color-surface-dark)] text-[var(--color-text-inverse)] border-[var(--color-border)]/15 hover:border-[var(--color-brand)]/40"
                      }`}
                    >
                      <Icon
                        className={`w-5 h-5 shrink-0 ${
                          active
                            ? "text-[var(--color-text-primary)]"
                            : "text-[var(--color-brand)]"
                        }`}
                      />
                      <span className="text-medium font-semibold truncate">
                        {item.label}
                      </span>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <p className="text-medium text-[var(--color-text-muted)] text-center py-3">
                Tu cuenta actual tiene acceso de consulta a la carta gastronómica.
              </p>
            )}
          </div>
        </div>
      )}

      {/* BARRA DE NAVEGACIÓN INFERIOR FLOTANTE EN MOBILE */}
      <div className="fixed bottom-3 inset-x-3 z-50 md:hidden pointer-events-none">
        <div className="max-w-md mx-auto bg-[var(--color-background-inverse)]/95 backdrop-blur-md border border-[var(--color-brand)]/40 rounded-2xl shadow-2xl px-2 py-1.5 flex items-center justify-around pointer-events-auto">
          {/* 1. Inicio */}
          <Link
            to="/dashboard/home"
            className={`relative flex flex-col items-center justify-center min-w-[48px] min-h-[48px] py-1.5 px-3 rounded-xl transition-all ${
              isHomeActive
                ? "text-[var(--color-brand)]"
                : "text-[var(--color-text-muted)] hover:text-[var(--color-text-inverse)]"
            }`}
          >
            {isHomeActive && (
              <span className="absolute top-0 inset-x-3 h-0.5 rounded-full bg-[var(--color-brand)] shadow-[0_0_8px_var(--color-brand)]" />
            )}
            <Home className="w-6 h-6" />
            <span className="text-caption font-semibold mt-1">Inicio</span>
          </Link>

          {/* 2. Carta / Menú */}
          <Link
            to="/dashboard/menu"
            className={`relative flex flex-col items-center justify-center min-w-[48px] min-h-[48px] py-1.5 px-3 rounded-xl transition-all ${
              isMenuActive
                ? "text-[var(--color-brand)]"
                : "text-[var(--color-text-muted)] hover:text-[var(--color-text-inverse)]"
            }`}
          >
            {isMenuActive && (
              <span className="absolute top-0 inset-x-3 h-0.5 rounded-full bg-[var(--color-brand)] shadow-[0_0_8px_var(--color-brand)]" />
            )}
            <BookOpen className="w-6 h-6" />
            <span className="text-caption font-semibold mt-1">Menú</span>
          </Link>

          {/* 3. Órdenes */}
          {isAuthenticated && allowedModules.orders && (
            <Link
              to="/dashboard/orderList"
              className={`relative flex flex-col items-center justify-center min-w-[48px] min-h-[48px] py-1.5 px-3 rounded-xl transition-all ${
                isOrdersActive
                  ? "text-[var(--color-brand)]"
                  : "text-[var(--color-text-muted)] hover:text-[var(--color-text-inverse)]"
              }`}
            >
              {isOrdersActive && (
                <span className="absolute top-0 inset-x-3 h-0.5 rounded-full bg-[var(--color-brand)] shadow-[0_0_8px_var(--color-brand)]" />
              )}
              <Logs className="w-6 h-6" />
              <span className="text-caption font-semibold mt-1">Órdenes</span>
            </Link>
          )}

          {/* 4. Módulos POS */}
          {isAuthenticated && (
            <button
              type="button"
              onClick={() => setIsMobileSheetOpen((prev) => !prev)}
              className={`relative flex flex-col items-center justify-center min-w-[48px] min-h-[48px] py-1.5 px-3 rounded-xl transition-all cursor-pointer ${
                isMobileSheetOpen || isModuleRouteActive
                  ? "text-[var(--color-brand)]"
                  : "text-[var(--color-text-muted)] hover:text-[var(--color-text-inverse)]"
              }`}
            >
              {(isMobileSheetOpen || isModuleRouteActive) && (
                <span className="absolute top-0 inset-x-3 h-0.5 rounded-full bg-[var(--color-brand)] shadow-[0_0_8px_var(--color-brand)]" />
              )}
              <LayoutGrid className="w-6 h-6" />
              <span className="text-caption font-semibold mt-1">Módulos</span>
            </button>
          )}

          {/* 5. Salir / Ingresar */}
          {isAuthenticated ? (
            <button
              type="button"
              onClick={handleLoginRedirect}
              className="relative flex flex-col items-center justify-center min-w-[48px] min-h-[48px] py-1.5 px-3 rounded-xl text-[var(--color-error)] hover:opacity-85 transition-all cursor-pointer"
            >
              <LogOut className="w-6 h-6" />
              <span className="text-caption font-semibold mt-1">Salir</span>
            </button>
          ) : (
            <Link
              to="/login"
              className="relative flex flex-col items-center justify-center min-w-[48px] min-h-[48px] py-1.5 px-3 rounded-xl text-[var(--color-text-muted)] hover:text-[var(--color-brand)] transition-all"
            >
              <LogIn className="w-6 h-6" />
              <span className="text-caption font-semibold mt-1">Ingresar</span>
            </Link>
          )}
        </div>
      </div>

      {/* Card Modal con la información del perfil */}
      <UserProfileModal
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        profile={profile}
        allowedModules={allowedModules}
        onLogout={handleLoginRedirect}
        onProfileUpdated={setProfile}
      />
    </>
  );
}