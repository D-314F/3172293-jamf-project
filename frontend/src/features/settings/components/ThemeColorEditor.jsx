import { useState, useMemo } from "react";
import {
  Palette,
  Sun,
  Moon,
  AlertTriangle,
  CheckCircle2,
  RotateCcw,
} from "lucide-react";
import { Button } from "@/shared";
import {
  COLOR_CATALOG,
  parseColorInput,
  hexToRgbString,
  evaluateThemeColors,
} from "../utils/colorUtils";

function getDisplayLabelForHex(hex) {
  const match = COLOR_CATALOG.find(
    (c) => c.hex.toUpperCase() === String(hex || "").toUpperCase()
  );
  return match ? `${match.name} · ${match.hex}` : hex;
}

function ColorInputRow({ label, hexValue, onChangeHex }) {
  const [textDraft, setTextDraft] = useState(() =>
    getDisplayLabelForHex(hexValue)
  );
  const [prevPropHex, setPrevPropHex] = useState(hexValue);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  if (hexValue !== prevPropHex) {
    setPrevPropHex(hexValue);
    setTextDraft(getDisplayLabelForHex(hexValue));
  }

  const matchedPreset = useMemo(
    () =>
      COLOR_CATALOG.find(
        (c) => c.hex.toUpperCase() === String(hexValue || "").toUpperCase()
      ) || null,
    [hexValue]
  );

  // Si el usuario escribe texto (ej. "rojo", "#rojo", "amarillo", "verde"), filtra sugerencias reales
  const suggestions = useMemo(() => {
    const cleaned = textDraft.replace(/^#/, "").trim().toLowerCase();
    if (!cleaned || textDraft.includes("·")) return [];
    if (parseColorInput(textDraft)) return [];
    return COLOR_CATALOG.filter(
      (c) =>
        c.name.toLowerCase().includes(cleaned) ||
        c.family.toLowerCase().includes(cleaned) ||
        c.hex.toLowerCase().includes(cleaned)
    );
  }, [textDraft]);

  const isInvalidText =
    textDraft.trim().length > 0 &&
    !textDraft.includes("·") &&
    !parseColorInput(textDraft) &&
    suggestions.length === 0;

  const handleTextChange = (e) => {
    const raw = e.target.value;
    setTextDraft(raw);
    const parsed = parseColorInput(raw);
    if (parsed) {
      onChangeHex(parsed);
      setIsDropdownOpen(false);
    } else {
      setIsDropdownOpen(true);
    }
  };

  const handleSelectSuggestion = (preset) => {
    setTextDraft(`${preset.name} · ${preset.hex}`);
    onChangeHex(preset.hex);
    setIsDropdownOpen(false);
  };

  return (
    <div className="relative p-4 rounded-2xl bg-[var(--color-surface-dark)] border border-[var(--color-border)]/60 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-small font-bold text-[var(--color-text-inverse)]">
          {label}
        </span>
        {matchedPreset && (
          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[var(--color-brand)]/15 text-[var(--color-brand)]">
            {matchedPreset.name}
          </span>
        )}
      </div>

      <div className="flex items-center gap-3">
        <input
          type="color"
          value={hexValue}
          onChange={(e) => {
            const next = e.target.value.toUpperCase();
            setTextDraft(getDisplayLabelForHex(next));
            onChangeHex(next);
            setIsDropdownOpen(false);
          }}
          aria-label={`Selector visual para ${label}`}
          className="w-12 h-12 min-w-[48px] min-h-[48px] rounded-xl border border-[var(--color-border)] bg-transparent cursor-pointer p-0.5 shrink-0"
        />

        <div className="flex-1 min-w-0 space-y-1">
          <input
            type="text"
            value={textDraft}
            onFocus={() => {
              if (textDraft.includes("·")) {
                setTextDraft(hexValue);
              }
            }}
            onBlur={() => {
              setTimeout(() => {
                setIsDropdownOpen(false);
                if (!parseColorInput(textDraft)) {
                  setTextDraft(getDisplayLabelForHex(hexValue));
                }
              }, 160);
            }}
            onChange={handleTextChange}
            placeholder="Escribe #HEX, RGB o nombre (ej: rojo, amarillo)"
            aria-label={`Color o nombre para ${label}`}
            className="w-full min-h-[48px] px-3.5 rounded-xl bg-[var(--color-background)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] font-mono text-small font-semibold border border-[var(--color-border)] focus:outline-none focus:ring-2 focus:ring-[var(--color-focus-ring)]"
          />
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[var(--color-text-muted)]">
            <span className="truncate">
              HEX: {hexValue} · {hexToRgbString(hexValue)}
            </span>
          </div>
        </div>
      </div>

      {isInvalidText && (
        <p className="text-caption text-[var(--color-brand-soft)]">
          No encontramos ese tono. Escribe un HEX (#DC2626), RGB o prueba con: rojo, dorado, verde, azul, morado.
        </p>
      )}

      {/* Lista flotante de sugerencias reales en español cuando escribe texto */}
      {isDropdownOpen && suggestions.length > 0 && (
        <div className="absolute left-3 right-3 top-[106px] z-30 rounded-2xl bg-[var(--color-background-inverse)] border border-[var(--color-brand)]/60 shadow-2xl p-2 max-h-56 overflow-y-auto space-y-1">
          {suggestions.map((preset) => (
            <button
              key={preset.name}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                handleSelectSuggestion(preset);
              }}
              className="w-full min-h-[48px] flex items-center justify-between gap-3 px-3 py-2 rounded-xl hover:bg-[var(--color-surface-dark)] transition text-left cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-6 h-6 rounded-lg border border-white/25 shrink-0"
                  style={{ backgroundColor: preset.hex }}
                />
                <span className="text-small font-bold text-[var(--color-text-inverse)] truncate">
                  {preset.name}
                </span>
              </div>
              <span className="text-caption font-mono text-[var(--color-brand)] shrink-0">
                {preset.hex} · {hexToRgbString(preset.hex)}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Editor White-Label compacto por tema (Modo Oscuro y Modo Claro)
 * con sugerencias por nombre dentro del mismo campo, HEX/RGB y alerta WCAG 3:1.
 */
export default function ThemeColorEditor({
  form,
  onColorChange,
  onRestoreColors,
}) {
  const [activeMode, setActiveMode] = useState("dark");

  const brandField = activeMode === "dark" ? "themeDarkBrand" : "themeLightBrand";
  const accentField =
    activeMode === "dark" ? "themeDarkAccent" : "themeLightAccent";

  const currentBrandHex =
    form[brandField] || (activeMode === "dark" ? "#FFCA28" : "#B37700");
  const currentAccentHex = form[accentField] || "#E74C4C";

  const evaluation = useMemo(
    () =>
      evaluateThemeColors({
        brandHex: currentBrandHex,
        accentHex: currentAccentHex,
        mode: activeMode,
      }),
    [currentBrandHex, currentAccentHex, activeMode]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-subtitle font-bold font-[var(--font-heading)] text-[var(--color-brand)] flex items-center gap-2">
            <Palette className="w-5 h-5" />
            Colores de tu Negocio (Claro / Oscuro)
          </h2>
          <p className="text-small text-[var(--color-text-muted)]">
            Escribe un código HEX/RGB o un color en texto (ej. <strong className="text-[var(--color-text-inverse)]">rojo</strong>, <strong className="text-[var(--color-text-inverse)]">amarillo</strong>) para ver tonos reales con su código.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRestoreColors}
          className="!w-auto min-h-[48px]"
        >
          <RotateCcw className="w-4 h-4" />
          Restaurar colores JAMF
        </Button>
      </div>

      {/* Selector de Tema: Modo Oscuro vs Modo Claro */}
      <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-[var(--color-surface-dark)] border border-[var(--color-border)]/50 max-w-md">
        {[
          { id: "dark", label: "Tema Oscuro", Icon: Moon },
          { id: "light", label: "Tema Claro", Icon: Sun },
        ].map(({ id, label, Icon }) => {
          const active = activeMode === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveMode(id)}
              className={`min-h-[48px] flex items-center justify-center gap-2 px-4 rounded-xl text-medium font-semibold transition cursor-pointer ${
                active
                  ? "bg-[var(--color-brand)] text-[var(--color-text-primary)] shadow"
                  : "text-[var(--color-text-muted)] hover:text-[var(--color-text-inverse)]"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Inputs inteligentes con autocompletado directo */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <ColorInputRow
          label={`Color Principal (${activeMode === "dark" ? "Oscuro" : "Claro"})`}
          hexValue={currentBrandHex}
          onChangeHex={(hex) => onColorChange(brandField, hex)}
        />
        <ColorInputRow
          label={`Acento Secundario (${activeMode === "dark" ? "Oscuro" : "Claro"})`}
          hexValue={currentAccentHex}
          onChangeHex={(hex) => onColorChange(accentField, hex)}
        />
      </div>

      {/* Diagnóstico matemático WCAG 3:1 + Vista previa en vivo */}
      <div
        className="p-4 rounded-2xl border space-y-3"
        style={{
          backgroundColor: evaluation.bgHex,
          borderColor: currentBrandHex,
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className="text-small font-bold"
            style={{ color: currentBrandHex }}
          >
            Vista previa ({activeMode === "dark" ? "Modo Oscuro" : "Modo Claro"})
          </span>

          <div className="flex items-center gap-2 text-caption font-semibold">
            <span
              className="px-2.5 py-1 rounded-full border"
              style={{
                color: evaluation.brandRatio >= 3 ? "#22C55E" : "#EF4444",
                borderColor: evaluation.brandRatio >= 3 ? "#22C55E" : "#EF4444",
              }}
            >
              Principal: {evaluation.brandRatio}:1
            </span>
            <span
              className="px-2.5 py-1 rounded-full border"
              style={{
                color: evaluation.accentRatio >= 3 ? "#22C55E" : "#EF4444",
                borderColor: evaluation.accentRatio >= 3 ? "#22C55E" : "#EF4444",
              }}
            >
              Acento: {evaluation.accentRatio}:1
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span
            className="px-4 py-2 rounded-xl text-small font-bold"
            style={{
              backgroundColor: currentBrandHex,
              color: activeMode === "dark" ? "#121316" : "#FFFFFF",
            }}
          >
            Botón Principal
          </span>
          <span
            className="px-4 py-2 rounded-xl text-small font-bold text-white"
            style={{ backgroundColor: currentAccentHex }}
          >
            Botón Secundario
          </span>
        </div>

        {evaluation.hasWarning ? (
          <div className="flex items-start gap-2 rounded-xl bg-red-500/15 border border-red-500/40 p-3 text-small text-red-400">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <ul className="space-y-1">
              {evaluation.warnings.map((w, idx) => (
                <li key={idx}>{w}</li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-small text-emerald-500 flex items-center gap-1.5 font-medium">
            <CheckCircle2 className="w-4 h-4" />
            Contraste aprobado (&gt;= 3:1) para el tema{" "}
            {activeMode === "dark" ? "oscuro" : "claro"}.
          </p>
        )}
      </div>
    </div>
  );
}
