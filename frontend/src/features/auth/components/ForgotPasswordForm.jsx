// src/features/auth/components/ForgotPasswordForm.jsx
import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ArrowLeft, Mail, Phone, ShieldCheck, Headset } from "lucide-react";
import { Input, Button } from "@/shared";
import { forgotPasswordSchema } from "../schemas/forgotPasswordSchema";
import {
  checkRecoveryChallenge,
  requestPasswordReset,
} from "../services/authService";
import {
  showSuccessAlert,
  showUserErrorAlert,
} from "@/shared/services/alertService";
import SupportRequestModal from "./SupportRequestModal";

import bf1 from "@/assets/images/bf-1.png";
import logo from "@/assets/images/1-logo.png";

export default function ForgotPasswordForm() {
  const navigate = useNavigate();
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [challenge, setChallenge] = useState(null);
  const [isSupportOpen, setIsSupportOpen] = useState(false);
  const [formData, setFormData] = useState({
    email: "",
    phone: "",
  });

  if (sessionStorage.getItem("token")) {
    return <Navigate to="/dashboard/home" replace />;
  }

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Paso 1: Verificar que el correo pertenezca al restaurante y obtener pista enmascarada de teléfono
    if (!challenge) {
      const result = forgotPasswordSchema.safeParse({ email: formData.email });

      if (!result.success) {
        const fieldErrors = {};
        result.error.issues.forEach((issue) => {
          fieldErrors[issue.path[0]] = issue.message;
        });
        setErrors(fieldErrors);

        await showUserErrorAlert({
          title: "Correo inválido",
          text: "Por favor, ingresa un correo electrónico válido.",
        });
        return;
      }

      setErrors({});
      const cleanEmail = result.data.email.trim();

      try {
        setSubmitting(true);
        const challengeData = await checkRecoveryChallenge(cleanEmail);

        if (challengeData.requiresPhoneChallenge) {
          setChallenge({
            email: challengeData.email || cleanEmail,
            maskedPhone: challengeData.maskedPhone,
            twoFactorEnabled: Boolean(challengeData.twoFactorEnabled),
          });
          return;
        }

        // Si el usuario no tiene teléfono registrado, envía el PIN directo al correo
        const resetRes = await requestPasswordReset(cleanEmail, "");
        sessionStorage.setItem("recoveryEmail", cleanEmail);
        sessionStorage.setItem("recoveryPhone", "");
        sessionStorage.setItem(
          "recoveryRequires2FA",
          resetRes?.twoFactorEnabled ? "true" : "false"
        );

        await showSuccessAlert({
          title: "Código enviado",
          text: `Enviamos un código PIN de 6 dígitos a ${cleanEmail}. Revisa tu bandeja de entrada o spam.`,
          timer: 2600,
        });

        navigate("/verify-code");
      } catch (error) {
        await showUserErrorAlert({
          title: "No se pudo continuar",
          text:
            error.message ||
            "No fue posible validar el correo ingresado. Intenta de nuevo.",
        });
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Paso 2: Confirmar el número celular vinculado (ej. ********86) antes de enviar el correo OTP
    const cleanDigits = formData.phone.replace(/\D/g, "");
    if (cleanDigits.length < 7) {
      setErrors({ phone: "Ingresa tu número de celular completo." });
      return;
    }

    try {
      setSubmitting(true);
      const resetRes = await requestPasswordReset(challenge.email, cleanDigits);
      sessionStorage.setItem("recoveryEmail", challenge.email);
      sessionStorage.setItem("recoveryPhone", cleanDigits);
      sessionStorage.setItem(
        "recoveryRequires2FA",
        resetRes?.twoFactorEnabled ? "true" : "false"
      );

      await showSuccessAlert({
        title: "Código enviado",
        text: `Identidad confirmada. Enviamos un código PIN de 6 dígitos a ${challenge.email}.`,
        timer: 2600,
      });

      navigate("/verify-code");
    } catch (error) {
      await showUserErrorAlert({
        title: "Verificación incorrecta",
        text:
          error.message ||
          "El número de celular no coincide con el registrado en esta cuenta.",
      });
    } finally {
      setSubmitting(false);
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
            onClick={() =>
              challenge ? setChallenge(null) : navigate("/login")
            }
            className="!w-auto min-h-[48px] flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            {challenge ? "Cambiar correo" : "Volver al login"}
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
              Recuperar Contraseña
            </h1>
            <p className="text-[var(--color-text-muted)] text-medium max-w-xs mx-auto">
              {challenge
                ? "Confirma tu celular vinculado antes de enviar el código de seguridad"
                : "Ingresa tu correo registrado para validar tu identidad y enviarte un código PIN"}
            </p>
          </div>

          {!challenge ? (
            <div className="w-full">
              <Input
                label="Correo Electrónico"
                htmlFor="recovery-email"
                name="email"
                type="email"
                value={formData.email}
                placeholder="ejemplo@correo.com"
                onChange={handleChange}
                error={errors.email}
              />
            </div>
          ) : (
            <div className="w-full space-y-3">
              <div className="p-3.5 rounded-2xl bg-[var(--color-surface-dark)] border border-[var(--color-brand)]/35 space-y-1">
                <p className="text-caption font-bold uppercase tracking-wider text-[var(--color-brand)] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  Verificación por teléfono vinculado
                </p>
                <p className="text-small text-[var(--color-text-inverse)] leading-snug">
                  ¿Tu celular registrado termina en{" "}
                  <strong className="text-[var(--color-brand)]">
                    {challenge.maskedPhone}
                  </strong>
                  ? Escribe el número completo para enviarte el código al correo.
                </p>
              </div>

              <Input
                label="Confirma tu número celular completo"
                htmlFor="recovery-phone"
                name="phone"
                type="tel"
                value={formData.phone}
                placeholder="Ej: 3178662186"
                onChange={handleChange}
                error={errors.phone}
              />

              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setIsSupportOpen(true)}
                  className="inline-flex items-center gap-1.5 text-small text-[var(--color-text-muted)] hover:text-[var(--color-brand)] hover:underline cursor-pointer min-h-[48px] px-2"
                >
                  <Headset className="w-4 h-4" />
                  ¿Ya no tienes acceso a ese número? Contacta a Asistencia
                </button>
              </div>
            </div>
          )}

          <Button
            type="submit"
            variant="primary"
            size="md"
            disabled={submitting}
            className="w-full min-h-[48px] mt-1 flex items-center justify-center gap-2"
          >
            {challenge ? <Phone className="w-4 h-4" /> : <Mail className="w-4 h-4" />}
            {submitting
              ? "Verificando..."
              : challenge
              ? "Confirmar teléfono y enviar PIN"
              : "Continuar"}
          </Button>

          <div className="w-full text-center text-medium pt-3 border-t border-[var(--color-brand)]/20">
            <span className="text-[var(--color-text-inverse)]/80">
              ¿Recordaste tu contraseña?{" "}
            </span>
            <Link
              to="/login"
              className="text-[var(--color-brand)] font-[var(--font-heading)] hover:underline transition-all"
            >
              Inicia sesión
            </Link>
          </div>
        </form>
      </div>

      <SupportRequestModal
        isOpen={isSupportOpen}
        onClose={() => setIsSupportOpen(false)}
      />
    </div>
  );
}
