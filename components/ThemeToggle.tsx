'use client';

import { useSyncExternalStore } from 'react';
import { Moon, Sun } from 'lucide-react';

const STORAGE_KEY = 'color-scheme';

function getSystemScheme(): 'light' | 'dark' {
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

function getResolvedTheme(): 'light' | 'dark' {
  if (typeof document === 'undefined') return 'light';
  const attr = document.documentElement.dataset.theme;
  if (attr === 'dark' || attr === 'light') return attr;
  return getSystemScheme();
}

function subscribeTheme(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
  const onSystemChange = () => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored !== 'light' && stored !== 'dark') {
        document.documentElement.dataset.theme = getSystemScheme();
      }
    } catch {
      document.documentElement.dataset.theme = getSystemScheme();
    }
    callback();
  };
  const onThemeEvent = () => callback();
  mq?.addEventListener?.('change', onSystemChange);
  window.addEventListener('storage', onThemeEvent);
  window.addEventListener('newsletter-theme-change', onThemeEvent);
  return () => {
    mq?.removeEventListener?.('change', onSystemChange);
    window.removeEventListener('storage', onThemeEvent);
    window.removeEventListener('newsletter-theme-change', onThemeEvent);
  };
}

export default function ThemeToggle() {
  const theme = useSyncExternalStore(
    subscribeTheme,
    getResolvedTheme,
    () => 'light' as const,
  );

  const handleToggle = () => {
    const current = getResolvedTheme();
    const target: 'light' | 'dark' = current === 'dark' ? 'light' : 'dark';
    const systemNow = getSystemScheme();
    const meta = document.querySelector('meta[name="color-scheme"]');

    if (target === systemNow) {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // ignore storage errors
      }
      meta?.setAttribute('content', 'light dark');
    } else {
      try {
        localStorage.setItem(STORAGE_KEY, target);
      } catch {
        // ignore storage errors
      }
      meta?.setAttribute('content', target);
    }

    document.documentElement.dataset.theme = target;
    window.dispatchEvent(new Event('newsletter-theme-change'));
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-pressed={theme === 'dark'}
      aria-label={theme === 'dark' ? 'Passer au thème clair' : 'Passer au thème sombre'}
      title={theme === 'dark' ? 'Passer au thème clair' : 'Passer au thème sombre'}
      className="inline-flex min-h-9 min-w-9 shrink-0 items-center justify-center rounded-[2px] border border-rule-control bg-transparent text-ink transition-[transform,background-color,border-color] duration-150 ease-[var(--ease-out)] hover:border-ink hover:bg-subtle active:scale-95"
    >
      {theme === 'dark' ? (
        <Sun className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4" aria-hidden="true" />
      )}
    </button>
  );
}
