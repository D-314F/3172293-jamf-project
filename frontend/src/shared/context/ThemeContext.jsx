// Ruta: frontend/src/shared/context/ThemeContext.jsx
import { useEffect, useState } from "react";
import { ThemeContext } from "./useTheme";
import { useRestaurantSettings } from "@/features/settings/services/settingsService";
import { adjustHexBrightness } from "@/features/settings/utils/colorUtils";

const THEME_STORAGE_KEY = "jamf-theme";

function getInitialTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === "light" || saved === "dark" ? saved : "dark";
  } catch {
    return "dark";
  }
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(getInitialTheme);
  const settings = useRestaurantSettings();

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", theme);
    root.style.colorScheme = theme;

    const brandColor =
      theme === "dark"
        ? settings?.themeDarkBrand || "#FFCA28"
        : settings?.themeLightBrand || "#B37700";
    const accentColor =
      theme === "dark"
        ? settings?.themeDarkAccent || "#E74C4C"
        : settings?.themeLightAccent || "#E74C4C";

    root.style.setProperty("--semantic-brand", brandColor);
    root.style.setProperty(
      "--semantic-brand-hover",
      adjustHexBrightness(brandColor, -18)
    );
    root.style.setProperty("--semantic-brand-soft", accentColor);
    root.style.setProperty(
      "--semantic-brand-soft-hover",
      adjustHexBrightness(accentColor, -20)
    );
    root.style.setProperty("--semantic-focus-ring", brandColor);
    root.style.setProperty("--semantic-focus-border", brandColor);

    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignorar si el navegador bloquea storage
    }
  }, [
    theme,
    settings?.themeDarkBrand,
    settings?.themeDarkAccent,
    settings?.themeLightBrand,
    settings?.themeLightAccent,
  ]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isLight: theme === "light",
        isDark: theme === "dark",
        setTheme,
        toggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}
