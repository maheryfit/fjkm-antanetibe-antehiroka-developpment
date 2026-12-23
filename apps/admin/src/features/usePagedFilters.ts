import { useState } from 'react';

/** Ce que l'API renvoie en `meta` d'une liste paginée. */
interface PageMeta {
  total?: number;
  totalPages?: number;
}

/**
 * État commun des listes : filtres, retour à la page 1 quand un filtre change, et les propriétés du pied de page (`paging`).
 * Chaque page y ajoute ses propres filtres ; page et taille de page sont toujours là.
 */
export function usePagedFilters<F extends { page: number; pageSize: number }>(initial: F) {
  const [filters, setFilters] = useState<F>(initial);
  const change = (patch: Partial<F>) => setFilters((current) => ({ ...current, page: 1, ...patch }));
  const paging = (meta: unknown) => {
    const { total = 0, totalPages = 1 } = (meta as PageMeta | undefined) ?? {};
    return {
      page: filters.page,
      pageSize: filters.pageSize,
      total,
      totalPages,
      onPage: (page: number) => setFilters({ ...filters, page }),
      onPageSize: (pageSize: number) => change({ pageSize } as Partial<F>),
    };
  };
  return { filters, setFilters, change, paging };
}
