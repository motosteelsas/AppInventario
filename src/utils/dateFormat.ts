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
