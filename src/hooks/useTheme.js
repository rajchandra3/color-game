import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'color-scheme';
const THEME_EVENT = 'ct-theme-change';
const listeners = new Set();

function getSystemPrefersDark() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function getStoredScheme() {
  try {
    const val = window.localStorage?.getItem(STORAGE_KEY);
    return val === 'light' || val === 'dark' ? val : null;
  } catch {
    return null;
  }
}

function applySchemeToDom(storedScheme, systemDark) {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', storedScheme || 'light dark');
  }
  const resolved = storedScheme || (systemDark ? 'dark' : 'light');
  document.documentElement.dataset.theme = resolved;
  return resolved;
}

function notifySameTabListeners(nextStored, nextSystemDark) {
  for (const cb of listeners) {
    cb(nextStored, nextSystemDark);
  }
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(
        new CustomEvent(THEME_EVENT, {
          detail: { storedScheme: nextStored, systemDark: nextSystemDark },
        })
      );
    } catch {
      // Ignore environments without CustomEvent
    }
  }
}

export function useTheme() {
  const [storedScheme, setStoredScheme] = useState(() =>
    typeof window !== 'undefined' ? getStoredScheme() : null
  );
  const [systemDark, setSystemDark] = useState(() =>
    typeof window !== 'undefined' ? getSystemPrefersDark() : false
  );

  const resolvedTheme = storedScheme || (systemDark ? 'dark' : 'light');

  useEffect(() => {
    applySchemeToDom(storedScheme, systemDark);
  }, [storedScheme, systemDark]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const syncListener = (nextStored, nextSystemDark) => {
      setStoredScheme(nextStored);
      setSystemDark(nextSystemDark);
    };
    listeners.add(syncListener);

    const mq =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;

    const onMediaChange = (e) => {
      // Never retroactively erase a user's stored pin when OS changes to match
      setSystemDark(Boolean(e.matches));
    };

    const onStorage = (e) => {
      if (e.key === STORAGE_KEY) {
        setStoredScheme(e.newValue === 'light' || e.newValue === 'dark' ? e.newValue : null);
      }
    };

    mq?.addEventListener?.('change', onMediaChange);
    window.addEventListener('storage', onStorage);
    return () => {
      listeners.delete(syncListener);
      mq?.removeEventListener?.('change', onMediaChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const toggleTheme = useCallback(() => {
    const currentSystemDark = getSystemPrefersDark();
    const systemScheme = currentSystemDark ? 'dark' : 'light';
    const currentRendered = storedScheme || systemScheme;
    const targetScheme = currentRendered === 'dark' ? 'light' : 'dark';

    const nextStored = targetScheme === systemScheme ? null : targetScheme;
    try {
      if (nextStored) {
        window.localStorage?.setItem(STORAGE_KEY, nextStored);
      } else {
        window.localStorage?.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignore blocked storage
    }
    setSystemDark(currentSystemDark);
    setStoredScheme(nextStored);
    applySchemeToDom(nextStored, currentSystemDark);
    notifySameTabListeners(nextStored, currentSystemDark);
  }, [storedScheme]);

  return {
    theme: resolvedTheme,
    isDark: resolvedTheme === 'dark',
    isOverride: storedScheme !== null,
    toggleTheme,
  };
}
