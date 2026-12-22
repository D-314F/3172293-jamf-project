import { pool } from "../../config/db.js";

let schemaEnsured = false;

export const settingsRepository = {
    async ensureSchema() {
        if (schemaEnsured) return;
        await pool.query(`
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
            ALTER TABLE public.restaurant_settings
                ADD COLUMN IF NOT EXISTS logo_url TEXT;
            ALTER TABLE public.restaurant_settings
                ADD COLUMN IF NOT EXISTS support_name VARCHAR(120) NOT NULL DEFAULT 'Soporte Técnico JAMF',
                ADD COLUMN IF NOT EXISTS support_email VARCHAR(160) NOT NULL DEFAULT 'sistemaposjamf@gmail.com';
            ALTER TABLE public.restaurant_settings
                ADD COLUMN IF NOT EXISTS theme_dark_brand VARCHAR(7) NOT NULL DEFAULT '#FFCA28',
                ADD COLUMN IF NOT EXISTS theme_dark_accent VARCHAR(7) NOT NULL DEFAULT '#E74C4C',
                ADD COLUMN IF NOT EXISTS theme_light_brand VARCHAR(7) NOT NULL DEFAULT '#B37700',
                ADD COLUMN IF NOT EXISTS theme_light_accent VARCHAR(7) NOT NULL DEFAULT '#E74C4C';
        `);
        await pool.query(`
            INSERT INTO public.restaurant_settings (id)
            VALUES (1)
            ON CONFLICT (id) DO NOTHING;
        `);
        schemaEnsured = true;
    },

    async getSettings() {
        await this.ensureSchema();
        const res = await pool.query(
            "SELECT * FROM public.restaurant_settings WHERE id = 1 LIMIT 1"
        );
        return res.rows[0] || null;
    },

    async updateSettings(payload) {
        await this.ensureSchema();
        const res = await pool.query(
            `UPDATE public.restaurant_settings
             SET restaurant_name = $1,
                 tagline = $2,
                 nit = $3,
                 tax_regime = $4,
                 address = $5,
                 phone = $6,
                 receipt_prefix = $7,
                 tax_label = $8,
                 tax_rate = $9,
                 currency_symbol = $10,
                 receipt_footer = $11,
                 logo_url = $12,
                 support_name = $13,
                 support_email = $14,
                 theme_dark_brand = $15,
                 theme_dark_accent = $16,
                 theme_light_brand = $17,
                 theme_light_accent = $18,
                 updated_by = $19,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = 1
             RETURNING *`,
            [
                payload.restaurantName,
                payload.tagline,
                payload.nit,
                payload.taxRegime,
                payload.address,
                payload.phone,
                payload.receiptPrefix,
                payload.taxLabel,
                payload.taxRate,
                payload.currencySymbol,
                payload.receiptFooter,
                payload.logoUrl || null,
                payload.supportName,
                payload.supportEmail,
                payload.themeDarkBrand,
                payload.themeDarkAccent,
                payload.themeLightBrand,
                payload.themeLightAccent,
                payload.updatedBy || null,
            ]
        );
        return res.rows[0] || null;
    },
};
