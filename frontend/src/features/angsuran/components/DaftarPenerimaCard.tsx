import { useEffect, useRef } from 'react';
import { Bell, Search } from 'lucide-react';
import { Card, CardBody, CardHeader, CardTitle, EmptyState, Input, Skeleton } from '@/components/ui';
import { formatRupiah, formatTanggal } from '@/lib/format';
import type { NotifikasiPenerimaItem } from '../hooks/useAngsuran';
import { StatusNotifPenerimaBadge } from './AngsuranBadges';

export interface DaftarPenerimaCardProps {
  daftarPenerima: readonly NotifikasiPenerimaItem[];
  selectedIds: readonly number[];
  searchQuery: string;
  isLoading: boolean;
  errorMessage?: string;
  onSearchChange: (q: string) => void;
  onToggleItem: (jadwalId: number) => void;
  onToggleAllVisible: (visibleIds: number[], shouldSelect: boolean) => void;
}

export function DaftarPenerimaCard({
  daftarPenerima,
  selectedIds,
  searchQuery,
  isLoading,
  errorMessage,
  onSearchChange,
  onToggleItem,
  onToggleAllVisible,
}: DaftarPenerimaCardProps) {
  const selectAllRef = useRef<HTMLInputElement | null>(null);
  const selectedSet = new Set(selectedIds);

  const visibleIds = daftarPenerima.map((item) => item.jadwal_id);
  const selectedVisibleCount = visibleIds.filter((id) => selectedSet.has(id)).length;
  const allVisibleSelected =
    visibleIds.length > 0 && selectedVisibleCount === visibleIds.length;
  const someVisibleSelected =
    selectedVisibleCount > 0 && selectedVisibleCount < visibleIds.length;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someVisibleSelected;
    }
  }, [someVisibleSelected]);

  return (
    <Card className="flex flex-col">
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle>Daftar Penerima</CardTitle>
        <label className="kkpris-checkbox-label text-xs font-medium text-ink-secondary">
          <input
            ref={selectAllRef}
            type="checkbox"
            className="kkpris-checkbox"
            checked={allVisibleSelected}
            disabled={visibleIds.length === 0 || isLoading}
            onChange={(e) => onToggleAllVisible(visibleIds, e.target.checked)}
          />
          <span>Pilih Semua ({daftarPenerima.length})</span>
        </label>
      </CardHeader>

      <div className="border-b border-border px-4 py-3 sm:px-5">
        <div role="search" className="relative">
          <label htmlFor="cari-penerima-notif" className="sr-only">
            Cari penerima tagihan
          </label>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted"
          />
          <Input
            id="cari-penerima-notif"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari nama, no anggota, atau pembiayaan"
            className="pl-9"
          />
        </div>
        {errorMessage ? (
          <p role="alert" className="mt-2 text-xs font-medium text-status-danger">
            {errorMessage}
          </p>
        ) : null}
      </div>

      <CardBody className="flex-1 p-0">
        {isLoading ? (
          <div className="space-y-3 p-4 sm:p-5" aria-busy="true">
            {Array.from({ length: 4 }).map((_, idx) => (
              <Skeleton key={idx} className="h-14 w-full" />
            ))}
          </div>
        ) : daftarPenerima.length === 0 ? (
          <div className="p-4 sm:p-5">
            <EmptyState
              icon={<Bell className="h-6 w-6" aria-hidden="true" />}
              title="Tidak ada tagihan jatuh tempo"
              description="Tidak ditemukan angsuran aktif belum lunas yang cocok dengan pencarian Anda."
            />
          </div>
        ) : (
          <ul className="max-h-[28rem] divide-y divide-border overflow-y-auto">
            {daftarPenerima.map((item) => {
              const checked = selectedSet.has(item.jadwal_id);
              const inisial = item.anggota_nama.trim().slice(0, 1).toUpperCase() || 'A';
              return (
                <li key={item.jadwal_id}>
                  <label className="kkpris-checkbox-label w-full justify-between px-4 py-3 transition-colors duration-150 hover:bg-surface-subtle sm:px-5">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <input
                        type="checkbox"
                        className="kkpris-checkbox"
                        checked={checked}
                        onChange={() => onToggleItem(item.jadwal_id)}
                      />
                      <span
                        aria-hidden="true"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-tint text-sm font-bold text-brand"
                      >
                        {inisial}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-ink">
                          {item.anggota_nama} ({item.anggota_no})
                        </p>
                        <p className="truncate text-xs text-ink-secondary">
                          WA: {item.no_hp} • {item.no_pembiayaan} (Ke-{item.angsuran_ke}:{' '}
                          <span className="uang-tabular font-semibold text-ink">
                            {formatRupiah(item.jumlah_angsuran)}
                          </span>{' '}
                          • JT {formatTanggal(item.jatuh_tempo, { gaya: 'pendek' })})
                        </p>
                      </div>
                    </div>
                    <div className="shrink-0">
                      <StatusNotifPenerimaBadge sudahDikirim={item.sudah_dikirim} />
                    </div>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}
