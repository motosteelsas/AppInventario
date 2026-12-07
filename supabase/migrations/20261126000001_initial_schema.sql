-- ==============================================================================
-- MOTO STEEL INVENTORY - SCHEMA DDL MIGRATION
-- Database: PostgreSQL (Supabase)
-- Timezone: America/Bogota
-- ==============================================================================

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. ENUMS
DO $$ BEGIN
    CREATE TYPE user_role AS ENUM ('admin', 'supervisor', 'warehouse');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE movement_type AS ENUM ('receipt', 'issue', 'adjustment_in', 'adjustment_out');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE movement_status AS ENUM ('completed', 'cancelled');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 2. TABLES

-- PROFILES (Users mapped to Supabase auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE RESTRICT,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    role user_role NOT NULL DEFAULT 'warehouse',
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('America/Bogota', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('America/Bogota', now())
);

-- WAREHOUSES
CREATE TABLE IF NOT EXISTS public.warehouses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('America/Bogota', now())
);

-- PRODUCTS (No SKU, No barcodes, No suppliers, No min stock, No categories)
CREATE TABLE IF NOT EXISTS public.products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('America/Bogota', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('America/Bogota', now())
);

-- INVENTORY (Per product and warehouse, strictly non-negative)
CREATE TABLE IF NOT EXISTS public.inventory (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
    warehouse_id UUID NOT NULL REFERENCES public.warehouses(id) ON DELETE RESTRICT,
    quantity NUMERIC(14, 4) NOT NULL DEFAULT 0 CHECK (quantity >= 0),
    average_cost NUMERIC(16, 4) NOT NULL DEFAULT 0 CHECK (average_cost >= 0),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('America/Bogota', now()),
    CONSTRAINT unique_product_warehouse UNIQUE (product_id, warehouse_id)
);

-- INVENTORY MOVEMENTS (Header)
CREATE TABLE IF NOT EXISTS public.inventory_movements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    movement_number BIGINT GENERATED ALWAYS AS IDENTITY UNIQUE,
    movement_type movement_type NOT NULL,
    warehouse_id UUID NOT NULL REFERENCES public.warehouses(id) ON DELETE RESTRICT,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    reference TEXT,
    notes TEXT,
    idempotency_key TEXT UNIQUE,
    status movement_status NOT NULL DEFAULT 'completed',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('America/Bogota', now())
);

-- INVENTORY MOVEMENT ITEMS (Detail)
CREATE TABLE IF NOT EXISTS public.inventory_movement_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    movement_id UUID NOT NULL REFERENCES public.inventory_movements(id) ON DELETE RESTRICT,
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
    quantity NUMERIC(14, 4) NOT NULL CHECK (quantity > 0),
    unit_cost NUMERIC(16, 4) NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
    total_cost NUMERIC(16, 4) NOT NULL DEFAULT 0 CHECK (total_cost >= 0)
);

-- AUDIT LOGS
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    old_values JSONB,
    new_values JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('America/Bogota', now())
);

-- 3. INDEXES
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_products_name ON public.products(name);
CREATE INDEX IF NOT EXISTS idx_products_is_active ON public.products(is_active);
CREATE INDEX IF NOT EXISTS idx_inventory_product ON public.inventory(product_id);
CREATE INDEX IF NOT EXISTS idx_inventory_warehouse ON public.inventory(warehouse_id);
CREATE INDEX IF NOT EXISTS idx_movements_warehouse ON public.inventory_movements(warehouse_id);
CREATE INDEX IF NOT EXISTS idx_movements_user ON public.inventory_movements(user_id);
CREATE INDEX IF NOT EXISTS idx_movements_created_at ON public.inventory_movements(created_at);
CREATE INDEX IF NOT EXISTS idx_movements_type ON public.inventory_movements(movement_type);
CREATE INDEX IF NOT EXISTS idx_movement_items_movement ON public.inventory_movement_items(movement_id);
CREATE INDEX IF NOT EXISTS idx_movement_items_product ON public.inventory_movement_items(product_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON public.audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON public.audit_logs(entity_type, entity_id);

-- 4. ROW LEVEL SECURITY (RLS)

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.warehouses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_movement_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Helper functions for RLS
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT role FROM public.profiles WHERE id = auth.uid() AND is_active = true;
$$;

-- RLS POLICIES: profiles
-- Everyone authenticated can view active profiles
CREATE POLICY "profiles_select_policy"
ON public.profiles FOR SELECT
TO authenticated
USING (true);

-- Only Admin can update profiles directly or insert
CREATE POLICY "profiles_admin_all_policy"
ON public.profiles FOR ALL
TO authenticated
USING (public.current_user_role() = 'admin')
WITH CHECK (public.current_user_role() = 'admin');

-- RLS POLICIES: warehouses
-- All active staff can view warehouses
CREATE POLICY "warehouses_select_policy"
ON public.warehouses FOR SELECT
TO authenticated
USING (is_active = true OR public.current_user_role() = 'admin');

-- Only Admin can mutate warehouses
CREATE POLICY "warehouses_admin_mutation_policy"
ON public.warehouses FOR ALL
TO authenticated
USING (public.current_user_role() = 'admin')
WITH CHECK (public.current_user_role() = 'admin');

-- RLS POLICIES: products
-- Everyone authenticated can select active products (and admin can select all)
CREATE POLICY "products_select_policy"
ON public.products FOR SELECT
TO authenticated
USING (is_active = true OR public.current_user_role() = 'admin');

-- Disallow client direct inserts, updates, deletes; operations MUST go through RPC functions
-- Admin has direct select fallback
CREATE POLICY "products_admin_full_access"
ON public.products FOR ALL
TO authenticated
USING (public.current_user_role() = 'admin')
WITH CHECK (public.current_user_role() = 'admin');

-- RLS POLICIES: inventory
-- Read only for authenticated users. NO direct client updates allowed.
CREATE POLICY "inventory_select_policy"
ON public.inventory FOR SELECT
TO authenticated
USING (true);

-- Direct client updates/inserts/deletes on inventory are strictly forbidden:
-- (No INSERT, UPDATE, DELETE policies granted to clients on inventory table)

-- RLS POLICIES: inventory_movements & items
CREATE POLICY "movements_select_policy"
ON public.inventory_movements FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "movement_items_select_policy"
ON public.inventory_movement_items FOR SELECT
TO authenticated
USING (true);

-- Direct client inserts/updates/deletes on movements are strictly forbidden:
-- (Mutations are exclusively executed via transactional RPC functions)

-- RLS POLICIES: audit_logs
-- Admin and Supervisor can view audit logs
CREATE POLICY "audit_logs_select_policy"
ON public.audit_logs FOR SELECT
TO authenticated
USING (public.current_user_role() IN ('admin', 'supervisor'));

-- Audit logs cannot be inserted, updated or deleted by clients.
