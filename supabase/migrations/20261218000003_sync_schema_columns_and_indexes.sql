-- ==============================================================================
-- MIGRACIÓN IDEMPOTENTE: Sincronización garantizada de columnas e índices
-- Previene errores "column p.variant does not exist", "column p.brand does not exist",
-- "column p.sale_price does not exist" o columnas faltantes de anulación si un entorno
-- omitió alguna migración intermedia o partió de un reset antiguo.
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 1. Garantizar todas las columnas actuales de public.products
ALTER TABLE public.products
    ADD COLUMN IF NOT EXISTS sale_price NUMERIC(16, 2) NOT NULL DEFAULT 0 CHECK (sale_price >= 0),
    ADD COLUMN IF NOT EXISTS variant TEXT DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS brand TEXT DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS motorcycle_reference TEXT DEFAULT NULL;

-- 2. Garantizar todas las columnas actuales de public.inventory_movements
ALTER TABLE public.inventory_movements
    ADD COLUMN IF NOT EXISTS cancelled_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS cancellation_reason TEXT,
    ADD COLUMN IF NOT EXISTS related_movement_id UUID REFERENCES public.inventory_movements(id) ON DELETE SET NULL;

-- 3. Garantizar índices requeridos sobre products e inventory_movements
CREATE INDEX IF NOT EXISTS idx_products_variant
    ON public.products (variant);

CREATE INDEX IF NOT EXISTS idx_products_brand
    ON public.products (brand);

CREATE INDEX IF NOT EXISTS idx_products_motorcycle_ref
    ON public.products (motorcycle_reference);

CREATE INDEX IF NOT EXISTS idx_products_name_trgm
    ON public.products USING gin (name gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_products_variant_trgm
    ON public.products USING gin (COALESCE(variant, '') gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_products_brand_trgm
    ON public.products USING gin (COALESCE(brand, '') gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_products_motorcycle_ref_trgm
    ON public.products USING gin (COALESCE(motorcycle_reference, '') gin_trgm_ops);

CREATE UNIQUE INDEX IF NOT EXISTS idx_products_unique_active_identity
    ON public.products (
        LOWER(TRIM(name)),
        LOWER(COALESCE(TRIM(brand), '')),
        LOWER(COALESCE(TRIM(motorcycle_reference), '')),
        LOWER(COALESCE(TRIM(variant), ''))
    )
    WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_inventory_movements_related
    ON public.inventory_movements (related_movement_id)
    WHERE related_movement_id IS NOT NULL;

-- 4. Recargar caché de esquema en PostgREST
NOTIFY pgrst, 'reload schema';
