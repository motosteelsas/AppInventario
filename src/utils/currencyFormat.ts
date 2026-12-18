/** Formats a numeric value in Colombian Pesos (COP) with zero decimal places. */
export function formatCopCurrency(value: number): string {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(value);
}
