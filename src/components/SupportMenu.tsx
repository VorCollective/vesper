'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, Coffee } from 'lucide-react';

/* Lucide dropped brand icons; the GitHub mark is drawn here so the menu keeps one. */
const Github = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/>
  </svg>
);

/*
 * One SUPPORT button in place of two pills. Ko-fi (for the original Vesper
 * project this is forked from) and the Vesper source used to sit side by side
 * in the header; both are ways to back the work, so they are one choice now.
 */
const OPTIONS = [
  {
    href: 'https://ko-fi.com/M8D41ZYW4Z',
    Icon: Coffee,
    label: 'SUPPORT ON KO-FI',
    detail: 'Tip once or monthly',
    color: 'var(--gold-primary)',
  },
  {
    href: 'https://github.com/VorCollective/vesper',
    Icon: Github,
    label: 'SOURCE ON GITHUB',
    detail: 'github.com/VorCollective/vesper',
    color: 'var(--cyan-primary)',
  },
] as const;

export default function SupportMenu({ compact = false }: { compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  // Close on a press anywhere else, or on Escape — which also hands focus back
  // to the button, so a keyboard user is not left stranded.
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={`relative pointer-events-auto ${compact ? '' : 'ml-3'}`}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen(v => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        className={`glass-panel flex items-center gap-1.5 text-[9px] font-mono tracking-widest hover:opacity-80 transition-opacity border-[var(--gold-primary)]/40 bg-[var(--gold-primary)]/10 ${
          compact ? 'px-2 py-1' : 'px-3 py-1.5 shadow-[0_0_10px_rgba(224,164,58,0.12)]'
        }`}
      >
        <div className={`${compact ? 'w-1 h-1' : 'w-1.5 h-1.5'} rounded-full bg-[var(--gold-primary)] animate-vesper-pulse`} />
        <span className="text-[var(--gold-primary)] font-bold">SUPPORT</span>
        <ChevronDown
          className={`w-2.5 h-2.5 text-[var(--gold-primary)] transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            id={menuId}
            role="menu"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-full mt-2 z-[1000] w-56 bg-[#0A0A0A]/95 backdrop-blur-md border border-[var(--gold-primary)]/25 shadow-2xl p-1"
          >
            {OPTIONS.map(({ href, Icon, label, detail, color }) => (
              <a
                key={href}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 px-2.5 py-2 hover:bg-white/5 focus:bg-white/5 focus:outline-none transition-colors"
              >
                <Icon className="w-3.5 h-3.5 shrink-0" style={{ color }} aria-hidden />
                <span className="flex flex-col min-w-0">
                  <span className="text-[10px] font-mono font-bold tracking-widest" style={{ color }}>{label}</span>
                  <span className="text-[9px] font-mono text-[var(--text-muted)] truncate">{detail}</span>
                </span>
              </a>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
