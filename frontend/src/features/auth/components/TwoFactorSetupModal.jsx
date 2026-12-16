import { useState } from "react";
import { ShieldCheck, ShieldOff, Copy, Check, QrCode } from "lucide-react";
import { Modal, Button, Input, PinCodeInput } from "@/shared";
import {
  enableTwoFactor,
  disableTwoFactor,
} from "../services/authService";
import {
  showSuccessAlert,
  showUserErrorAlert,
} from "@/shared/services/alertService";

/**
 * Modal compacto y horizontal para activar 2FA (QR Google Authenticator / Authy)
 * o desactivarlo verificando contraseña + código TOTP actual sin generar scroll.
 */
export default function TwoFactorSetupModal({
  isOpen,
  mode = "enable", // "enable" | "disable"
  setupData = null, // { qrDataUrl, manualKey, accountEmail, issuer }
  onClose,
  onCompleted,
}) {
  const [totpCode, setTotpCode] = useState("");
  const [password, setPassword] = useState("");
  const [copiedKey, setCopiedKey] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  if (!isOpen) return null;

  const isDisableMode = mode === "disable";

  const handleCopyKey = async () => {
    if (!setupData?.manualKey || !navigator?.clipboard) return;
    await navigator.clipboard.writeText(setupData.manualKey);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 1800);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (isDisableMode && !password.trim()) {
      setErrorMsg("Ingresa tu contraseña actual para confirmar.");
      return;
    }

    if (!/^\d{6}$/.test(totpCode)) {
      setErrorMsg("Ingresa el código de 6 dígitos de tu app autenticadora.");
      return;
    }

    try {
      setSubmitting(true);
      setErrorMsg("");

      if (isDisableMode) {
        await disableTwoFactor({ password, totpCode });
        await showSuccessAlert({
          title: "2FA desactivado",
          text: "La verificación en dos pasos fue desactivada de tu cuenta.",
          timer: 2000,
        });
        onCompleted?.(false);
      } else {
        await enableTwoFactor(totpCode);
        await showSuccessAlert({
          title: "2FA activado",
          text: "Tu cuenta ahora está protegida con Google Authenticator al iniciar sesión y recuperar contraseña.",
          timer: 2400,
        });
        onCompleted?.(true);
      }

      onClose?.();
    } catch (err) {
      const msg = err.message || "No fue posible validar el código 2FA.";
      setErrorMsg(msg);
      await showUserErrorAlert({
        title: "No se pudo completar",
        text: msg,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        isDisableMode
          ? "Desactivar Autenticación en Dos Pasos (2FA)"
          : "Activar Autenticación en Dos Pasos (QR)"
      }
      className={isDisableMode ? "!max-w-md" : "!max-w-2xl"}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {!isDisableMode && setupData ? (
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
            {/* Izquierda: Código QR compacto */}
            <div className="sm:col-span-5 p-3 rounded-2xl bg-[var(--color-surface-dark)] border border-[var(--color-brand)]/35 flex flex-col items-center gap-2 text-center">
              <p className="text-caption font-bold uppercase tracking-wider text-[var(--color-brand)] flex items-center gap-1">
                <QrCode className="w-3.5 h-3.5" />
                Escanea con Authenticator
              </p>
              <div className="w-36 h-36 rounded-xl bg-white p-2 shadow flex items-center justify-center">
                <img
                  src={setupData.qrDataUrl}
                  alt="Código QR de verificación en dos pasos"
                  className="w-full h-full object-contain"
                />
              </div>
              <p className="text-caption text-[var(--color-text-muted)] max-w-full truncate">
                {setupData.accountEmail}
              </p>
            </div>

            {/* Derecha: Clave manual + Entrada PIN de confirmación */}
            <div className="sm:col-span-7 space-y-3">
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--color-surface-dark)] border border-[var(--color-border)]/50">
                <div className="min-w-0">
                  <p className="text-[11px] text-[var(--color-text-muted)]">
                    Clave manual (opcional):
                  </p>
                  <p className="text-caption font-mono font-bold text-[var(--color-brand)] truncate">
                    {setupData.manualKey}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyKey}
                  aria-label="Copiar clave secreta 2FA"
                  className="shrink-0 min-w-[48px] min-h-[48px] inline-flex items-center justify-center rounded-xl text-[var(--color-text-muted)] hover:text-[var(--color-brand)] hover:bg-[var(--color-brand)]/10 cursor-pointer"
                >
                  {copiedKey ? (
                    <Check className="w-4 h-4 text-[var(--color-success)]" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
              </div>

              <PinCodeInput
                label="Código de 6 dígitos de tu app autenticadora"
                value={totpCode}
                onChange={(next) => {
                  setTotpCode(next);
                  setErrorMsg("");
                }}
                error={errorMsg}
                disabled={submitting}
              />
            </div>
          </div>
        ) : (
          <>
            <div className="p-3.5 rounded-2xl bg-[var(--color-brand-soft)]/10 border border-[var(--color-brand-soft)]/35 text-small text-[var(--color-text-inverse)]">
              Por seguridad, confirma tu contraseña actual y el código de 6
              dígitos de tu app autenticadora antes de desactivar el 2FA.
            </div>
            <Input
              label="Contraseña actual"
              name="currentPassword"
              type="password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setErrorMsg("");
              }}
              placeholder="••••••••••"
              required
            />
            <PinCodeInput
              label="Código de 6 dígitos de tu app autenticadora"
              value={totpCode}
              onChange={(next) => {
                setTotpCode(next);
                setErrorMsg("");
              }}
              error={errorMsg}
              disabled={submitting}
            />
          </>
        )}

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
            variant={isDisableMode ? "secondary" : "primary"}
            size="sm"
            disabled={submitting}
            className="w-full sm:w-auto"
          >
            {isDisableMode ? (
              <ShieldOff className="w-4 h-4" />
            ) : (
              <ShieldCheck className="w-4 h-4" />
            )}
            {submitting
              ? "Verificando..."
              : isDisableMode
              ? "Desactivar 2FA"
              : "Activar 2FA"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
