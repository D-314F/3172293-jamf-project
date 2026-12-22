import { useRef } from "react";

/**
 * Entrada reutilizable de código PIN de 6 dígitos (Material Design 3 >= 48px),
 * con auto-avance, retroceso con Backspace y pegado directo de códigos completos.
 */
export default function PinCodeInput({
  value = "",
  onChange,
  length = 6,
  error = "",
  disabled = false,
  label = "",
}) {
  const inputRefs = useRef([]);
  const cleanStr = String(value || "").replace(/\D/g, "").slice(0, length);
  const digits = Array.from({ length }, (_, idx) => cleanStr[idx] || "");

  const emitDigits = (nextDigits) => {
    onChange?.(nextDigits.join(""));
  };

  const handleDigitChange = (index, rawValue) => {
    if (disabled) return;
    const clean = rawValue.replace(/\D/g, "");
    const next = [...digits];

    if (!clean) {
      next[index] = "";
      emitDigits(next);
      return;
    }

    next[index] = clean[clean.length - 1];
    emitDigits(next);

    if (index < length - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index, e) => {
    if (disabled) return;
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowLeft" && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < length - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    if (disabled) return;
    e.preventDefault();
    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, length);
    if (!pasted) return;

    const next = Array.from({ length }, (_, idx) => pasted[idx] || "");
    emitDigits(next);
    const focusIndex = Math.min(pasted.length, length - 1);
    inputRefs.current[focusIndex]?.focus();
  };

  return (
    <div className="w-full space-y-2">
      {label && (
        <label className="block text-small font-[var(--font-label)] text-[var(--color-brand)]">
          {label}
        </label>
      )}
      <div
        className="w-full grid grid-cols-6 gap-2 sm:gap-2.5"
        onPaste={handlePaste}
      >
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(el) => {
              inputRefs.current[index] = el;
            }}
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={1}
            value={digit}
            disabled={disabled}
            aria-label={`Dígito ${index + 1} del código`}
            onChange={(e) => handleDigitChange(index, e.target.value)}
            onKeyDown={(e) => handleKeyDown(index, e)}
            className={`w-full min-h-[48px] h-12 rounded-xl border text-center text-lg sm:text-xl font-bold font-[var(--font-heading)] bg-[var(--color-background)] text-[var(--color-text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-focus-ring)] focus:border-[var(--color-focus-border)] transition-all disabled:opacity-60 ${
              error
                ? "border-[var(--color-brand-soft)] ring-1 ring-[var(--color-brand-soft)]"
                : digit
                ? "border-[var(--color-brand)]"
                : "border-[var(--color-border)]"
            }`}
          />
        ))}
      </div>
      {error && (
        <p className="text-small text-[var(--color-brand-soft)] text-center">
          {error}
        </p>
      )}
    </div>
  );
}
