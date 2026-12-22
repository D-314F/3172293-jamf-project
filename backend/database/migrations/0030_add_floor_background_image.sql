-- 0030_add_floor_background_image.sql
-- Permite cargar un plano 2D arquitectónico como imagen de fondo por cada piso/salón.

ALTER TABLE public.restaurant_floors
    ADD COLUMN IF NOT EXISTS background_image_url TEXT;
