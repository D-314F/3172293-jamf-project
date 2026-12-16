// src/features/auth/components/VerifyCodeForm.jsx
import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Button, PinCodeInput } from "@/shared";
import { verifyCodeSchema } from "../schemas/verifyCodeSchema";
import { verifyResetCode, requestPasswordReset } from "../services/authService";
import {
  showSuccessAlert,
  showUserErrorAlert,
} from "@/shared/services/alertService";

import bf1 from "@/assets/images/bf-1.png";
import logo from "@/assets/images/1-logo.png";

export default function VerifyCodeForm() {
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);

  if (sessionStorage.getItem("token")) {
    return <Navigate to="/dashboard/home" replace />;
  }

  const recoveryEmail = sessionStorage.getItem("recoveryEmail") || "";
  const recoveryPhone = sessionStorage.getItem("recoveryPhone") || "";
  if (!recoveryEmail) {
    return <Navigate to="/forgot-password" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    const result = verifyCodeSchema.safeParse({ code });

    if (!result.success) {
      const fieldErrors = {};
      result.error.issues.forEach((issue) => {
        fieldErrors[issue.path[0]] = issue.message;
      });
      setErrors(fieldErrors);

      await showUserErrorAlert({
        title: "Código incompleto",
        text: "Por favor, ingresa los 6 dígitos numéricos del código PIN.",
      });
      return;
    }

    setErrors({});

    try {
      setSubmitting(true);
      const verifyRes = await verifyResetCode({ email: recoveryEmail, code });
      sessionStorage.setItem("recoveryPin", code);
      if (verifyRes?.requiresTwoFactor !== undefined) {
        sessionStorage.setItem(
          "recoveryRequires2FA",
          verifyRes.requiresTwoFactor ? "true" : "false"
        );
      }

      await showSuccessAlert({
        title: "Código verificado",
        text: verifyRes?.requiresTwoFactor
          ? "Código PIN válido. A continuación confirma tu app autenticadora y define tu nueva contraseña."
          : "El código PIN es correcto. Ahora puedes definir tu nueva contraseña.",
        timer: 2000,
      });

      navigate("/reset-password");
    } catch (error) {
      console.error("Error al verificar el código", error);

      await showUserErrorAlert({
        title: "Código inválido",
        text:
          error.message || "El código ingresado es incorrecto o ha expirado.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendCode = async () => {
    try {
      setResending(true);
      await requestPasswordReset(recoveryEmail, recoveryPhone);
      setCode("");
      await showSuccessAlert({
        title: "Nuevo código enviado",
        text: `Enviamos un nuevo PIN de 6 dígitos a ${recoveryEmail}.`,
        timer: 2400,
      });
    } catch (error) {
      await showUserErrorAlert({
        title: "Error al reenviar",
        text: error.message || "No se pudo reenviar el código PIN.",
      });
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="h-dvh w-full flex items-center justify-center p-3 sm:p-4 relative overflow-hidden">
      <img
        src={bf1}
        alt="Fondo de autenticación"
        className="absolute inset-0 w-full h-full object-cover z-0"
      />
      <div className="absolute inset-0 bg-[var(--color-background-inverse)]/70 backdrop-blur-[2px] z-0" />

      <div className="w-full max-w-md flex flex-col gap-3 relative z-10">
        <div className="flex justify-start">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => navigate("/forgot-password")}
            className="!w-auto min-h-[48px] flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Atrás
          </Button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="w-full p-5 sm:p-6 bg-[var(--color-background-inverse)] border border-[var(--color-brand)] rounded-3xl shadow-2xl font-[var(--font-body)] flex flex-col items-center gap-4 text-left"
        >
          <div className="w-14 h-14 rounded-full bg-[var(--color-brand)] p-2.5 flex items-center justify-center shadow-md">
            <img
              src={logo}
              alt="Logo JAMF"
              className="w-full h-full object-contain"
            />
          </div>

          <div className="text-center space-y-1">
            <h1 className="text-title font-[var(--font-heading)] text-[var(--color-brand)]">
              Verificar Código PIN
            </h1>
            <p className="text-[var(--color-text-muted)] text-medium max-w-xs mx-auto">
              Ingresa el PIN de 6 dígitos enviado a{" "}
              <strong className="text-[var(--color-text-inverse)]">
                {recoveryEmail}
              </strong>
            </p>
          </div>

          <PinCodeInput
            value={code}
            onChange={(next) => {
              setCode(next);
              if (errors.code) setErrors({});
            }}
            error={errors.code}
            disabled={submitting || resending}
          />

          <Button
            type="submit"
            variant="primary"
            size="md"
            disabled={submitting || resending}
            className="w-full min-h-[48px] mt-1 flex items-center justify-center gap-2"
          >
            <ShieldCheck className="w-4 h-4" />
            {submitting ? "Verificando..." : "Verificar código PIN"}
          </Button>

          <button
            type="button"
            disabled={resending || submitting}
            onClick={handleResendCode}
            className="text-medium text-[var(--color-brand)] hover:underline font-semibold min-h-[48px] px-3 cursor-pointer disabled:opacity-50"
          >
            {resending
              ? "Reenviando código..."
              : "¿No te llegó? Reenviar código PIN"}
          </button>
        </form>
      </div>
    </div>
  );
}
