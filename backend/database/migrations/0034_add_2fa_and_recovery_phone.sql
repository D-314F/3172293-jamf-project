-- 0034: Autenticación en 2 pasos (TOTP QR) y reto anti-fuerza bruta por teléfono en recuperación
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS two_factor_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS two_factor_secret TEXT NULL,
  ADD COLUMN IF NOT EXISTS two_factor_temp_secret TEXT NULL,
  ADD COLUMN IF NOT EXISTS backup_email VARCHAR(160) NULL,
  ADD COLUMN IF NOT EXISTS recovery_phone_attempts INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS recovery_locked_until TIMESTAMPTZ NULL;

ALTER TABLE public.password_reset_codes
  ADD COLUMN IF NOT EXISTS phone_verified BOOLEAN NOT NULL DEFAULT FALSE;
