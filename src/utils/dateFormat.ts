/**
 * Formatea una fecha/hora (ISO string o Date) garantizando siempre
 * la zona horaria oficial de Colombia (America/Bogota, UTC-5),
 * sin importar la zona horaria del dispositivo o navegador.
 */
export function formatColombiaDate(
  input: string | Date | null | undefined,
  options?: { withSeconds?: boolean }
): string {
  if (!input) return "—";

  const date = input instanceof Date ? input : new Date(input);
  if (isNaN(date.getTime())) return "—";

  try {
    const parts = new Intl.DateTimeFormat("es-CO", {
      timeZone: "America/Bogota",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).formatToParts(date);

    const getPart = (type: string) =>
      parts.find((p) => p.type === type)?.value || "00";

    const day = getPart("day");
    const month = getPart("month");
    const year = getPart("year");
    const rawHour = getPart("hour");
    const hour = rawHour === "24" ? "00" : rawHour;
    const minute = getPart("minute");
    const second = getPart("second");

    return options?.withSeconds
      ? `${day}/${month}/${year} ${hour}:${minute}:${second}`
      : `${day}/${month}/${year} ${hour}:${minute}`;
  } catch {
    // Fallback determinista UTC-5 (Colombia no usa horario de verano)
    const colombiaTime = new Date(date.getTime() - 5 * 60 * 60 * 1000);
    const pad = (n: number) => String(n).padStart(2, "0");
    const day = pad(colombiaTime.getUTCDate());
    const month = pad(colombiaTime.getUTCMonth() + 1);
    const year = colombiaTime.getUTCFullYear();
    const hour = pad(colombiaTime.getUTCHours());
    const minute = pad(colombiaTime.getUTCMinutes());
    const second = pad(colombiaTime.getUTCSeconds());

    return options?.withSeconds
      ? `${day}/${month}/${year} ${hour}:${minute}:${second}`
      : `${day}/${month}/${year} ${hour}:${minute}`;
  }
}

export type DateRangePreset = "all" | "today" | "7d" | "month" | "custom";

/**
 * Calcula límites ISO UTC equivalentes a días calendario en Colombia (America/Bogota, UTC-5)
 * para filtrar consultas en Supabase por rango de fechas.
 */
export function getColombiaDateRangeBounds(
  preset: DateRangePreset,
  customStart?: string,
  customEnd?: string,
  now: Date = new Date()
): { startDate?: string; endDate?: string } {
  if (preset === "all") return {};

  const bogotaOffsetMs = 5 * 60 * 60 * 1000;
  const bogotaNow = new Date(now.getTime() - bogotaOffsetMs);
  const pad = (n: number) => String(n).padStart(2, "0");

  const toBogotaDayStr = (d: Date) =>
    `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;

  const toUtcStartIso = (yyyyMmDd: string) =>
    new Date(`${yyyyMmDd}T00:00:00.000-05:00`).toISOString();

  const toUtcEndIso = (yyyyMmDd: string) =>
    new Date(`${yyyyMmDd}T23:59:59.999-05:00`).toISOString();

  const isValidCalendarDate = (raw?: string): raw is string => {
    if (!raw) return false;
    const trimmed = raw.trim();
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
    if (!match) return false;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return false;
    const check = new Date(Date.UTC(year, month - 1, day));
    return (
      !isNaN(check.getTime()) &&
      check.getUTCFullYear() === year &&
      check.getUTCMonth() === month - 1 &&
      check.getUTCDate() === day
    );
  };

  if (preset === "custom") {
    return {
      startDate: isValidCalendarDate(customStart)
        ? toUtcStartIso(customStart.trim())
        : undefined,
      endDate: isValidCalendarDate(customEnd)
        ? toUtcEndIso(customEnd.trim())
        : undefined,
    };
  }

  const todayStr = toBogotaDayStr(bogotaNow);

  if (preset === "today") {
    return {
      startDate: toUtcStartIso(todayStr),
      endDate: toUtcEndIso(todayStr),
    };
  }

  if (preset === "7d") {
    const startBogota = new Date(bogotaNow.getTime() - 6 * 24 * 60 * 60 * 1000);
    return {
      startDate: toUtcStartIso(toBogotaDayStr(startBogota)),
      endDate: toUtcEndIso(todayStr),
    };
  }

  // "month": desde el día 1 del mes actual en Colombia
  const monthStartStr = `${bogotaNow.getUTCFullYear()}-${pad(
    bogotaNow.getUTCMonth() + 1
  )}-01`;
  return {
    startDate: toUtcStartIso(monthStartStr),
    endDate: toUtcEndIso(todayStr),
  };
}
