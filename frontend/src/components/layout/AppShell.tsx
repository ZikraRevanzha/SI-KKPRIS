import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useLocation, useNavigate, useOutlet } from 'react-router';
import { useAuth } from '@/app/authContext';
import { TopProgress, useToast } from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatTanggal } from '@/lib/format';
import { pageOutInVariants } from '@/lib/motion';
import { BackToTopButton } from './BackToTopButton';
import { getNavigationByRole, getPageTitleByPath } from './navigation';
import { SidebarNav } from './SidebarNav';
import { Topbar } from './Topbar';

const SIDEBAR_STORAGE_KEY = 'kkpris.sidebar.collapsed';

function bacaStatusSidebarAwal(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

/**
 * Membekukan elemen outlet rute yang sedang keluar selama animasi exit berlangsung
 * sehingga crossfade out-in tidak langsung menukar konten sebelum animasi selesai.
 */
function FrozenOutlet() {
  const outlet = useOutlet();
  const [frozen] = useState(() => outlet);
  return <>{frozen}</>;
}

export function AppShell() {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const drawerId = useId();
  const drawerRef = useRef<HTMLDialogElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const topSentinelRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(bacaStatusSidebarAwal);

  const menuItems = useMemo(() => (user ? getNavigationByRole(user.peran) : []), [user]);
  const judulHalaman = useMemo(() => getPageTitleByPath(location.pathname), [location.pathname]);

  const tanggalHariIni = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return formatTanggal(`${y}-${m}-${d}`, { gaya: 'pendek' });
  }, []);

  const toggleSidebarCollapse = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Abaikan jika penyimpanan browser dibatasi
      }
      return next;
    });
  }, []);

  const tutupDrawer = useCallback(() => {
    const dialog = drawerRef.current;
    if (dialog?.open) {
      if (typeof dialog.close === 'function') {
        dialog.close();
      } else {
        dialog.removeAttribute('open');
      }
    }
    setDrawerOpen(false);
  }, []);

  const bukaDrawer = useCallback(() => {
    const dialog = drawerRef.current;
    if (dialog && !dialog.open) {
      if (typeof dialog.showModal === 'function') {
        dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
      setDrawerOpen(true);
    }
  }, []);

  useEffect(() => {
    const dialog = drawerRef.current;
    if (dialog?.open && typeof dialog.close === 'function') {
      dialog.close();
    }
  }, [location.pathname]);

  useEffect(() => {
    const dialog = drawerRef.current;
    if (!dialog) {
      return;
    }
    const handleClose = () => setDrawerOpen(false);
    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, []);

  const handleLogout = useCallback(async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      showToast({
        title: 'Berhasil keluar',
        description: 'Sesi Anda telah diakhiri dengan aman.',
        variant: 'info',
      });
      void navigate('/login', { replace: true, state: null });
    } finally {
      setIsLoggingOut(false);
    }
  }, [logout, navigate, showToast]);

  return (
    <div className="min-h-dvh bg-canvas text-ink lg:flex">
      <a
        href="#konten-utama"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-accent-ink focus:shadow-[var(--shadow-dialog)]"
      >
        Lompat ke konten utama
      </a>

      <TopProgress />

      <aside
        className={cn(
          'hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:shrink-0 lg:flex-col',
          'border-r border-brand-hover bg-brand text-brand-ink transition-[width] duration-200 ease-out',
          sidebarCollapsed ? 'lg:w-[4.5rem]' : 'lg:w-[15.5rem]',
        )}
      >
        <SidebarNav
          items={menuItems}
          collapsed={sidebarCollapsed}
          layoutIdPrefix="desktop"
          onLogout={() => void handleLogout()}
          isLoggingOut={isLoggingOut}
        />
      </aside>

      <dialog
        ref={drawerRef}
        id={drawerId}
        aria-label="Menu navigasi utama"
        className="kkpris-drawer lg:hidden"
        onClick={(event) => {
          if (sheetRef.current && !sheetRef.current.contains(event.target as Node)) {
            tutupDrawer();
          }
        }}
      >
        <div ref={sheetRef} className="kkpris-drawer-panel">
          <SidebarNav
            items={menuItems}
            enableLayoutAnimation={false}
            onNavigate={tutupDrawer}
            onLogout={() => void handleLogout()}
            isLoggingOut={isLoggingOut}
            showCloseButton
            onClose={tutupDrawer}
          />
        </div>
      </dialog>

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          judulHalaman={judulHalaman}
          tanggalHariIni={tanggalHariIni}
          user={user}
          drawerId={drawerId}
          drawerOpen={drawerOpen}
          onOpenDrawer={bukaDrawer}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={toggleSidebarCollapse}
        />

        <main
          ref={mainRef}
          id="konten-utama"
          tabIndex={-1}
          className="mx-auto w-full max-w-7xl flex-1 px-4 pt-5 pb-16 sm:px-6 sm:pt-6 sm:pb-12 lg:px-8 focus:outline-none"
        >
          <div ref={topSentinelRef} className="h-px w-full" aria-hidden="true" />
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              variants={pageOutInVariants}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              <FrozenOutlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <BackToTopButton sentinelRef={topSentinelRef} mainRef={mainRef} />
    </div>
  );
}
