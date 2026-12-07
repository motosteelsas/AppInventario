# MOTO STEEL INVENTORY — MANUAL DE INSTALACIÓN, CONFIGURACIÓN Y DESPLIEGUE

**Sistema:** Moto Steel Inventory  
**Plataforma Objetivo:** Android Mobile App  
**Versiones Principales:** React Native 0.88.1, Expo SDK 58, TypeScript, Supabase / PostgreSQL.  
**Zona Horaria de Negocio:** America/Bogota  

---

## 1. REQUISITOS PREVIOS

- **Node.js**: v20.x o v22.x LTS (Recomendado >= 22.13.0).
- **npm** o **bun** instalado.
- Cuenta o instancia activa en **Supabase** (Local mediante Supabase CLI o en la nube).
- Para pruebas en Android: Emulador Android (Android Studio) o dispositivo físico con Expo Go / APK de desarrollo.

---

## 2. CONFIGURACIÓN DEL BACKEND (SUPABASE)

### 2.1 Aplicar Migraciones en PostgreSQL
En la consola SQL de tu proyecto Supabase o mediante la CLI de Supabase, ejecuta en orden los siguientes archivos SQL:

1. **`supabase/migrations/20261126000001_initial_schema.sql`**:
   - Crea enums, tablas (`profiles`, `warehouses`, `products`, `inventory`, `inventory_movements`, `inventory_movement_items`, `audit_logs`), índices y activa **Row Level Security (RLS)**.
2. **`supabase/migrations/20261126000002_rpc_functions.sql`**:
   - Crea los procedimientos transaccionales PL/pgSQL: `create_inventory_movement`, `create_product`, `update_product`, `delete_product`, `get_inventory`, `get_inventory_summary`, `get_product_movements`, `update_user_role` y `deactivate_user`.
3. **`supabase/seed.sql`**:
   - Registra la **Bodega Principal Moto Steel** e instala el trigger de sincronización `handle_new_user`.

### 2.2 Despliegue de la Edge Function Administrativa
Para permitir la creación segura de usuarios sin exponer la `SUPABASE_SERVICE_ROLE_KEY` en la aplicación móvil:

```bash
# Desplegar con Supabase CLI:
supabase functions deploy create-user --no-verify-jwt
```
Asegúrate de que las variables de entorno de Supabase (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) estén configuradas en las secrets de tu proyecto.

---

## 3. CONFIGURACIÓN DE LA APLICACIÓN MÓVIL

### 3.1 Variables de Entorno
Crea un archivo `.env` en la raíz del proyecto (basado en `.env.example`):

```bash
EXPO_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=tu-anon-key-publica
```

> **IMPORTANTE DE SEGURIDAD:** Nunca agregues `SUPABASE_SERVICE_ROLE_KEY` a la aplicación móvil. La app móvil únicamente utiliza `EXPO_PUBLIC_SUPABASE_ANON_KEY`.

### 3.2 Comandos de Ejecución

1. **Instalación de paquetes:**
   ```bash
   npm install
   ```

2. **Verificación de Tipos TypeScript:**
   ```bash
   npm run typecheck
   ```

3. **Iniciar Servidor de Desarrollo:**
   ```bash
   npm run start
   ```

4. **Ejecutar en Emulador o Dispositivo Android:**
   ```bash
   npm run android
   ```

5. **Compilación / Build de Producción para Android (EAS Build):**
   ```bash
   npx eas-cli build --platform android --profile production
   ```

---

## 4. MATRIZ DE ROLES Y PERMISOS DEL SISTEMA

| Funcionalidad / Módulo | Administrador | Supervisor | Personal de Bodega |
| :--- | :---: | :---: | :---: |
| **Inicio de Sesión y Perfil** | ✅ Total | ✅ Total | ✅ Total |
| **Consultar Existencias y Catálogo** | ✅ Total | ✅ Total | ✅ Total |
| **Crear Productos Nuevos** | ✅ Sí | ❌ No | ✅ Sí |
| **Editar Datos de Productos Existentes** | ✅ Sí | ❌ No | ❌ No |
| **Eliminar Lógicamente Productos** | ✅ Sí | ❌ No | ✅ Sí |
| **Registrar Entradas de Mercancía** | ✅ Sí | ❌ No | ✅ Sí |
| **Registrar Salidas de Inventario** | ✅ Sí | ❌ No | ✅ Sí |
| **Registrar Ajustes (+ / -)** | ✅ Sí | ❌ No | ✅ Sí |
| **Consultar Historial de Movimientos** | ✅ Total | ✅ Total | ✅ Total |
| **Generar y Exportar Reportes PDF** | ✅ Total | ✅ Total | ❌ No |
| **Consultar Personal de la Empresa** | ✅ Total | ✅ Total | ❌ No |
| **Crear Usuarios** | ✅ Todos los roles | ✅ Solo Supervisor y Bodega | ❌ No |
| **Asignar / Cambiar Roles** | ✅ Todos los roles | ✅ Solo a Supervisor y Bodega | ❌ No |
| **Desactivar Cuentas de Usuario** | ✅ Sí (excepto último admin) | ✅ Solo a Supervisor y Bodega | ❌ No |
| **Consultar Registros de Auditoría** | ✅ Sí | ✅ Sí | ❌ No |

---

## 5. REGLAS FUNDAMENTALES DE INTEGRIDAD GARANTIZADAS

1. **Existencias No Negativas:** PostgreSQL bloquea a nivel de restricción (`CHECK (quantity >= 0)`) cualquier operación que resulte en stock negativo.
2. **Costo Promedio Ponderado Móvil:** Se recalcula atómicamente en cada entrada o ajuste positivo. Las salidas y ajustes negativos valoran al costo promedio vigente.
3. **Bloqueo FOR UPDATE:** Mitiga condiciones de carrera en salidas simultáneas de inventario sin riesgo de *deadlocks*.
4. **Idempotencia:** Evita registros duplicados ante reintentos de red.
5. **Inmutabilidad:** Los movimientos confirmados son inmutables en la base de datos.
