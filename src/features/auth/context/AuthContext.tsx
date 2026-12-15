import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { authService, UserProfile } from "@/features/auth/services/authService";
import { LargeSecureStore } from "@/lib/storage";

const PROFILE_CACHE_KEY = "motosteel_cached_profile_v1";
export const AUTH_BOOTSTRAP_TIMEOUT_MS = 6_000;

interface AuthContextType {
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  role: UserProfile["role"] | null;
  isLoading: boolean;
  isPasswordRecovery: boolean;
  clearPasswordRecovery: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function readCachedProfile(userId: string): Promise<UserProfile | null> {
  try {
    const raw = await LargeSecureStore.getItem(PROFILE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { userId?: string; profile?: UserProfile };
    if (
      parsed?.userId === userId &&
      parsed?.profile?.id === userId &&
      parsed?.profile?.is_active === true
    ) {
      return parsed.profile;
    }
    return null;
  } catch {
    return null;
  }
}

async function writeCachedProfile(userId: string, userProfile: UserProfile | null) {
  try {
    if (userProfile && userProfile.is_active) {
      await LargeSecureStore.setItem(
        PROFILE_CACHE_KEY,
        JSON.stringify({ userId, profile: userProfile })
      );
    } else {
      await LargeSecureStore.removeItem(PROFILE_CACHE_KEY);
    }
  } catch {
    // No bloquear autenticación si el almacenamiento local falla
  }
}

async function clearCachedProfile() {
  try {
    await LargeSecureStore.removeItem(PROFILE_CACHE_KEY);
  } catch {
    // Ignorar error de limpieza de caché
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      const hash = window.location?.hash || "";
      const search = window.location?.search || "";
      return (
        hash.includes("type=recovery") ||
        search.includes("type=recovery")
      );
    }
    return false;
  });

  const isMountedRef = useRef(true);
  const profileRef = useRef<UserProfile | null>(null);
  const inFlightProfileRef = useRef<{
    userId: string;
    promise: Promise<UserProfile | null>;
  } | null>(null);

  const updateProfileState = (nextProfile: UserProfile | null) => {
    profileRef.current = nextProfile;
    if (isMountedRef.current) {
      setProfile(nextProfile);
    }
  };

  const loadProfile = async (currentUserId: string): Promise<UserProfile | null> => {
    // Evitar consultas duplicadas simultáneas para el mismo usuario (getSession + INITIAL_SESSION/SIGNED_IN)
    if (inFlightProfileRef.current?.userId === currentUserId) {
      return inFlightProfileRef.current.promise;
    }

    const requestPromise = (async () => {
      try {
        const userProfile = await authService.fetchUserProfile(currentUserId);
        updateProfileState(userProfile);
        await writeCachedProfile(currentUserId, userProfile);
        return userProfile;
      } catch (err) {
        console.error("Error al cargar perfil:", err);
        if (!profileRef.current || profileRef.current.id !== currentUserId) {
          updateProfileState(null);
        }
        return null;
      } finally {
        if (inFlightProfileRef.current?.userId === currentUserId) {
          inFlightProfileRef.current = null;
        }
      }
    })();

    inFlightProfileRef.current = {
      userId: currentUserId,
      promise: requestPromise,
    };

    return requestPromise;
  };

  useEffect(() => {
    isMountedRef.current = true;
    let bootstrapCompleted = false;

    const finishLoading = () => {
      bootstrapCompleted = true;
      clearTimeout(safetyTimer);
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    };

    // Timeout de seguridad para evitar que el arranque quede atrapado indefinidamente si la red o Supabase se cuelgan
    const safetyTimer = setTimeout(() => {
      if (!bootstrapCompleted) {
        console.warn("Tiempo de espera agotado en arranque de autenticación.");
        finishLoading();
      }
    }, AUTH_BOOTSTRAP_TIMEOUT_MS);

    // 1. Obtener sesión activa al iniciar
    supabase.auth
      .getSession()
      .then(async ({ data: { session: initialSession } }) => {
        if (!isMountedRef.current) return;

        setSession(initialSession);
        setUser(initialSession?.user ?? null);

        if (initialSession?.user) {
          const userId = initialSession.user.id;
          // Hidratar desde caché si existe para mostrar la app inmediatamente y revalidar en segundo plano
          const cachedProfile = await readCachedProfile(userId);
          if (cachedProfile && isMountedRef.current) {
            updateProfileState(cachedProfile);
            finishLoading();
            void loadProfile(userId);
            return;
          }

          await loadProfile(userId);
        } else {
          updateProfileState(null);
        }

        finishLoading();
      })
      .catch((err) => {
        console.error("Error al recuperar sesión inicial:", err);
        finishLoading();
      });

    // 2. Suscribirse a cambios de estado de autenticación
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, currentSession) => {
      if (!isMountedRef.current) return;

      if (event === "PASSWORD_RECOVERY") {
        setIsPasswordRecovery(true);
      } else if (event === "SIGNED_OUT") {
        setIsPasswordRecovery(false);
      }

      setSession(currentSession);
      setUser(currentSession?.user ?? null);

      if (currentSession?.user) {
        const userId = currentSession.user.id;
        // En refrescos automáticos de token no bloquear ni repetir query si el perfil ya está cargado
        if (event === "TOKEN_REFRESHED" && profileRef.current?.id === userId) {
          finishLoading();
          return;
        }
        if (event === "INITIAL_SESSION" && !profileRef.current) {
          const cachedProfile = await readCachedProfile(userId);
          if (cachedProfile && isMountedRef.current) {
            updateProfileState(cachedProfile);
            finishLoading();
            void loadProfile(userId);
            return;
          }
        }
        await loadProfile(userId);
      } else {
        updateProfileState(null);
        await clearCachedProfile();
      }

      finishLoading();
    });

    return () => {
      isMountedRef.current = false;
      clearTimeout(safetyTimer);
      subscription.unsubscribe();
    };
  }, []);

  const signIn = async (email: string, password: string) => {
    const { user: loggedInUser } = await authService.signIn(email, password);
    if (loggedInUser) {
      const userProfile = await authService.fetchUserProfile(loggedInUser.id);
      if (userProfile && !userProfile.is_active) {
        await clearCachedProfile();
        await authService.signOut();
        throw new Error("Esta cuenta de usuario ha sido desactivada. Contacte a un administrador.");
      }
      updateProfileState(userProfile);
      await writeCachedProfile(loggedInUser.id, userProfile);
    }
  };

  const signOut = async () => {
    setIsLoading(true);
    try {
      setIsPasswordRecovery(false);
      await clearCachedProfile();
      await authService.signOut();
      updateProfileState(null);
      setSession(null);
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  const clearPasswordRecovery = () => {
    setIsPasswordRecovery(false);
  };

  const refreshProfile = async () => {
    if (user) {
      await loadProfile(user.id);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        role: profile?.role ?? null,
        isLoading,
        isPasswordRecovery,
        clearPasswordRecovery,
        signIn,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth debe ser utilizado dentro de un AuthProvider");
  }
  return context;
}
