export interface VariantRow {
  id: string;
  variant: string;
  initialCost: string;
  salePrice: string;
  initialQuantity: string;
}

export const SUGGESTED_BRANDS = [
  "Universal",
  "Yamaha",
  "Bajaj",
  "Honda",
  "Suzuki",
  "AKT",
  "TVS",
  "Kawasaki",
  "KTM",
];

export const SUGGESTED_VARIANTS = [
  "Cromada",
  "Negra",
  "Negro-Cromado",
  "Negro-Azul",
  "Negro-Rojo",
  "Negro-Dorado",
  "Dorada",
  "Plateada",
];

/** Builds a blank variant row, optionally pre-filled with a preset and base prices. */
export function createEmptyVariantRow(
  variant = "",
  initialCost = "",
  salePrice = ""
): VariantRow {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    variant,
    initialCost,
    salePrice,
    initialQuantity: "",
  };
}
