export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export const DEFAULT_INFINITE_PAGE_SIZE = 20;

export function hitungHalamanBerikutnya<T>(
  lastPage: PaginatedResponse<T>,
  allPages: readonly PaginatedResponse<T>[],
): number | undefined {
  return lastPage.next ? allPages.length + 1 : undefined;
}

export function gabungkanHalamanInfinite<T>(
  pages?: readonly PaginatedResponse<T>[],
): { items: T[]; totalCount: number } {
  if (!pages || pages.length === 0) {
    return { items: [], totalCount: 0 };
  }
  const items: T[] = [];
  for (const page of pages) {
    items.push(...page.results);
  }
  return {
    items,
    totalCount: pages[0]?.count ?? items.length,
  };
}
