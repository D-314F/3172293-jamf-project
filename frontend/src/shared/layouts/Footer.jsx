// src/shared/layouts/Footer.jsx
import { useRestaurantSettings } from "@/features/settings";

export default function Footer() {
  const settings = useRestaurantSettings();
  return (
    <footer className="w-full bg-[var(--color-background-inverse)] text-[var(--color-text-inverse)] border-t border-[var(--color-brand)] pt-6 pb-28 md:py-6 px-4 sm:px-8 text-sm mt-10">
      <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="text-center md:text-left">
          <p className="opacity-80">
            © {new Date().getFullYear()} {settings.restaurantName || "Sistema JAMF"} — Todos los derechos reservados.
          </p>
          <p className="opacity-60 mt-1">
            Desarrollado por Fabian Guzman Villegas, James Machado Hernández, Maycol Stiven Silva | Versión 1.0.0
          </p>
        </div>

        <div className="flex flex-wrap gap-4 justify-center md:justify-end">
          <a href="https://legal.epicgames.com/epicgames/privacy-policy" target="_blank" rel="noopener noreferrer" className="hover:text-[var(--color-brand)] transition">Política de privacidad</a>
          <a href="https://legal.epicgames.com/epicgames/tos" target="_blank" rel="noopener noreferrer" className="hover:text-[var(--color-brand)] transition">Términos del Servicio</a>
          <a href="https://www.epicgames.com/site/about" target="_blank" rel="noopener noreferrer" className="hover:text-[var(--color-brand)] transition">Acerca de JAMF</a>
        </div>
      </div>
    </footer>
  );
}
