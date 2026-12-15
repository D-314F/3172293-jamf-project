-- 0033: Contacto de soporte técnico editable por restaurante en Marca Blanca
ALTER TABLE public.restaurant_settings
  ADD COLUMN IF NOT EXISTS support_name VARCHAR(120) NOT NULL DEFAULT 'Soporte Técnico JAMF',
  ADD COLUMN IF NOT EXISTS support_email VARCHAR(160) NOT NULL DEFAULT 'sistemaposjamf@gmail.com';
