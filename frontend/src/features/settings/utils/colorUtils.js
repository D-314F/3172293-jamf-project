// Utilidades matemáticas WCAG 2.1, conversión HEX/RGB y catálogo en español (0 costo de IA)

export const COLOR_CATALOG = [
  // Dorados & Amarillos
  { name: "Dorado JAMF", family: "dorado amarillo oro", hex: "#FFCA28" },
  { name: "Dorado Clásico", family: "dorado amarillo oro", hex: "#B37700" },
  { name: "Amarillo Sol", family: "amarillo dorado claro", hex: "#FACC15" },
  { name: "Ámbar Gourmet", family: "dorado naranja ambar amarillo", hex: "#F59E0B" },
  { name: "Mostaza Cálida", family: "dorado amarillo mostaza", hex: "#D97706" },
  // Rojos & Corales
  { name: "Coral JAMF", family: "rojo coral rosado", hex: "#E74C4C" },
  { name: "Rojo Carmesí", family: "rojo carmesi pasion", hex: "#DC2626" },
  { name: "Rojo Sangre", family: "rojo sangre oscuro tinto", hex: "#8B0000" },
  { name: "Rojo Vino", family: "rojo vino tinto burdeos", hex: "#991B1B" },
  { name: "Rojo Rubí", family: "rojo rubi cereza", hex: "#E11D48" },
  { name: "Rojo Terracota", family: "rojo terracota ladrillo", hex: "#C2410C" },
  // Verdes
  { name: "Verde Esmeralda", family: "verde esmeralda natural", hex: "#10B981" },
  { name: "Verde Bosque", family: "verde bosque oscuro", hex: "#15803D" },
  { name: "Verde Menta", family: "verde menta fresco", hex: "#34D399" },
  { name: "Verde Oliva", family: "verde oliva gourmet", hex: "#65A30D" },
  // Azules & Turquesas
  { name: "Azul Real", family: "azul real rey", hex: "#2563EB" },
  { name: "Azul Cielo", family: "azul cielo celeste", hex: "#38BDF8" },
  { name: "Azul Marino", family: "azul marino oscuro", hex: "#1E3A8A" },
  { name: "Turquesa Caribe", family: "azul turquesa cian aguamarina", hex: "#06B6D4" },
  // Morados & Rosas
  { name: "Morado Amatista", family: "morado purpura violeta", hex: "#9333EA" },
  { name: "Violeta Neón", family: "morado violeta lila", hex: "#A855F7" },
  { name: "Rosa Fucsia", family: "rosa fucsia magenta", hex: "#EC4899" },
  // Naranjas & Cafés
  { name: "Naranja Fuego", family: "naranja fuego parrilla", hex: "#F97316" },
  { name: "Café Espresso", family: "cafe marron tierra", hex: "#8D6E63" },
  { name: "Gris Titanio", family: "gris plata neutro", hex: "#94A3B8" },
];

export function hexToRgb(hex = "") {
  const clean = String(hex).trim().replace(/^#/, "");
  if (!/^[0-9A-Fa-f]{6}$/.test(clean)) return null;
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

export function rgbToHex(r, g, b) {
  const toByte = (n) =>
    Math.max(0, Math.min(255, Math.round(Number(n) || 0)))
      .toString(16)
      .padStart(2, "0")
      .toUpperCase();
  return `#${toByte(r)}${toByte(g)}${toByte(b)}`;
}

export function hexToRgbString(hex) {
  const rgb = hexToRgb(hex);
  return rgb ? `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})` : "";
}

/**
 * Acepta HEX (#RRGGBB o #RGB) o RGB (rgb(r,g,b) o r,g,b) y devuelve #RRGGBB.
 */
export function parseColorInput(raw = "") {
  const text = String(raw).trim();
  const hex6 = text.match(/^#?([0-9A-Fa-f]{6})$/);
  if (hex6) return `#${hex6[1].toUpperCase()}`;

  const hex3 = text.match(/^#?([0-9A-Fa-f]{3})$/);
  if (hex3) {
    const [a, b, c] = hex3[1];
    return `#${a}${a}${b}${b}${c}${c}`.toUpperCase();
  }

  const rgbMatch = text.match(
    /^(?:rgb\s*\(\s*)?(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)?$/i
  );
  if (rgbMatch) {
    const [r, g, b] = [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])];
    if (r <= 255 && g <= 255 && b <= 255) {
      return rgbToHex(r, g, b);
    }
  }

  return null;
}

export function adjustHexBrightness(hex, delta = -20) {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  return rgbToHex(rgb.r + delta, rgb.g + delta, rgb.b + delta);
}

/**
 * Luminancia relativa WCAG 2.1 (0 = negro, 1 = blanco).
 */
export function getRelativeLuminance(hex) {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  const channel = (v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b);
}

/**
 * Razón de contraste WCAG 2.1 entre dos colores (1.0 a 21.0).
 */
export function getContrastRatio(hexA, hexB) {
  const lumA = getRelativeLuminance(hexA);
  const lumB = getRelativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
}

/**
 * Evalúa si la pareja de colores cumple con contraste mínimo 3:1 en el tema dado.
 */
export function evaluateThemeColors({ brandHex, accentHex, mode = "dark" }) {
  const bgHex = mode === "dark" ? "#121316" : "#FFFFFF";
  const brandRatio = getContrastRatio(brandHex, bgHex);
  const accentRatio = getContrastRatio(accentHex, bgHex);
  const brandLum = getRelativeLuminance(brandHex);

  const warnings = [];
  if (brandRatio < 3) {
    warnings.push(
      `El color principal (${brandHex}) tiene bajo contraste (${brandRatio}:1 < 3:1) en Modo ${
        mode === "dark" ? "Oscuro" : "Claro"
      }.`
    );
  }
  if (accentRatio < 3) {
    warnings.push(
      `El acento secundario (${accentHex}) tiene bajo contraste (${accentRatio}:1 < 3:1) en Modo ${
        mode === "dark" ? "Oscuro" : "Claro"
      }.`
    );
  }
  if (mode === "dark" && brandLum < 0.1) {
    warnings.push(
      "El color elegido es demasiado oscuro para Modo Oscuro; botones o bordes pueden perderse."
    );
  }
  if (mode === "light" && brandLum > 0.65) {
    warnings.push(
      "El color elegido es demasiado claro/pastel para Modo Claro; puede resultar ilegible sobre fondo blanco."
    );
  }

  return {
    bgHex,
    brandRatio,
    accentRatio,
    hasWarning: warnings.length > 0,
    warnings,
  };
}
