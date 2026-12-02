import { FileQuestion } from 'lucide-react';
import { Link } from 'react-router';
import { useAuth } from '@/app/authContext';
import { getHomePathByRole } from '@/components/layout/navigation';

export function NotFoundPage() {
  const { user } = useAuth();
  const tujuan = user ? getHomePathByRole(user.peran) : '/login';

  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-12">
      <div className="w-full max-w-md rounded-xl border border-border bg-surface p-8 text-center shadow-[var(--shadow-card)]">
        <div
          aria-hidden="true"
          className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-lg border border-brand/15 bg-brand-tint text-brand"
        >
          <FileQuestion className="h-5 w-5" />
        </div>
        <h1 className="text-xl font-bold text-ink">404 — Halaman Tidak Ditemukan</h1>
        <p className="mt-2 text-sm text-ink-secondary">
          Halaman yang Anda cari tidak tersedia atau telah dipindahkan.
        </p>
        <div className="mt-6">
          <Link
            to={tujuan}
            className="inline-flex min-h-11 sm:min-h-10 items-center justify-center rounded-lg bg-brand px-5 text-sm font-medium text-brand-ink transition-colors hover:bg-brand-hover"
          >
            Kembali ke Beranda
          </Link>
        </div>
      </div>
    </main>
  );
}
