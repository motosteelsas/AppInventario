import { useRef, useState } from "react";
import {
  InactiveProductItem,
  productService,
} from "@/features/products/services/productService";
import { useFeedback } from "@/context/FeedbackContext";

interface FetchTrashOptions {
  searchTerm?: string;
  append?: boolean;
  offset?: number;
}

/**
 * Manages logical trash listing, search pagination, and restoration state for inactive products.
 */
export function useProductTrash(pageSize: number) {
  const { showToast } = useFeedback();
  const [inactiveProducts, setInactiveProducts] = useState<
    InactiveProductItem[]
  >([]);
  const [pendingRestore, setPendingRestore] =
    useState<InactiveProductItem | null>(null);
  const [isRestoring, setIsRestoring] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [nextOffset, setNextOffset] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const requestSeqRef = useRef(0);

  const fetchInactiveProducts = async ({
    searchTerm = "",
    append = false,
    offset = 0,
  }: FetchTrashOptions = {}) => {
    const requestId = ++requestSeqRef.current;
    if (!append) {
      setIsLoading(true);
    }

    try {
      setError(null);
      const requestOffset = append ? offset : 0;
      const data = await productService.getInactiveProducts(searchTerm, {
        limit: pageSize,
        offset: requestOffset,
      });

      if (requestId !== requestSeqRef.current) return;

      if (append) {
        setInactiveProducts((prev) => {
          const seen = new Set(prev.map((p) => p.id));
          return [...prev, ...data.filter((p) => !seen.has(p.id))];
        });
      } else {
        setInactiveProducts(data);
      }
      setNextOffset(requestOffset + data.length);
      setHasMore(data.length === pageSize);
    } catch (err: any) {
      if (requestId === requestSeqRef.current) {
        setError(err?.message || "Error al cargar la papelera de productos.");
      }
    } finally {
      if (requestId === requestSeqRef.current) {
        setIsLoading(false);
        setIsRefreshing(false);
        setIsLoadingMore(false);
      }
    }
  };

  const resetPagination = () => {
    setNextOffset(0);
    setHasMore(false);
    setIsLoading(true);
  };

  const loadMore = (searchTerm: string) => {
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    fetchInactiveProducts({
      searchTerm,
      append: true,
      offset: nextOffset,
    });
  };

  const refresh = (searchTerm: string) => {
    setIsRefreshing(true);
    fetchInactiveProducts({ searchTerm });
  };

  const confirmRestoreProduct = async (searchTerm: string) => {
    if (!pendingRestore) return;
    try {
      setIsRestoring(true);
      await productService.restoreProduct(pendingRestore.id);
      showToast(
        `Producto "${pendingRestore.name}" restaurado al catálogo.`,
        "success"
      );
      setPendingRestore(null);
      await fetchInactiveProducts({ searchTerm, append: false, offset: 0 });
    } catch (err: any) {
      showToast(err?.message || "No se pudo restaurar el producto.", "error");
      setPendingRestore(null);
    } finally {
      setIsRestoring(false);
    }
  };

  return {
    inactiveProducts,
    pendingRestore,
    setPendingRestore,
    isRestoring,
    isLoading,
    isRefreshing,
    isLoadingMore,
    hasMore,
    error,
    fetchInactiveProducts,
    resetPagination,
    loadMore,
    refresh,
    confirmRestoreProduct,
  };
}
