import { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Button } from './Button';
import { Spinner } from './Spinner';

export interface TableColumn<T> {
  key: string;
  header: string;
  /** Rata kanan + tabular-nums untuk nominal Rupiah dan angka. */
  numeric?: boolean;
  className?: string;
  render: (row: T, index: number) => ReactNode;
}

export interface TableProps<T> {
  caption: string;
  columns: readonly TableColumn<T>[];
  rows: readonly T[];
  rowKey: (row: T, index: number) => string | number;
  /** Ubah tabel menjadi kartu bertumpuk saat kontainer < 40rem (default: true). */
  stackedOnMobile?: boolean;
  /** Aktifkan scroll internal mandiri (header sticky + overscroll contain, default: true). */
  scrollable?: boolean;
  /** Total seluruh data dari server untuk footer ringkas. */
  totalCount?: number;
  /** Satuan item pada footer ringkas (mis. "anggota", "transaksi"). */
  itemLabel?: string;
  /** Masih ada halaman berikutnya untuk infinite scroll. */
  hasNextPage?: boolean;
  /** Sedang memuat halaman berikutnya. */
  isFetchingNextPage?: boolean;
  /** Dipanggil otomatis saat scroll mendekati bawah atau saat klik tombol cadangan "Muat lainnya". */
  onLoadMore?: () => void;
  className?: string;
}

/**
 * Tabel data responsif semantik (AGENTS.md 7.F & modern-web-guidance/responsive-table):
 * - Header hijau tua solid sticky saat scroll internal.
 * - Gridlines tegas antar-kolom & antar-baris untuk keterbacaan data keuangan.
 * - Infinite scroll otomatis dalam kontainer + tombol cadangan "Muat lainnya" untuk aksesibilitas keyboard.
 */
export function Table<T>({
  caption,
  columns,
  rows,
  rowKey,
  stackedOnMobile = true,
  scrollable = true,
  totalCount,
  itemLabel = 'data',
  hasNextPage = false,
  isFetchingNextPage = false,
  onLoadMore,
  className,
}: TableProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!hasNextPage || !onLoadMore || typeof IntersectionObserver === 'undefined') {
      return;
    }
    const container = containerRef.current;
    const sentinel = sentinelRef.current;
    if (!container || !sentinel) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting) && !isFetchingNextPage) {
          onLoadMore();
        }
      },
      {
        root: scrollable ? container : null,
        rootMargin: '120px',
      },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, onLoadMore, scrollable]);

  const tampilkanFooter = totalCount !== undefined || hasNextPage || isFetchingNextPage;
  const jumlahTotal = totalCount ?? rows.length;

  return (
    <div className={cn('w-full', className)}>
      <div
        ref={containerRef}
        tabIndex={0}
        role="region"
        aria-label={caption}
        className={cn(
          'kkpris-table-container',
          scrollable && 'kkpris-table-scroll',
        )}
      >
        <table className={cn('kkpris-table', stackedOnMobile && 'kkpris-table-stacked')}>
          <caption className="sr-only">{caption}</caption>
          <thead className="sticky top-0 z-10">
            <tr className="bg-brand text-brand-ink">
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={cn(
                    'whitespace-nowrap border-r border-b border-brand-divider border-b-brand-hover px-3.5 py-3 text-xs font-semibold tracking-normal last:border-r-0',
                    col.numeric ? 'text-right' : 'text-left',
                    col.className,
                  )}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="bg-surface text-sm text-ink">
            {rows.map((row, rowIndex) => (
              <tr
                key={rowKey(row, rowIndex)}
                className="bg-surface transition-colors duration-150 even:bg-surface-subtle/70 hover:bg-brand-tint/35"
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    data-label={col.header}
                    className={cn(
                      'border-r border-b border-border px-3.5 py-3 align-middle last:border-r-0',
                      col.numeric && 'uang-tabular whitespace-nowrap text-right font-medium',
                      col.className,
                    )}
                  >
                    {col.render(row, rowIndex)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>

        {hasNextPage && onLoadMore && (
          <div ref={sentinelRef} className="h-1 w-full" aria-hidden="true" />
        )}
      </div>

      {tampilkanFooter && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-border bg-surface-subtle/60 px-4 py-2.5">
          <div className="flex items-center gap-2 text-xs text-ink-secondary">
            <span>
              Menampilkan <strong className="uang-tabular text-ink">{rows.length}</strong> dari{' '}
              <strong className="uang-tabular text-ink">{jumlahTotal}</strong> {itemLabel}
            </span>
            {isFetchingNextPage && (
              <span className="inline-flex items-center gap-1.5 text-brand">
                <Spinner size="sm" decorative />
                <span>Memuat data lainnya…</span>
              </span>
            )}
          </div>

          {hasNextPage && onLoadMore && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              loading={isFetchingNextPage}
              loadingText="Memuat…"
              onClick={onLoadMore}
            >
              Muat lainnya
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
