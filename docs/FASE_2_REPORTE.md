# FASE 2: INFORME TÉCNICO DE BACKEND Y BASE DE DATOS
**Proyecto:** Moto Steel Inventory  
**Motor:** PostgreSQL / Supabase  
**Fecha:** 26 de Noviembre de 2026  

---

## 1. Resumen de Implementación

En esta fase se diseñó e implementó la capa de backend y persistencia relacional en PostgreSQL/Supabase, satisfaciendo estrictamente todos los requisitos de integridad transaccional, seguridad por roles y reglas de negocio para Moto Steel.

---

## 2. Componentes Desarrollados

### 2.1 Cliente Supabase Seguro (`src/lib/supabase.ts`, `src/lib/storage.ts`)
- Adaptador de almacenamiento personalizado utilizando **Expo Secure Store** (`LargeSecureStore`) para persistencia segura de tokens y credenciales de sesión.
- Separación de responsabilidades: los tokens sensibles residen en SecureStore; la aplicación móvil utiliza exclusivamente la clave anónima pública (`EXPO_PUBLIC_SUPABASE_ANON_KEY`).
- **Nunca se incluye `SUPABASE_SERVICE_ROLE_KEY` en la aplicación móvil.**

### 2.2 Migración DDL y Modelado Relacional (`supabase/migrations/20261126000001_initial_schema.sql`)
Se definieron las tablas normalizadas con tipos numéricos de alta precisión para dinero y existencias (`NUMERIC(14,4)` y `NUMERIC(16,4)`):
1. **`profiles`**: Gestión de usuarios asociados a `auth.users`, roles (`admin`, `supervisor`, `warehouse`), estado activo y marcas temporales en zona horaria `America/Bogota`.
2. **`warehouses`**: Almacenes físicos (iniciando con la Bodega Principal, preparado para multi-bodega).
3. **`products`**: Productos identificados por ID técnico interno generado automáticamente (`UUID`), nombre y descripción opcional. **Sin SKU, sin códigos de barras, sin proveedores, sin stock mínimo y sin categorías**, según lo exigido.
4. **`inventory`**: Relación producto-bodega con restricción estricta de no negatividad (`CHECK (quantity >= 0)` y `CHECK (average_cost >= 0)`).
5. **`inventory_movements`**: Encabezado de movimientos con número consecutivo autoincremental (`BIGINT GENERATED ALWAYS AS IDENTITY`), tipo (`receipt`, `issue`, `adjustment_in`, `adjustment_out`), referencia, notas justificativas, usuario responsable y clave de **idempotencia**.
6. **`inventory_movement_items`**: Detalle del movimiento con producto, cantidad, costo unitario y costo total.
7. **`audit_logs`**: Trazabilidad completa con usuario, acción, entidad, `old_values` y `new_values` en formato JSONB.

### 2.3 Row Level Security (RLS)
- RLS activado en todas las tablas expuestas.
- Las tablas `inventory`, `inventory_movements` e `inventory_movement_items` son de **solo lectura** directa para clientes (`SELECT`).
- Se bloquean inserciones, actualizaciones y eliminaciones directas desde el cliente en `inventory` y `inventory_movements`. Toda mutación se procesa obligatoriamente a través de funciones RPC transaccionales.

### 2.4 Lógica de Negocio en Funciones RPC (`supabase/migrations/20261126000002_rpc_functions.sql`)
Se implementaron con `SECURITY DEFINER` y `SET search_path = public`:
1. **`create_inventory_movement`**:
   - Bloqueo de filas mediante `FOR UPDATE` ordenado por `product_id ASC` para erradicar condiciones de carrera (*race conditions*) y evitar *deadlocks*.
   - Verificación de no permitir salidas superiores al stock disponible.
   - Cálculo automático de **Costo Promedio Ponderado Móvil**:
     $$\text{Nuevo Costo Promedio} = \frac{(\text{Existencias Anteriores} \times \text{Costo Anterior}) + (\text{Cantidad Recibida} \times \text{Costo de Entrada})}{\text{Existencias Anteriores} + \text{Cantidad Recibida}}$$
   - Exigencia obligatoria de justificación para ajustes positivos y negativos.
   - Soporte para claves de idempotencia (reintentos seguros de red).
   - Rollback transaccional íntegro ante cualquier falla.
2. **`create_product`**, **`update_product`**, **`delete_product`**:
   - Administrador puede crear, actualizar y eliminar.
   - Personal de bodega puede crear y eliminar lógicamente productos.
   - Personal de bodega **no puede** modificar datos generales de productos existentes.
   - Eliminación puramente **lógica** (`is_active = false`) para conservar el historial íntegro.
3. **`update_user_role`**, **`deactivate_user`**:
   - Prohíbe que un usuario modifique sus propios permisos o desactive su propia cuenta.
   - Un Supervisor **no puede** crear administradores, asignar el rol Administrador ni desactivar administradores.
   - Impide desactivar o despojar de permisos al último Administrador activo del sistema.
4. **`get_inventory`**, **`get_inventory_summary`**, **`get_product_movements`**:
   - Consultas de existencias consolidadas, valorización total e historial kardex por producto.

### 2.5 Edge Function Administrativa (`supabase/functions/create-user/index.ts`)
- Módulo seguro para la creación de usuarios en Supabase Auth mediante `auth.admin.createUser`.
- Aplica las validaciones de roles y registra la creación en `audit_logs`.

### 2.6 Seed SQL (`supabase/seed.sql`)
- Registro de la **Bodega Principal Moto Steel**.
- Trigger de sincronización automática `handle_new_user` entre `auth.users` y `profiles`.

---

## 3. Pruebas y Verificación

1. **Chequeo de Tipos TypeScript (`npm run typecheck`):**
   - **Resultado:** 0 errores.
2. **Definiciones TypeScript (`src/types/database.ts`):**
   - Todas las tablas, filas, inserciones, actualizaciones y funciones RPC quedaron tipadas con TypeScript estricto.

---

## 4. Próximos Pasos (Fase 3)

Una vez aprobada esta fase, iniciaremos la **FASE 3 — Autenticación y permisos**:
- Pantallas de autenticación: Inicio de sesión (`app/(auth)/login.tsx`) y Recuperación de contraseña (`app/(auth)/forgot-password.tsx`).
- Contexto de autenticación (`useAuth`, `AuthProvider`) con persistencia segura y obtención reactiva del perfil/rol.
- Protección de rutas en Expo Router con redirecciones automáticas según rol (`(admin)`, `(supervisor)`, `(warehouse)`).
