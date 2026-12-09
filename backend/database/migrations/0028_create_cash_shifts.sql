-- 0028_create_cash_shifts.sql
-- Módulo comercial de Cajas Registradoras físicas (cash_registers) y Turnos/Arqueos (cash_shifts)

CREATE TABLE IF NOT EXISTS public.cash_registers (
    id SERIAL PRIMARY KEY,
    code VARCHAR(30) NOT NULL UNIQUE,
    name VARCHAR(80) NOT NULL,
    location VARCHAR(100) NOT NULL DEFAULT 'Piso 1 - Salón Principal',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO public.cash_registers (code, name, location)
VALUES
    ('CAJA-01', 'Caja Principal', 'Piso 1 - Barra Izquierda'),
    ('CAJA-02', 'Caja Barra', 'Piso 1 - Barra Derecha')
ON CONFLICT (code) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.cash_shifts (
    id SERIAL PRIMARY KEY,
    register_code VARCHAR(30) NOT NULL DEFAULT 'CAJA-01',
    opened_by VARCHAR(120) NOT NULL,
    opened_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    opening_balance NUMERIC(12, 2) NOT NULL DEFAULT 0,
    closed_by VARCHAR(120),
    closed_at TIMESTAMP,
    expected_cash NUMERIC(12, 2) DEFAULT 0,
    counted_cash NUMERIC(12, 2),
    difference NUMERIC(12, 2),
    total_sales NUMERIC(12, 2) DEFAULT 0,
    total_cash NUMERIC(12, 2) DEFAULT 0,
    total_card NUMERIC(12, 2) DEFAULT 0,
    total_transfer NUMERIC(12, 2) DEFAULT 0,
    orders_count INTEGER DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN',
    notes TEXT
);

ALTER TABLE public.cash_shifts
    ADD COLUMN IF NOT EXISTS register_code VARCHAR(30) NOT NULL DEFAULT 'CAJA-01';

ALTER TABLE public.orders
    ADD COLUMN IF NOT EXISTS cash_shift_id INTEGER REFERENCES public.cash_shifts(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS paid_at TIMESTAMP;

CREATE INDEX IF NOT EXISTS idx_cash_shifts_status ON public.cash_shifts (status);
CREATE INDEX IF NOT EXISTS idx_cash_shifts_register ON public.cash_shifts (register_code);
CREATE INDEX IF NOT EXISTS idx_orders_cash_shift_id ON public.orders (cash_shift_id);
