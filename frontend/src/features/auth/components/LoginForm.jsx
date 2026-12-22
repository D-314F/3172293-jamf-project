// src/features/auth/components/LoginForm.jsx

import { useState, useEffect } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Headset, ShieldCheck } from "lucide-react";
import { Input, Button, Modal, PinCodeInput } from "@/shared";
import { loginSchema } from "../schemas/loginSchema";
import { 
  showSuccessAlert, 
  showUserErrorAlert,
} from "@/shared/services/alertService";
import SupportRequestModal from "./SupportRequestModal";

import bf1 from "@/assets/images/bf-1.png";
import logo from "@/assets/images/1-logo.png";

import { login, verifyLoginTwoFactor } from "@/features/auth/services/authService";

export default function LoginForm() {
  const navigate = useNavigate(); 
  const [errors, setErrors] = useState({});
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [isLocked, setIsLocked] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [isSupportOpen, setIsSupportOpen] = useState(false);
  const [twoFactorState, setTwoFactorState] = useState({
    open: false,
    tempToken: "",
    email: "",
    code: "",
    verifying: false,
    error: "",
  });

  const [formData, setFormData] = useState({
    userEmail: "",
    userPassword: "",
  });

  // Temporizador para desbloqueo automático a los 10 minutos
  useEffect(() => {
    let timer = null;
    if (isLocked && countdown > 0) {
      timer = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            setIsLocked(false);
            setFailedAttempts(0);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isLocked, countdown]);

  if (sessionStorage.getItem("token")) {
    return <Navigate to="/dashboard/home" replace />;
  }

  // Formato mm:ss (ej: 10:00, 09:59...)
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  };

  const handleChange = (e) => {
    if (isLocked) return;

    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    if (errors[name]) {
      setErrors((prev) => ({
        ...prev,
        [name]: "",
      }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (isLocked) {
      await showUserErrorAlert({
        title: "Cuenta bloqueada",
        text: `La cuenta se encuentra bloqueada por seguridad. Podrás intentar de nuevo en ${formatTime(countdown)}.`,
      });
      return;
    }

    const result = loginSchema.safeParse(formData);

    if (!result.success) {
      const fieldErrors = {};
      result.error.issues.forEach((issue) => {
        fieldErrors[issue.path[0]] = issue.message;
      });
      setErrors(fieldErrors);

      await showUserErrorAlert({
        title: "Campos inválidos",
        text: "Por favor, completa correctamente todos los campos obligatorios.",
      });

      return;
    }

    setErrors({});

    const completeLoginSession = async (tokenValue) => {
      setFailedAttempts(0);
      setIsLocked(false);
      setCountdown(0);
      sessionStorage.setItem("token", tokenValue);

      await showSuccessAlert({
        title: "¡Bienvenido!",
        text: "Has ingresado correctamente a la plataforma.",
        timer: 2000,
      });

      navigate("/dashboard/home", { replace: true });
    };

    const handleAuthError = async (error) => {
      console.error("Error al iniciar sesión:", error.message);

      if (error.code === "ACCOUNT_LOCKED") {
        setIsLocked(true);
        const lockSeconds = error.secondsLeft || 600;
        setCountdown(lockSeconds);

        await showUserErrorAlert({
          title: "Cuenta Bloqueada",
          text: `Cuenta bloqueada después de 3 intentos de autenticación erróneos consecutivos. Podrás intentar de nuevo en ${formatTime(lockSeconds)}.`,
        });
      } else if (error.code === "INVALID_CREDENTIALS") {
        const nextAttempts = error.attempts ?? failedAttempts + 1;
        setFailedAttempts(nextAttempts);
        const remaining = error.remaining ?? Math.max(0, 3 - nextAttempts);

        await showUserErrorAlert({
          title: "Error de autenticación",
          text: `Credenciales inválidas. Te quedan ${remaining} intento(s) antes del bloqueo.`,
        });
      } else {
        await showUserErrorAlert({
          title: "Error al iniciar sesión",
          text: error.message || "No fue posible iniciar sesión. Intenta nuevamente.",
        });
      }
    };

    try {
      const data = await login(result.data);

      if (data.requiresTwoFactor && data.tempToken) {
        setTwoFactorState({
          open: true,
          tempToken: data.tempToken,
          email: data.user?.email || result.data.userEmail,
          code: "",
          verifying: false,
          error: "",
        });
        return;
      }

      await completeLoginSession(data.token);
    } catch (error) {
      await handleAuthError(error);
    }
  };

  const handleVerifyTwoFactorSubmit = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(twoFactorState.code)) {
      setTwoFactorState((prev) => ({
        ...prev,
        error: "Ingresa los 6 dígitos de tu app autenticadora.",
      }));
      return;
    }

    try {
      setTwoFactorState((prev) => ({ ...prev, verifying: true, error: "" }));
      const data = await verifyLoginTwoFactor({
        tempToken: twoFactorState.tempToken,
        totpCode: twoFactorState.code,
      });

      setTwoFactorState({
        open: false,
        tempToken: "",
        email: "",
        code: "",
        verifying: false,
        error: "",
      });
      setFailedAttempts(0);
      setIsLocked(false);
      setCountdown(0);
      sessionStorage.setItem("token", data.token);

      await showSuccessAlert({
        title: "¡Bienvenido!",
        text: "Verificación en dos pasos exitosa.",
        timer: 2000,
      });

      navigate("/dashboard/home", { replace: true });
    } catch (error) {
      if (error.code === "ACCOUNT_LOCKED") {
        setTwoFactorState((prev) => ({ ...prev, open: false, verifying: false }));
        setIsLocked(true);
        const lockSeconds = error.secondsLeft || 600;
        setCountdown(lockSeconds);
        await showUserErrorAlert({
          title: "Cuenta Bloqueada",
          text: error.message,
        });
        return;
      }

      setTwoFactorState((prev) => ({
        ...prev,
        verifying: false,
        code: "",
        error: error.message || "Código 2FA inválido.",
      }));
    }
  };

  return (
    <div className="h-dvh w-full flex items-center justify-center p-3 sm:p-4 relative overflow-hidden">
      {/* Fondo con overlay degradado */}
      <img
        src={bf1}
        alt="Fondo de autenticación"
        className="absolute inset-0 w-full h-full object-cover z-0"
      />
      <div className="absolute inset-0 bg-[var(--color-background-inverse)]/70 backdrop-blur-[2px] z-0" />

      {/* Tarjeta de Login compacta (sin scroll en desktop/portátil) */}
      <div className="w-full max-w-md p-5 sm:p-6 bg-[var(--color-background-inverse)] border border-[var(--color-brand)] rounded-3xl relative z-10 shadow-2xl flex flex-col items-center transition-all duration-300">

        {/* Logo */}
        <div className="w-14 h-14 mb-2 rounded-full bg-[var(--color-brand)] p-2.5 flex items-center justify-center shadow-md">
          <img 
            src={logo} 
            alt="Logo Marca" 
            className="w-full h-full object-contain" 
          />
        </div>

        <h1 className="text-title font-[var(--font-heading)] text-[var(--color-brand)] text-center mb-1">
          Iniciar Sesión
        </h1>

        <p className="text-[var(--color-text-muted)] text-medium font-[var(--font-body)] text-center mb-3 max-w-xs">
          Ingresa tus credenciales para acceder a la plataforma
        </p>

        {/* Banner de Estado Bloqueado con cuenta regresiva en vivo */}
        {isLocked && (
          <div className="w-full mb-3 p-3 rounded-2xl bg-[var(--color-brand-soft)]/20 border border-[var(--color-brand-soft)] text-center flex flex-col items-center gap-1 shadow-lg animate-fade-in">
            <span className="text-body font-[var(--font-heading)] text-[var(--color-brand-soft)] flex items-center justify-center gap-1">
               Cuenta bloqueada
            </span>
            <span className="text-medium font-[var(--font-body)] text-[var(--color-text-inverse)]">
              Cuenta bloqueada después de 3 intentos erróneos consecutivos.
            </span>
            <span className="text-body font-[var(--font-heading)] text-[var(--color-brand)] mt-1">
              Disponible de nuevo en: {formatTime(countdown)}
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="gap-4 flex flex-col w-full">
          <Input
            label="Correo Electrónico"
            name="userEmail"
            type="email"
            value={formData.userEmail}
            placeholder="ejemplo@correo.com"
            onChange={handleChange}
            error={errors.userEmail}
            disabled={isLocked}
          />

          <Input
            label="Contraseña"
            name="userPassword"
            type="password"
            value={formData.userPassword}
            placeholder="••••••••••"
            onChange={handleChange}
            error={errors.userPassword}
            disabled={isLocked}
          />

          <div className="text-center">
            <Link 
              to="/forgot-password" 
              className="text-[var(--color-brand)] hover:underline transition-all font-[var(--font-label)] text-medium"
            >
              ¿Olvidaste tu contraseña?
            </Link>
          </div>

          <Button
            variant={isLocked ? "secondary" : "primary"}
            size="md"
            type="submit"
            className="w-full mt-2"
            disabled={isLocked}
          >
            {isLocked ? ` Bloqueado (${formatTime(countdown)})` : "Iniciar sesión"}
          </Button>

          {errors.submit && (
            <p className="text-[var(--color-brand-soft)] text-medium font-[var(--font-body)] text-center">
              {errors.submit}
            </p>
          )}

          <div className="text-center text-medium pt-3 border-t border-[var(--color-brand)]/20">
            <span className="text-[var(--color-text-inverse)]/80 font-[var(--font-body)]">¿No tienes cuenta? </span>
            <Link 
              to="/register" 
              className="text-[var(--color-brand)] font-[var(--font-heading)] hover:underline transition-all"
            >
              Regístrate Aquí
            </Link>
          </div>
        </form>

        <div className="w-full pt-3 mt-3 border-t border-[var(--color-border)]/40 flex justify-center">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsSupportOpen(true)}
            className="w-full min-h-[48px]"
          >
            <Headset className="w-4 h-4" />
            Asistencia y Soporte
          </Button>
        </div>
      </div>

      <SupportRequestModal
        isOpen={isSupportOpen}
        onClose={() => setIsSupportOpen(false)}
      />

      <Modal
        isOpen={twoFactorState.open}
        onClose={() =>
          setTwoFactorState((prev) => ({
            ...prev,
            open: false,
            tempToken: "",
            code: "",
            error: "",
          }))
        }
        title="Verificación en dos pasos (2FA)"
        className="!max-w-md"
      >
        <form onSubmit={handleVerifyTwoFactorSubmit} className="space-y-4">
          <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-[var(--color-surface-dark)] border border-[var(--color-brand)]/35">
            <ShieldCheck className="w-5 h-5 text-[var(--color-brand)] shrink-0 mt-0.5" />
            <p className="text-small text-[var(--color-text-inverse)] leading-snug">
              Ingresa el código temporal de 6 dígitos generado por tu app autenticadora para{" "}
              <strong className="text-[var(--color-brand)]">{twoFactorState.email}</strong>.
            </p>
          </div>

          <PinCodeInput
            value={twoFactorState.code}
            onChange={(nextCode) =>
              setTwoFactorState((prev) => ({ ...prev, code: nextCode, error: "" }))
            }
            error={twoFactorState.error}
            disabled={twoFactorState.verifying}
          />

          <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 pt-2 border-t border-[var(--color-border)]/40">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() =>
                setTwoFactorState((prev) => ({
                  ...prev,
                  open: false,
                  tempToken: "",
                  code: "",
                  error: "",
                }))
              }
              disabled={twoFactorState.verifying}
              className="w-full sm:w-auto"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={twoFactorState.verifying}
              className="w-full sm:w-auto"
            >
              <ShieldCheck className="w-4 h-4" />
              {twoFactorState.verifying ? "Validando..." : "Confirmar e ingresar"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}