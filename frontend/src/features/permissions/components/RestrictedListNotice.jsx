import { ShieldAlert } from "lucide-react";

/**
 * Estado informativo cuando un usuario tiene permisos de acción (ej. crear o reportar)
 * sobre un módulo, pero NO cuenta con el permiso `list_*` para visualizar registros.
 * Garantiza la privacidad de los datos evitando consultas GET innecesarias.
 */
export default function RestrictedListNotice({ resourceLabel = "registros" }) {
  return (
    <div className="py-12 px-4 text-center space-y-3">
      <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--color-surface-dark)] border border-[var(--color-brand)]/35 flex items-center justify-center text-[var(--color-brand)]">
        <ShieldAlert className="w-7 h-7" />
      </div>
      <div className="space-y-1 max-w-md mx-auto">
        <h2 className="text-subtitle font-[var(--font-heading)] text-[var(--color-text-inverse)]">
          No tienes permiso para listar {resourceLabel}
        </h2>
        <p className="text-medium text-[var(--color-text-muted)]">
          Por seguridad e integridad de los datos, la tabla está oculta. Puedes
          utilizar las acciones habilitadas para tu rol en la barra superior.
        </p>
      </div>
    </div>
  );
}
