import { useRef, useState } from "react";
import {
  productService,
  ProductInventoryItem,
} from "@/features/products/services/productService";
import { useDebouncedScheduler } from "@/hooks/useDebouncedCallback";

export const CATALOG_PICKER_FETCH_LIMIT = 80;

interface UseCatalogSearchOptions {
  transform?: (items: ProductInventoryItem[]) => ProductInventoryItem[];
  getWarehouseId?: () => string | null;
}

/**
 * Provides bounded initial catalog storage and debounced remote search
 * for product picker forms without loading full catalogs at mount.
 */
export function useCatalogSearch({
  transform,
  getWarehouseId,
}: UseCatalogSearchOptions = {}) {
  const [catalog, setCatalog] = useState<ProductInventoryItem[]>([]);
  const [isSearchingCatalog, setIsSearchingCatalog] = useState(false);
  const initialCatalogRef = useRef<ProductInventoryItem[]>([]);
  const searchSeqRef = useRef(0);
  const { schedule, cancel } = useDebouncedScheduler(280);

  const applyItems = (items: ProductInventoryItem[]) =>
    transform ? transform(items) : items;

  const setInitialCatalog = (items: ProductInventoryItem[]) => {
    const mapped = applyItems(items);
    initialCatalogRef.current = mapped;
    setCatalog(mapped);
  };

  const handleCatalogSearchChange = (rawTerm: string) => {
    const clean = rawTerm.trim();
    if (!clean) {
      cancel();
      searchSeqRef.current++;
      setIsSearchingCatalog(false);
      setCatalog(initialCatalogRef.current);
      return;
    }

    const requestId = ++searchSeqRef.current;
    setIsSearchingCatalog(true);
    schedule(async () => {
      try {
        const results = await productService.getProductsWithInventory(clean, {
          limit: CATALOG_PICKER_FETCH_LIMIT,
          warehouseId: getWarehouseId?.() ?? null,
        });
        if (requestId === searchSeqRef.current) {
          setCatalog(applyItems(results));
        }
      } catch (err) {
        console.error("Error buscando productos para el selector:", err);
      } finally {
        if (requestId === searchSeqRef.current) {
          setIsSearchingCatalog(false);
        }
      }
    });
  };

  return {
    catalog,
    isSearchingCatalog,
    setInitialCatalog,
    handleCatalogSearchChange,
  };
}
