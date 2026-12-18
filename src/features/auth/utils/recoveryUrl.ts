export interface RecoveryUrlParams {
  accessToken: string | null;
  refreshToken: string | null;
  code: string | null;
  errorDescription: string | null;
}

/** Extracts Supabase recovery tokens, PKCE code, or error description from a deep link or URL. */
export function parseRecoveryUrl(
  rawUrl: string | null | undefined
): RecoveryUrlParams {
  if (!rawUrl) {
    return {
      accessToken: null,
      refreshToken: null,
      code: null,
      errorDescription: null,
    };
  }

  const hashPart = rawUrl.includes("#") ? rawUrl.split("#")[1] : "";
  const beforeHash = rawUrl.split("#")[0] || "";
  const queryPart = beforeHash.includes("?") ? beforeHash.split("?")[1] : "";

  const hashParams = new URLSearchParams(hashPart);
  const queryParams = new URLSearchParams(queryPart);

  return {
    accessToken:
      hashParams.get("access_token") || queryParams.get("access_token"),
    refreshToken:
      hashParams.get("refresh_token") || queryParams.get("refresh_token"),
    code: queryParams.get("code") || hashParams.get("code"),
    errorDescription:
      hashParams.get("error_description") ||
      queryParams.get("error_description"),
  };
}
