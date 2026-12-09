-- 0029_create_restaurant_settings.sql
-- Configuración White-Label (Marca Blanca) del restaurante para recibos POS, encabezados y pie de página.

CREATE TABLE IF NOT EXISTS public.restaurant_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    restaurant_name VARCHAR(120) NOT NULL DEFAULT 'RESTAURANTE JAMF',
    tagline VARCHAR(140) NOT NULL DEFAULT 'Cocina de Autor & Parrilla Gourmet',
    nit VARCHAR(40) NOT NULL DEFAULT '901.317.229-3',
    tax_regime VARCHAR(60) NOT NULL DEFAULT 'Régimen Común',
    address VARCHAR(160) NOT NULL DEFAULT 'Pereira, Risaralda',
    phone VARCHAR(40) NOT NULL DEFAULT '+57 300 000 0000',
    receipt_prefix VARCHAR(12) NOT NULL DEFAULT 'JAMF',
    tax_label VARCHAR(40) NOT NULL DEFAULT 'Impoconsumo',
    tax_rate NUMERIC(5,2) NOT NULL DEFAULT 8.00 CHECK (tax_rate >= 0 AND tax_rate <= 50),
    currency_symbol VARCHAR(6) NOT NULL DEFAULT '$',
    receipt_footer VARCHAR(180) NOT NULL DEFAULT '¡Gracias por su visita a JAMF!',
    updated_by VARCHAR(120),
    updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO public.restaurant_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;
