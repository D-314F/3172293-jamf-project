import { settingsRepository } from "./settings.repository.js";

const HEX_COLOR_REGEX = /^#[0-9A-F]{6}$/;

function normalizeHexColor(raw, fallback, fieldLabel) {
    const clean = String(raw ?? fallback).trim().toUpperCase();
    if (!HEX_COLOR_REGEX.test(clean)) {
        const err = new Error(
            `El color de "${fieldLabel}" debe estar en formato HEX válido (#RRGGBB).`
        );
        err.statusCode = 400;
        throw err;
    }
    return clean;
}

function mapRow(row) {
    if (!row) {
        return {
            restaurantName: "RESTAURANTE JAMF",
            tagline: "Cocina de Autor & Parrilla Gourmet",
            nit: "901.317.229-3",
            taxRegime: "Régimen Común",
            address: "Pereira, Risaralda",
            phone: "+57 300 000 0000",
            receiptPrefix: "JAMF",
            taxLabel: "Impoconsumo",
            taxRate: 8,
            currencySymbol: "$",
            receiptFooter: "¡Gracias por su visita a JAMF!",
            logoUrl: null,
            supportName: "Soporte Técnico JAMF",
            supportEmail: "sistemaposjamf@gmail.com",
            themeDarkBrand: "#FFCA28",
            themeDarkAccent: "#E74C4C",
            themeLightBrand: "#B37700",
            themeLightAccent: "#E74C4C",
            updatedBy: null,
            updatedAt: null,
        };
    }

    return {
        restaurantName: row.restaurant_name,
        tagline: row.tagline,
        nit: row.nit,
        taxRegime: row.tax_regime,
        address: row.address,
        phone: row.phone,
        receiptPrefix: row.receipt_prefix,
        taxLabel: row.tax_label,
        taxRate: Number(row.tax_rate ?? 8),
        currencySymbol: row.currency_symbol || "$",
        receiptFooter: row.receipt_footer,
        logoUrl: row.logo_url || null,
        supportName: row.support_name || "Soporte Técnico JAMF",
        supportEmail: row.support_email || "sistemaposjamf@gmail.com",
        themeDarkBrand: row.theme_dark_brand || "#FFCA28",
        themeDarkAccent: row.theme_dark_accent || "#E74C4C",
        themeLightBrand: row.theme_light_brand || "#B37700",
        themeLightAccent: row.theme_light_accent || "#E74C4C",
        updatedBy: row.updated_by || null,
        updatedAt: row.updated_at || null,
    };
}

export const settingsService = {
    async getSettings() {
        const row = await settingsRepository.getSettings();
        return mapRow(row);
    },

    async updateSettings(body = {}, updatedBy = null) {
        const current = await this.getSettings();

        const restaurantName = String(
            body.restaurantName ?? current.restaurantName
        )
            .trim()
            .slice(0, 120);
        if (restaurantName.length < 2) {
            const err = new Error(
                "El nombre del restaurante debe tener al menos 2 caracteres."
            );
            err.statusCode = 400;
            throw err;
        }

        const tagline = String(body.tagline ?? current.tagline)
            .trim()
            .slice(0, 140);
        const nit = String(body.nit ?? current.nit)
            .trim()
            .slice(0, 40);
        const taxRegime = String(body.taxRegime ?? current.taxRegime)
            .trim()
            .slice(0, 60);
        const address = String(body.address ?? current.address)
            .trim()
            .slice(0, 160);
        const phone = String(body.phone ?? current.phone)
            .trim()
            .slice(0, 40);

        const receiptPrefix = String(
            body.receiptPrefix ?? current.receiptPrefix
        )
            .trim()
            .toUpperCase()
            .replace(/[^A-Z0-9-]/g, "")
            .slice(0, 12);
        if (receiptPrefix.length < 2) {
            const err = new Error(
                "El prefijo de recibo debe tener entre 2 y 12 caracteres alfanuméricos (ej. JAMF)."
            );
            err.statusCode = 400;
            throw err;
        }

        const taxLabel = String(body.taxLabel ?? current.taxLabel)
            .trim()
            .slice(0, 40) || "Impoconsumo";

        const taxRate = Number(body.taxRate ?? current.taxRate);
        if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 50) {
            const err = new Error(
                "El porcentaje de impuesto debe ser un número entre 0 y 50."
            );
            err.statusCode = 400;
            throw err;
        }

        const currencySymbol =
            String(body.currencySymbol ?? current.currencySymbol)
                .trim()
                .slice(0, 6) || "$";

        const receiptFooter = String(
            body.receiptFooter ?? current.receiptFooter
        )
            .trim()
            .slice(0, 180);

        const logoUrl =
            body.logoUrl !== undefined
                ? String(body.logoUrl || "").trim().slice(0, 500) || null
                : current.logoUrl;

        const supportName =
            String(body.supportName ?? current.supportName)
                .trim()
                .slice(0, 120) || "Soporte Técnico JAMF";

        const supportEmail = String(body.supportEmail ?? current.supportEmail)
            .trim()
            .toLowerCase()
            .slice(0, 160);
        if (!supportEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail)) {
            const err = new Error(
                "El correo de soporte del restaurante debe tener un formato válido (ej. soporte@mirestaurante.com)."
            );
            err.statusCode = 400;
            throw err;
        }

        const themeDarkBrand = normalizeHexColor(
            body.themeDarkBrand,
            current.themeDarkBrand,
            "Marca Principal (Modo Oscuro)"
        );
        const themeDarkAccent = normalizeHexColor(
            body.themeDarkAccent,
            current.themeDarkAccent,
            "Acento Secundario (Modo Oscuro)"
        );
        const themeLightBrand = normalizeHexColor(
            body.themeLightBrand,
            current.themeLightBrand,
            "Marca Principal (Modo Claro)"
        );
        const themeLightAccent = normalizeHexColor(
            body.themeLightAccent,
            current.themeLightAccent,
            "Acento Secundario (Modo Claro)"
        );

        const updated = await settingsRepository.updateSettings({
            restaurantName,
            tagline,
            nit,
            taxRegime,
            address,
            phone,
            receiptPrefix,
            taxLabel,
            taxRate,
            currencySymbol,
            receiptFooter,
            logoUrl,
            supportName,
            supportEmail,
            themeDarkBrand,
            themeDarkAccent,
            themeLightBrand,
            themeLightAccent,
            updatedBy,
        });

        return mapRow(updated);
    },
};
