export const CATALOG_PAGE_SIZE = 24;

export interface PageWindow<T> {
  items: T[];
  page: number;
  pages: number;
  total: number;
  pageSize: number;
}

export type PageToken = number | '…';

/**
 * Build compact 1-based page numbers with ellipses for long catalogues
 * (e.g. `1 2 3 4 … 99` near the start, `1 … 49 50 51 … 99` in the middle).
 */
export function pageTokens(current: number, total: number): PageToken[] {
  const pages = Math.max(0, Math.floor(total));
  if (pages <= 0) return [];
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);

  const page = Math.min(pages, Math.max(1, Math.floor(Number.isFinite(current) ? current : 1) || 1));

  if (page <= 3) return [1, 2, 3, 4, '…', pages];
  if (page === 4) return [1, 2, 3, 4, 5, '…', pages];
  if (page >= pages - 2) return [1, '…', pages - 3, pages - 2, pages - 1, pages];
  if (page === pages - 3) return [1, '…', pages - 4, pages - 3, pages - 2, pages - 1, pages];

  return [1, '…', page - 1, page, page + 1, '…', pages];
}

/** Clamp a 1-based page onto a list. Empty lists still report page 1 of 1. */
export function paginate<T>(items: T[], page: number, pageSize = CATALOG_PAGE_SIZE): PageWindow<T> {
  const size = Math.max(1, Math.floor(pageSize) || 1);
  const total = items.length;
  const pages = Math.max(1, Math.ceil(total / size));
  const current = Math.min(pages, Math.max(1, Math.floor(Number.isFinite(page) ? page : 1) || 1));
  const start = (current - 1) * size;
  return {
    items: items.slice(start, start + size),
    page: current,
    pages,
    total,
    pageSize: size
  };
}
