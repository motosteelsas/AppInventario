import {
  formatColombiaDate,
  getColombiaDateRangeBounds,
} from "@/utils/dateFormat";

describe("formatColombiaDate (Zona horaria America/Bogota)", () => {
  it("convierte correctamente un timestamp UTC a hora de Colombia (UTC-5)", () => {
    // 15:39 UTC equivale exactamente a 10:39 en Colombia (UTC-5)
    expect(formatColombiaDate("2026-12-05T15:39:00.000Z")).toBe("05/12/2026 10:39");
  });

  it("incluye segundos cuando withSeconds es true", () => {
    expect(
      formatColombiaDate("2026-12-05T15:39:42.000Z", { withSeconds: true })
    ).toBe("05/12/2026 10:39:42");
  });

  it("maneja correctamente el cambio de día al restar 5 horas (madrugada UTC)", () => {
    // 02:15 UTC del 5 de diciembre corresponde a 21:15 del 4 de diciembre en Colombia
    expect(formatColombiaDate("2026-12-05T02:15:00.000Z")).toBe("04/12/2026 21:15");
  });

  it("normaliza la medianoche en Colombia como 00:xx y no 24:xx", () => {
    // 05:05 UTC equivale a 00:05 en Colombia
    expect(formatColombiaDate("2026-12-05T05:05:00.000Z")).toBe("05/12/2026 00:05");
  });

  it("acepta instancias Date directamente", () => {
    const date = new Date("2026-06-15T18:30:10.000Z");
    expect(formatColombiaDate(date)).toBe("15/06/2026 13:30");
  });

  it("retorna guión largo para valores nulos, indefinidos o fechas inválidas", () => {
    expect(formatColombiaDate(null)).toBe("—");
    expect(formatColombiaDate(undefined)).toBe("—");
    expect(formatColombiaDate("")).toBe("—");
    expect(formatColombiaDate("fecha-invalida")).toBe("—");
  });

  it("usa el fallback determinista UTC-5 si Intl.DateTimeFormat lanza error", () => {
    const spy = jest.spyOn(Intl, "DateTimeFormat").mockImplementation(() => {
      throw new Error("Intl unavailable");
    });

    expect(formatColombiaDate("2026-12-05T15:39:07.000Z")).toBe("05/12/2026 10:39");
    expect(
      formatColombiaDate("2026-12-05T15:39:07.000Z", { withSeconds: true })
    ).toBe("05/12/2026 10:39:07");

    spy.mockRestore();
  });
});

describe("getColombiaDateRangeBounds (Filtros de fecha UTC-5)", () => {
  // 2026-12-10T02:00:00Z = 2026-12-09 21:00 en Colombia
  const referenceNow = new Date("2026-12-10T02:00:00.000Z");

  it("retorna objeto vacío cuando el preset es all", () => {
    expect(getColombiaDateRangeBounds("all", undefined, undefined, referenceNow)).toEqual({});
  });

  it("calcula el día calendario correcto de Colombia para today", () => {
    const res = getColombiaDateRangeBounds("today", undefined, undefined, referenceNow);
    expect(res).toEqual({
      startDate: "2026-12-09T05:00:00.000Z",
      endDate: "2026-12-10T04:59:59.999Z",
    });
  });

  it("calcula inicio de mes y últimos 7 días en hora Colombia", () => {
    expect(getColombiaDateRangeBounds("month", undefined, undefined, referenceNow)).toEqual({
      startDate: "2026-12-01T05:00:00.000Z",
      endDate: "2026-12-10T04:59:59.999Z",
    });
    expect(getColombiaDateRangeBounds("7d", undefined, undefined, referenceNow)).toEqual({
      startDate: "2026-12-03T05:00:00.000Z",
      endDate: "2026-12-10T04:59:59.999Z",
    });
  });

  it("soporta fechas personalizadas válidas YYYY-MM-DD", () => {
    expect(
      getColombiaDateRangeBounds("custom", "2026-12-01", "2026-12-05", referenceNow)
    ).toEqual({
      startDate: "2026-12-01T05:00:00.000Z",
      endDate: "2026-12-06T04:59:59.999Z",
    });
  });

  it("descarta fechas imposibles o malformadas sin lanzar excepción", () => {
    expect(
      getColombiaDateRangeBounds("custom", "2026-99-99", "2026-02-30", referenceNow)
    ).toEqual({
      startDate: undefined,
      endDate: undefined,
    });
  });
});
