import { createClient } from "@supabase/supabase-js";
import { Platform } from "react-native";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "@/constants/config";
import { LargeSecureStore } from "@/lib/storage";
import { fetchWithTimeout } from "@/utils/fetchWithTimeout";
import { Database } from "@/types/database";

export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: LargeSecureStore,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: Platform.OS === "web",
  },
  global: {
    fetch: fetchWithTimeout,
  },
});
