import { LogOut, X } from 'lucide-react';
import { motion } from 'motion/react';
import { NavLink } from 'react-router';
import { Spinner } from '@/components/ui';
import { cn } from '@/lib/cn';
import { indicatorTransition } from '@/lib/motion';
import type { NavigationItem } from './navigation';

export interface SidebarNavProps {
  items: readonly NavigationItem[];
  collapsed?: boolean;
  layoutIdPrefix?: string;
  enableLayoutAnimation?: boolean;
  onNavigate?: () => void;
  onLogout: () => void;
  isLoggingOut: boolean;
  showCloseButton?: boolean;
  onClose?: () => void;
}

export function SidebarNav({
  items,
  collapsed = false,
  layoutIdPrefix = 'default',
  enableLayoutAnimation = true,
  onNavigate,
  onLogout,
  isLoggingOut,
  showCloseButton = false,
  onClose,
}: SidebarNavProps) {
  return (
    <div className="flex h-full flex-col bg-brand text-brand-ink">
      <div
        className={cn(
          'flex h-16 shrink-0 items-center border-b border-brand-hover',
          collapsed ? 'justify-center px-2' : 'justify-between gap-3 px-4',
        )}
      >
        <div className={cn('flex min-w-0 items-center', !collapsed && 'gap-3')}>
          <div
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent text-sm font-bold text-accent-ink"
          >
            KK
          </div>
          <div
            className={cn(
              'min-w-0 transition-opacity duration-150',
              collapsed ? 'sr-only opacity-0' : 'opacity-100',
            )}
          >
            <p className="truncate text-sm font-bold leading-tight tracking-tight text-brand-ink">
              SI-KKPRIS
            </p>
            <p className="truncate text-xs text-brand-muted">SMKN 1 Kota Solok</p>
          </div>
        </div>

        {showCloseButton && onClose && (
          <button
            type="button"
            onClick={onClose}
            autoFocus
            aria-label="Tutup menu navigasi"
            className="inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-brand-muted transition-colors hover:bg-brand-hover hover:text-brand-ink focus-visible:outline-accent"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </div>

      <nav
        aria-label="Navigasi utama"
        className={cn('flex-1 py-4', collapsed ? 'overflow-visible px-2' : 'overflow-y-auto px-3')}
      >
        <ul className="space-y-1">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.id}>
                <NavLink
                  to={item.to}
                  end={item.to === '/dashboard' || item.to === '/beranda'}
                  onClick={onNavigate}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    cn(
                      'group relative flex min-h-11 items-center rounded-lg text-sm font-medium transition-colors duration-150 focus-visible:outline-accent',
                      collapsed ? 'justify-center px-0' : 'gap-3 px-3 py-2.5',
                      isActive
                        ? 'bg-brand-active font-semibold text-brand-ink'
                        : 'text-brand-muted hover:bg-brand-hover hover:text-brand-ink',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive &&
                        (enableLayoutAnimation ? (
                          <motion.span
                            layoutId={`sidebar-active-${layoutIdPrefix}`}
                            transition={indicatorTransition}
                            aria-hidden="true"
                            className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-accent"
                          />
                        ) : (
                          <span
                            aria-hidden="true"
                            className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-accent"
                          />
                        ))}
                      <Icon
                        className={cn(
                          'h-5 w-5 shrink-0 transition-colors',
                          isActive
                            ? 'text-accent'
                            : 'text-brand-muted group-hover:text-brand-ink',
                        )}
                        aria-hidden="true"
                      />
                      <span
                        className={cn(
                          'transition-opacity duration-150',
                          collapsed ? 'sr-only opacity-0' : 'truncate opacity-100',
                        )}
                      >
                        {item.label}
                      </span>
                      {collapsed && (
                        <span aria-hidden="true" className="kkpris-sidebar-tooltip">
                          {item.label}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className={cn('border-t border-brand-hover p-3', collapsed && 'px-2')}>
        <button
          type="button"
          onClick={onLogout}
          disabled={isLoggingOut}
          aria-busy={isLoggingOut || undefined}
          aria-label="Keluar dari sistem"
          title={collapsed ? 'Keluar dari sistem' : undefined}
          className={cn(
            'group relative flex min-h-11 w-full cursor-pointer items-center rounded-lg text-sm font-medium text-brand-muted transition-colors duration-150 hover:bg-brand-hover hover:text-brand-ink disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-accent',
            collapsed ? 'justify-center px-0' : 'gap-3 px-3 py-2.5',
          )}
        >
          {isLoggingOut ? (
            <>
              <Spinner size="sm" decorative />
              <span
                className={cn(
                  'transition-opacity duration-150',
                  collapsed ? 'sr-only opacity-0' : 'opacity-100',
                )}
              >
                Keluar…
              </span>
            </>
          ) : (
            <>
              <LogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span
                className={cn(
                  'transition-opacity duration-150',
                  collapsed ? 'sr-only opacity-0' : 'opacity-100',
                )}
              >
                Keluar
              </span>
              {collapsed && (
                <span aria-hidden="true" className="kkpris-sidebar-tooltip">
                  Keluar dari sistem
                </span>
              )}
            </>
          )}
        </button>
      </div>
    </div>
  );
}
