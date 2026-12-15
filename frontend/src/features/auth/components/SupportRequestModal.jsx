import { useState } from "react";
import { Send, Mail, CheckCircle2, Info } from "lucide-react";
import { Modal, Input, Select, Button, resolveMediaUrl } from "@/shared";
import { useRestaurantSettings } from "@/features/settings";
import { submitSupportRequest } from "../services/authService";
import {
  showSuccessAlert,
  showUserErrorAlert,
} from "@/shared/services/alertService";
import defaultLogo from "@/assets/images/1-logo.png";

const SUPPORT_CATEGORIES = [
  { value: "Acceso o cuenta bloqueada", label: "Acceso o cuenta bloqueada" },
  { value: "Fallo técnico en el sistema", label: "Fallo técnico en el sistema" },
  { value: "Sugerencia o mejora", label: "Sugerencia o mejora" },
  { value: "Otro requerimiento", label: "Otro requerimiento" },
];

const INITIAL_TICKET = {
  senderName: "",
  senderEmail: "",
  category: "Acceso o cuenta bloqueada",
  description: "",
  justification: "",
  proposal: "",
};

export default function SupportRequestModal({ isOpen, onClose }) {
  const settings = useRestaurantSettings();
  const [ticket, setTicket] = useState(INITIAL_TICKET);
  const [submitting, setSubmitting] = useState(false);

  const logoSrc = settings?.logoUrl
    ? resolveMediaUrl(settings.logoUrl)
    : defaultLogo;
  const supportName = settings?.supportName || "Soporte Técnico JAMF";
  const supportEmail = settings?.supportEmail || "sistemaposjamf@gmail.com";

  const handleField = (field) => (e) => {
    setTicket((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (ticket.senderName.trim().length < 3) {
      await showUserErrorAlert({
        title: "Nombre requerido",
        text: "Ingresa tu nombre completo (mínimo 3 caracteres).",
      });
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ticket.senderEmail.trim())) {
      await showUserErrorAlert({
        title: "Correo inválido",
        text: "Ingresa un correo electrónico válido para poder responderte.",
      });
      return;
    }

    if (ticket.description.trim().length < 15) {
      await showUserErrorAlert({
        title: "Descripción muy corta",
        text: "Describe claramente qué ocurre o qué necesitas (mínimo 15 caracteres).",
      });
      return;
    }

    if (ticket.justification.trim().length < 10) {
      await showUserErrorAlert({
        title: "Justificación requerida",
        text: "Explica brevemente por qué es importante o cómo afecta tu operación (mínimo 10 caracteres).",
      });
      return;
    }

    try {
      setSubmitting(true);
      await submitSupportRequest({
        senderName: ticket.senderName.trim(),
        senderEmail: ticket.senderEmail.trim(),
        category: ticket.category,
        description: ticket.description.trim(),
        justification: ticket.justification.trim(),
        proposal: ticket.proposal.trim(),
      });

      setTicket(INITIAL_TICKET);
      onClose?.();

      await showSuccessAlert({
        title: "Solicitud enviada",
        text: `Tu ticket fue enviado directamente a ${supportEmail}. Te responderemos pronto.`,
        timer: 2600,
      });
    } catch (error) {
      await showUserErrorAlert({
        title: "No se pudo enviar",
        text:
          error.message ||
          "No fue posible enviar la solicitud de soporte. Intenta nuevamente.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Centro de Asistencia y Soporte"
      className="!max-w-xl"
    >
      <div className="space-y-4">
        {/* Tarjeta en vivo del contacto de soporte del restaurante */}
        <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[var(--color-surface-dark)] border border-[var(--color-brand)]/35">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative w-12 h-12 rounded-full bg-[var(--color-brand)] p-1.5 flex items-center justify-center shrink-0 shadow">
              <img
                src={logoSrc}
                alt={supportName}
                className="w-full h-full object-contain rounded-full"
              />
              <span
                title="Canal activo"
                className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-[var(--color-success)] ring-2 ring-[var(--color-surface-dark)]"
              />
            </div>
            <div className="min-w-0">
              <p className="text-medium font-bold text-[var(--color-text-inverse)] truncate">
                {supportName}
              </p>
              <p className="text-caption text-[var(--color-brand)] flex items-center gap-1.5 truncate">
                <Mail className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{supportEmail}</span>
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--color-success)]/15 text-[var(--color-success)] text-caption font-semibold shrink-0">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Directo
          </span>
        </div>

        {/* Nota de estructura para tickets útiles */}
        <div className="flex items-start gap-2 rounded-2xl bg-[var(--color-surface-dark)]/70 border border-[var(--color-border)]/40 px-3.5 py-2.5 text-small text-[var(--color-text-muted)]">
          <Info className="w-4 h-4 text-[var(--color-brand)] shrink-0 mt-0.5" />
          <span>
            Envía tu solicitud sin salir del POS usando la estructura:{" "}
            <strong className="text-[var(--color-text-inverse)]">
              Descripción + Justificación + Propuesta (opcional)
            </strong>
            .
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Tu Nombre Completo"
              name="senderName"
              value={ticket.senderName}
              onChange={handleField("senderName")}
              placeholder="Ej: Carlos Gómez"
              required
            />
            <Input
              label="Tu Correo (para responderte)"
              name="senderEmail"
              type="email"
              value={ticket.senderEmail}
              onChange={handleField("senderEmail")}
              placeholder="ejemplo@correo.com"
              required
            />
          </div>

          <Select
            label="Tipo de Solicitud"
            name="category"
            value={ticket.category}
            onChange={handleField("category")}
            options={SUPPORT_CATEGORIES}
            hidePlaceholder
          />

          <div className="space-y-1">
            <label className="block text-small font-[var(--font-label)] text-[var(--color-brand)]">
              1. Descripción / Situación actual *
            </label>
            <textarea
              rows={2}
              value={ticket.description}
              onChange={handleField("description")}
              placeholder="Explica qué sucede, en qué pantalla ocurre o qué necesitas (mín. 15 caracteres)..."
              required
              className="w-full rounded-xl bg-[var(--color-background)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] px-3.5 py-2.5 text-medium border border-[var(--color-border)] focus:outline-none focus:ring-2 focus:ring-[var(--color-focus-ring)]"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-small font-[var(--font-label)] text-[var(--color-brand)]">
              2. Justificación / Impacto en el negocio *
            </label>
            <textarea
              rows={2}
              value={ticket.justification}
              onChange={handleField("justification")}
              placeholder="¿Por qué es importante o cómo afecta la operación? (mín. 10 caracteres)..."
              required
              className="w-full rounded-xl bg-[var(--color-background)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] px-3.5 py-2.5 text-medium border border-[var(--color-border)] focus:outline-none focus:ring-2 focus:ring-[var(--color-focus-ring)]"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-small font-[var(--font-label)] text-[var(--color-text-muted)]">
              3. Propuesta o solución sugerida (opcional)
            </label>
            <textarea
              rows={2}
              value={ticket.proposal}
              onChange={handleField("proposal")}
              placeholder="Si tienes una idea de cómo resolverlo o mejorarlo, escríbela aquí..."
              className="w-full rounded-xl bg-[var(--color-background)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] px-3.5 py-2.5 text-medium border border-[var(--color-border)] focus:outline-none focus:ring-2 focus:ring-[var(--color-focus-ring)]"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 pt-2 border-t border-[var(--color-border)]/40">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onClose}
              disabled={submitting}
              className="w-full sm:w-auto"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={submitting}
              className="w-full sm:w-auto"
            >
              <Send className="w-4 h-4" />
              {submitting ? "Enviando..." : "Enviar solicitud"}
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
