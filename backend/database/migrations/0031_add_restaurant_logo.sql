-- 0031_add_restaurant_logo.sql
-- Permite almacenar el logotipo personalizado del restaurante para Marca Blanca (Navbar y recibos).

ALTER TABLE public.restaurant_settings
    ADD COLUMN IF NOT EXISTS logo_url TEXT;
