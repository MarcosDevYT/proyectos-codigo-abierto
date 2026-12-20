import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { CompareResult } from "@/lib/types";

/** Las búsquedas tardan (scraping en vivo): no se repiten solas por 5 minutos. */
const RESULTS_STALE_MS = 5 * 60 * 1000;

export function useSearch(q: string | null) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: ["search", q],
    queryFn: async () => {
      const result = await api.search(q!);
      queryClient.invalidateQueries({ queryKey: ["history"] });
      return result;
    },
    enabled: Boolean(q),
    staleTime: RESULTS_STALE_MS,
  });
}

/** Cada cuánto y cuántas veces se vuelve a pedir mientras la IA trabaja (~30 s en total). */
const AI_POLL_MS = 3_000;
const AI_MAX_POLLS = 10;

export function useCompare(url: string | null) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: ["compare", url],
    queryFn: async () => {
      const previous = queryClient.getQueryData<CompareResult>(["compare", url]);
      // Primera vez: POST (queda en el historial). Mientras la IA está
      // pendiente: poll, que no registra otra ejecución.
      if (!previous?.ai.pending) {
        const result = await api.compare(url!);
        queryClient.invalidateQueries({ queryKey: ["history"] });
        return result;
      }
      return keepPriceChanges(await api.comparePoll(url!), previous);
    },
    enabled: Boolean(url),
    staleTime: RESULTS_STALE_MS,
    refetchInterval: (query) =>
      query.state.data?.ai.pending && query.state.dataUpdateCount <= AI_MAX_POLLS ? AI_POLL_MS : false,
  });
}

/** El poll no calcula cambios de precio (no registra nada): conservamos los de la primera respuesta. */
function keepPriceChanges(next: CompareResult, previous: CompareResult): CompareResult {
  const changes = new Map(
    [previous.source, ...previous.same, ...previous.variants].map((o) => [o.id, o.priceChange ?? null] as const),
  );
  const keep = <T extends { id: string; priceChange?: unknown }>(o: T): T => ({ ...o, priceChange: changes.get(o.id) ?? null });
  return { ...next, source: keep(next.source), same: next.same.map(keep), variants: next.variants.map(keep), historyId: previous.historyId };
}

export function useOfferDetail(url: string | null) {
  return useQuery({
    queryKey: ["offer-detail", url],
    queryFn: () => api.offerDetail(url!),
    enabled: Boolean(url),
    staleTime: RESULTS_STALE_MS,
  });
}

export function useOfferHistory(id: string | null) {
  return useQuery({
    queryKey: ["offer-history", id],
    queryFn: () => api.offerHistory(id!),
    enabled: Boolean(id),
  });
}

/** Salud de las tiendas en la última hora: se refresca sola cada minuto. */
export function useStoresHealth() {
  return useQuery({ queryKey: ["stores-health"], queryFn: api.storesHealth, refetchInterval: 60_000 });
}

export function useStores() {
  return useQuery({ queryKey: ["stores"], queryFn: api.stores, staleTime: Infinity });
}

export function useHistory(limit = 20) {
  return useQuery({
    queryKey: ["history", limit],
    queryFn: () => api.history(limit),
    placeholderData: keepPreviousData,
  });
}

export function useHistoryDetail(id: number | null) {
  return useQuery({
    queryKey: ["history-detail", id],
    queryFn: () => api.historyDetail(id!),
    enabled: id !== null,
  });
}

export function useRefreshHistory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.refreshHistory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["history"] });
      queryClient.invalidateQueries({ queryKey: ["history-detail"] });
    },
  });
}

export function useDeleteHistory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.deleteHistory,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["history"] }),
  });
}
