const AUTH_ERROR_TRANSLATIONS: Array<[RegExp, string]> = [
  [
    /invalid login credentials|invalid_credentials/i,
    "Credenciales inválidas. Verifique su correo y contraseña.",
  ],
  [
    /email not confirmed/i,
    "Debe confirmar su correo electrónico antes de iniciar sesión.",
  ],
  [
    /user already registered|already been registered/i,
    "Este correo electrónico ya se encuentra registrado.",
  ],
  [
    /password should be at least/i,
    "La contraseña debe tener al menos 6 caracteres.",
  ],
  [
    /too many requests|rate limit|over_email_send_rate_limit/i,
    "Demasiados intentos. Por favor espere un momento e intente de nuevo.",
  ],
  [
    /failed to fetch|network|abort/i,
    "No fue posible conectar con el servidor. Verifique su conexión a internet.",
  ],
  [
    /user not found/i,
    "No se encontró ninguna cuenta registrada con ese correo.",
  ],
];

/**
 * Traduce mensajes de error estándar de Supabase Auth al español para la interfaz.
 */
export function translateAuthError(
  error: unknown,
  fallbackMessage = "Ocurrió un error de autenticación."
): string {
  const raw =
    typeof error === "string"
      ? error
      : error && typeof error === "object" && "message" in error
        ? String((error as { message?: unknown }).message || "")
        : "";

  const matched = AUTH_ERROR_TRANSLATIONS.find(([pattern]) => pattern.test(raw));
  if (matched) return matched[1];
  return raw.trim() || fallbackMessage;
}
