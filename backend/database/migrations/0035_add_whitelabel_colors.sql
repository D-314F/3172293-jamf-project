-- 0035: Paleta de colores White-Label por tema (Oscuro y Claro) para Marca Blanca
ALTER TABLE public.restaurant_settings
  ADD COLUMN IF NOT EXISTS theme_dark_brand VARCHAR(7) NOT NULL DEFAULT '#FFCA28',
  ADD COLUMN IF NOT EXISTS theme_dark_accent VARCHAR(7) NOT NULL DEFAULT '#E74C4C',
  ADD COLUMN IF NOT EXISTS theme_light_brand VARCHAR(7) NOT NULL DEFAULT '#B37700',
  ADD COLUMN IF NOT EXISTS theme_light_accent VARCHAR(7) NOT NULL DEFAULT '#E74C4C';
