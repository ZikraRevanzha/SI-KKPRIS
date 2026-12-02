import { useEffect, useRef, useState, type RefObject } from 'react';
import { ArrowUp } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { backToTopMotionProps } from '@/lib/motion';

export interface BackToTopButtonProps {
  sentinelRef: RefObject<HTMLDivElement | null>;
  mainRef: RefObject<HTMLElement | null>;
}

/**
 * Tombol Kembali ke Atas berbasis IntersectionObserver
 * (modern-web-guidance/scroll-position-aware-elements).
 */
export function BackToTopButton({ sentinelRef, mainRef }: BackToTopButtonProps) {
  const [visible, setVisible] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === 'undefined') {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) {
          return;
        }
        const melewatiAtas = !entry.isIntersecting && entry.boundingClientRect.top < 0;
        setVisible(melewatiAtas);
      },
      { threshold: 0 },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [sentinelRef]);

  useEffect(() => {
    if (!visible && document.activeElement === buttonRef.current) {
      mainRef.current?.focus({ preventScroll: true });
    }
  }, [visible, mainRef]);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: prefersReduced ? 'auto' : 'smooth',
    });
    mainRef.current?.focus({ preventScroll: true });
  };

  return (
    <AnimatePresence initial={false}>
      {visible && (
        <motion.button
          ref={buttonRef}
          key="back-to-top"
          type="button"
          onClick={scrollToTop}
          title="Kembali ke atas"
          aria-label="Kembali ke atas halaman"
          {...backToTopMotionProps}
          className="fixed right-5 bottom-5 z-30 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg border border-border-input bg-surface text-ink shadow-[var(--shadow-card-hover)] transition-colors hover:border-brand hover:bg-brand-tint hover:text-brand sm:h-10 sm:w-10"
        >
          <ArrowUp className="h-4 w-4" aria-hidden="true" />
        </motion.button>
      )}
    </AnimatePresence>
  );
}
