const envUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const envAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (
  process.env.NODE_ENV !== "test" &&
  (!envUrl || !envAnonKey)
) {
  console.error(
    "Configuración incompleta: faltan EXPO_PUBLIC_SUPABASE_URL o EXPO_PUBLIC_SUPABASE_ANON_KEY."
  );
}

export const SUPABASE_URL = envUrl || "https://your-project.supabase.co";
export const SUPABASE_ANON_KEY = envAnonKey || "public-anon-key";
export const BUSINESS_TIMEZONE = "America/Bogota";
