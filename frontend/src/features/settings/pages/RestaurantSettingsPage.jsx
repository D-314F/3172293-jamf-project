import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Store,
  Save,
  ArrowLeft,
  Receipt,
  ShieldAlert,
  RotateCcw,
  ImagePlus,
  Trash2,
  Palette,
} from "lucide-react";
import { Button, Input, resolveMediaUrl, resolveUploadedImageUrl } from "@/shared";
import defaultLogo from "@/assets/images/1-logo.png";
import { getProfile } from "@/features/auth/services/authService";
import {
  DEFAULT_RESTAURANT_SETTINGS,
  fetchRestaurantSettings,
  updateRestaurantSettings,
} from "../services/settingsService";
import {
  showSuccessAlert,
  showUserErrorAlert,
  showConfirmDeleteAlert,
} from "@/shared/services/alertService";
import ThemeColorEditor from "../components/ThemeColorEditor";
import { evaluateThemeColors } from "../utils/colorUtils";

export default function RestaurantSettingsPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [activeTab, setActiveTab] = useState("business");
  const [form, setForm] = useState(DEFAULT_RESTAURANT_SETTINGS);
  const logoInputRef = useRef(null);

  useEffect(() => {
    let mounted = true;

    Promise.all([
      fetchRestaurantSettings().catch(() => DEFAULT_RESTAURANT_SETTINGS),
      getProfile().catch(() => null),
    ])
      .then(([settings, profile]) => {
        if (!mounted) return;
        setForm({ ...DEFAULT_RESTAURANT_SETTINGS, ...settings });
        const role = String(
          profile?.userType || profile?.userRole || ""
        )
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
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleUploadLogo = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      setUploadingLogo(true);
      const uploadedUrl = await resolveUploadedImageUrl(file, "branding");
      if (!uploadedUrl) {
        throw new Error("No se pudo obtener la URL del logotipo.");
      }
      setForm((prev) => ({ ...prev, logoUrl: uploadedUrl }));
      await showSuccessAlert({
        title: "Logo cargado",
        text: "Presiona 'Guardar Configuración' para aplicarlo en el Navbar.",
        timer: 1800,
      });
    } catch (err) {
      showUserErrorAlert({
        title: "No se pudo subir el logo",
        text: err.message || "Usa una imagen PNG, JPG o WEBP (máx. 5 MB).",
      });
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isAdmin) return;

    const darkEval = evaluateThemeColors({
      brandHex: form.themeDarkBrand || "#FFCA28",
      accentHex: form.themeDarkAccent || "#E74C4C",
      mode: "dark",
    });
    const lightEval = evaluateThemeColors({
      brandHex: form.themeLightBrand || "#B37700",
      accentHex: form.themeLightAccent || "#E74C4C",
      mode: "light",
    });

    if (darkEval.hasWarning || lightEval.hasWarning) {
      const allWarnings = [...darkEval.warnings, ...lightEval.warnings];
      const confirmLowContrast = await showConfirmDeleteAlert({
        title: "Advertencia de contraste (3:1)",
        text: `${allWarnings[0]} ¿De verdad deseas aplicar estos colores?`,
        confirmButtonText: "Sí, aplicar igual",
        cancelButtonText: "No, ajustar colores",
      });
      if (!confirmLowContrast.isConfirmed) return;
    }

    try {
      setSaving(true);
      const updated = await updateRestaurantSettings({
        ...form,
        taxRate: Number(form.taxRate ?? 0),
      });
      setForm(updated);
      await showSuccessAlert({
        title: "Configuración guardada",
        text: "El nombre, NIT, impuesto y recibos POS ya reflejan los nuevos datos del negocio.",
        timer: 2000,
      });
    } catch (err) {
      showUserErrorAlert({
        title: "No se pudo guardar",
        text: err.message || "Revisa los campos e intenta nuevamente.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRestoreDefaults = () => {
    setForm((prev) => ({
      ...DEFAULT_RESTAURANT_SETTINGS,
      updatedBy: prev.updatedBy,
      updatedAt: prev.updatedAt,
    }));
  };

  // Cálculos de vista previa en tiempo real para la tirilla 80mm
  const sampleTotal = 68000;
  const parsedTaxRate = Math.min(50, Math.max(0, Number(form.taxRate) || 0));
  const sampleTax = Math.round(sampleTotal * (parsedTaxRate / 100));
  const sampleSubtotal = Math.max(0, sampleTotal - sampleTax);
  const symbol = form.currencySymbol || "$";
  const prefix = (form.receiptPrefix || "POS")
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "");

  return (
    <section className="w-full max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-12 space-y-6">
      {/* Cabecera */}
      <div className="bg-[var(--color-background-inverse)] border border-[var(--color-brand)]/40 rounded-3xl p-5 sm:p-6 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => navigate("/dashboard/home")}
            className="!w-auto"
          >
            <ArrowLeft className="w-4 h-4" />
            Inicio
          </Button>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold font-[var(--font-heading)] text-[var(--color-text-inverse)] flex items-center gap-2">
              <Store className="w-6 h-6 text-[var(--color-brand)]" />
              Configuración del Restaurante (Marca Blanca)
            </h1>
            <p className="text-small text-[var(--color-text-muted)]">
              Personaliza identidad, NIT, impuesto y tirillas POS sin tocar código
            </p>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="bg-[var(--color-background-inverse)] border border-[var(--color-border)] rounded-3xl p-12 text-center text-[var(--color-text-muted)]">
          Cargando configuración del negocio...
        </div>
      ) : !isAdmin ? (
        <div className="bg-[var(--color-background-inverse)] border border-[var(--color-error)]/40 rounded-3xl p-8 text-center space-y-3 max-w-xl mx-auto">
          <ShieldAlert className="w-10 h-10 text-[var(--color-error)] mx-auto" />
          <h2 className="text-lg font-bold text-[var(--color-text-inverse)]">
            Acceso restringido a Administrador
          </h2>
          <p className="text-small text-[var(--color-text-muted)]">
            Solo el rol Administrador puede modificar el nombre comercial, NIT, impuestos y textos de facturación POS.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Barra de pestañas MD3 */}
          <div
            role="tablist"
            aria-label="Secciones de configuración del negocio"
            className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-1.5 rounded-2xl bg-[var(--color-background-inverse)] border border-[var(--color-border)] shadow-lg"
          >
            {[
              { id: "business", label: "Negocio y Soporte", icon: Store },
              { id: "receipt", label: "Tirilla e Impuestos", icon: Receipt },
              { id: "colors", label: "Colores del POS", icon: Palette },
            ].map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[48px] px-4 py-2.5 rounded-xl flex items-center justify-center gap-2 text-small font-semibold transition-all cursor-pointer ${
                    isSelected
                      ? "bg-[var(--color-brand)] text-black font-bold shadow-md"
                      : "text-[var(--color-text-muted)] hover:text-[var(--color-text-inverse)] hover:bg-[var(--color-surface-dark)]"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Pestaña 1: Negocio y Soporte */}
          {activeTab === "business" && (
            <div className="bg-[var(--color-background-inverse)] border border-[var(--color-border)] rounded-3xl p-5 sm:p-6 shadow-xl space-y-5">
              <h2 className="text-subtitle font-bold font-[var(--font-heading)] text-[var(--color-brand)]">
                Identidad Visual (Logo en Navbar)
              </h2>

              <div className="p-4 rounded-2xl bg-[var(--color-surface-dark)] border border-[var(--color-border)] flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-16 h-16 rounded-2xl bg-[var(--color-brand)] p-2 flex items-center justify-center shrink-0 shadow-md border border-[var(--color-brand-hover)]">
                    <img
                      src={
                        form.logoUrl
                          ? resolveMediaUrl(form.logoUrl)
                          : defaultLogo
                      }
                      alt="Logo del restaurante"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-small font-bold text-[var(--color-text-inverse)]">
                      {form.logoUrl ? "Logotipo personalizado activo" : "Logotipo JAMF por defecto"}
                    </p>
                    <p className="text-caption text-[var(--color-text-muted)]">
                      Se muestra en la barra superior junto al separador. Recomendado PNG con fondo transparente.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleUploadLogo}
                    className="hidden"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={uploadingLogo}
                    onClick={() => logoInputRef.current?.click()}
                    className="!w-auto"
                  >
                    <ImagePlus className="w-4 h-4" />
                    {uploadingLogo ? "Subiendo..." : "Subir Logo"}
                  </Button>
                  {form.logoUrl && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setForm((prev) => ({ ...prev, logoUrl: null }))}
                      className="!w-auto"
                    >
                      <Trash2 className="w-4 h-4" />
                      Restaurar JAMF
                    </Button>
                  )}
                </div>
              </div>

              <h2 className="text-subtitle font-bold font-[var(--font-heading)] text-[var(--color-brand)] pt-1">
                Datos Comerciales, Fiscales y Soporte
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Nombre del Restaurante"
                  name="restaurantName"
                  value={form.restaurantName}
                  onChange={handleChange("restaurantName")}
                  placeholder="Ej: RESTAURANTE EL FOGÓN"
                  required
                />
                <Input
                  label="Eslogan / Subtítulo"
                  name="tagline"
                  value={form.tagline}
                  onChange={handleChange("tagline")}
                  placeholder="Ej: Cocina de Autor & Parrilla"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="NIT / Identificación Fiscal"
                  name="nit"
                  value={form.nit}
                  onChange={handleChange("nit")}
                  placeholder="Ej: 901.317.229-3"
                />
                <Input
                  label="Régimen Tributario"
                  name="taxRegime"
                  value={form.taxRegime}
                  onChange={handleChange("taxRegime")}
                  placeholder="Ej: Régimen Común"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Dirección"
                  name="address"
                  value={form.address}
                  onChange={handleChange("address")}
                  placeholder="Ej: Calle 14 #20-10, Pereira"
                />
                <Input
                  label="Teléfono / WhatsApp"
                  name="phone"
                  value={form.phone}
                  onChange={handleChange("phone")}
                  placeholder="Ej: +57 300 000 0000"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Responsable de Soporte / Asistencia"
                  name="supportName"
                  value={form.supportName || ""}
                  onChange={handleChange("supportName")}
                  placeholder="Ej: Soporte Técnico El Fogón"
                />
                <Input
                  label="Correo de Soporte (recibe tickets del Login)"
                  name="supportEmail"
                  type="email"
                  value={form.supportEmail || ""}
                  onChange={handleChange("supportEmail")}
                  placeholder="Ej: soporte@turestaurante.com"
                  required
                />
              </div>
            </div>
          )}

          {/* Pestaña 2: Tirilla e Impuestos + Vista Previa 80mm */}
          {activeTab === "receipt" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 bg-[var(--color-background-inverse)] border border-[var(--color-border)] rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
                <h2 className="text-subtitle font-bold font-[var(--font-heading)] text-[var(--color-brand)]">
                  Parámetros de Recibo e Impuestos
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <Input
                    label="Prefijo de Recibo"
                    name="receiptPrefix"
                    value={form.receiptPrefix}
                    onChange={handleChange("receiptPrefix")}
                    placeholder="Ej: JAMF"
                    required
                  />
                  <Input
                    label="Nombre Impuesto"
                    name="taxLabel"
                    value={form.taxLabel}
                    onChange={handleChange("taxLabel")}
                    placeholder="Ej: Impoconsumo"
                  />
                  <Input
                    label="Impuesto (%)"
                    type="number"
                    min="0"
                    max="50"
                    step="0.5"
                    name="taxRate"
                    value={form.taxRate}
                    onChange={handleChange("taxRate")}
                    placeholder="8"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <Input
                    label="Símbolo Moneda"
                    name="currencySymbol"
                    value={form.currencySymbol}
                    onChange={handleChange("currencySymbol")}
                    placeholder="$"
                  />
                  <div className="sm:col-span-2">
                    <Input
                      label="Mensaje de pie de tirilla"
                      name="receiptFooter"
                      value={form.receiptFooter}
                      onChange={handleChange("receiptFooter")}
                      placeholder="¡Gracias por su visita!"
                    />
                  </div>
                </div>
              </div>

              {/* Vista Previa en Vivo de Tirilla Térmica POS */}
              <div className="lg:col-span-5 bg-[var(--color-background-inverse)] border border-[var(--color-brand)]/40 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
                <div className="flex items-center gap-2 text-[var(--color-brand)]">
                  <Receipt className="w-5 h-5" />
                  <h2 className="text-subtitle font-bold font-[var(--font-heading)] text-[var(--color-text-inverse)]">
                    Vista Previa de Tirilla 80mm
                  </h2>
                </div>
                <p className="text-caption text-[var(--color-text-muted)]">
                  Así saldrán automáticamente el modal de recibo, el PDF descargable y la impresión térmica:
                </p>

                <div className="bg-[#FAF8F4] text-[#1A1A1A] rounded-2xl p-5 shadow-inner border border-black/10 font-mono text-xs space-y-2.5">
                  <div className="text-center border-b border-dashed border-black/30 pb-2.5">
                    <p className="text-sm font-extrabold tracking-widest uppercase">
                      {form.restaurantName || "MI RESTAURANTE"}
                    </p>
                    {form.tagline && (
                      <p className="text-[11px] text-black/70">{form.tagline}</p>
                    )}
                    <p className="text-[10px] text-black/60">
                      NIT: {form.nit || "-"} • {form.taxRegime || "Comprobante POS"}
                    </p>
                    {(form.address || form.phone) && (
                      <p className="text-[10px] text-black/60">
                        {[form.address, form.phone].filter(Boolean).join(" • ")}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1 text-[11px] border-b border-dashed border-black/30 pb-2">
                    <div className="flex justify-between">
                      <span className="text-black/65">Recibo:</span>
                      <span className="font-bold">{prefix}-000025</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-black/65">Mesa:</span>
                      <span className="font-bold">Mesa A1 (En Sala)</span>
                    </div>
                  </div>

                  <div className="space-y-1 border-b border-dashed border-black/30 pb-2 text-[11px]">
                    <div className="flex justify-between">
                      <span>1x Salmón noruego</span>
                      <span className="font-semibold">
                        {symbol}58.000
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>1x Limonada natural</span>
                      <span className="font-semibold">
                        {symbol}10.000
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1 text-[11px] border-b border-dashed border-black/30 pb-2">
                    <div className="flex justify-between text-black/70">
                      <span>Subtotal base</span>
                      <span>
                        {symbol}
                        {sampleSubtotal.toLocaleString("es-CO")}
                      </span>
                    </div>
                    {parsedTaxRate > 0 && (
                      <div className="flex justify-between text-black/70">
                        <span>
                          {form.taxLabel || "Impuesto"} ({parsedTaxRate}% incl.)
                        </span>
                        <span>
                          {symbol}
                          {sampleTax.toLocaleString("es-CO")}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between text-sm font-extrabold pt-1">
                      <span>TOTAL PAGADO</span>
                      <span>
                        {symbol}
                        {sampleTotal.toLocaleString("es-CO")}
                      </span>
                    </div>
                  </div>

                  <div className="text-center pt-1">
                    <p className="text-[10px] tracking-widest font-bold">
                      {prefix}-000025
                    </p>
                    <p className="text-[10px] text-black/65 mt-0.5">
                      {form.receiptFooter || "¡Gracias por su visita!"}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Pestaña 3: Colores del POS */}
          {activeTab === "colors" && (
            <div className="bg-[var(--color-background-inverse)] border border-[var(--color-border)] rounded-3xl p-5 sm:p-6 shadow-xl">
              <ThemeColorEditor
                form={form}
                onColorChange={(field, hex) =>
                  setForm((prev) => ({ ...prev, [field]: hex }))
                }
                onRestoreColors={() =>
                  setForm((prev) => ({
                    ...prev,
                    themeDarkBrand: DEFAULT_RESTAURANT_SETTINGS.themeDarkBrand,
                    themeDarkAccent: DEFAULT_RESTAURANT_SETTINGS.themeDarkAccent,
                    themeLightBrand: DEFAULT_RESTAURANT_SETTINGS.themeLightBrand,
                    themeLightAccent: DEFAULT_RESTAURANT_SETTINGS.themeLightAccent,
                  }))
                }
              />
            </div>
          )}

          {/* Barra inferior persistente de acciones */}
          <div className="bg-[var(--color-background-inverse)] border border-[var(--color-border)] rounded-3xl px-5 py-4 shadow-xl flex flex-wrap items-center justify-between gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleRestoreDefaults}
              className="!w-auto"
            >
              <RotateCcw className="w-4 h-4" />
              Valores por defecto
            </Button>

            <Button
              type="submit"
              variant="primary"
              disabled={saving}
              className="!w-auto px-6"
            >
              <Save className="w-4 h-4" />
              {saving ? "Guardando..." : "Guardar Configuración"}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
