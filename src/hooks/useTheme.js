import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'color-scheme';
const THEME_EVENT = 'ct-theme-change';
const listeners = new Set();

export function getTimeBasedScheme(date = new Date()) {
  const hour = date.getHours();
  return hour >= 6 && hour < 19 ? 'light' : 'dark';
}

function getStoredScheme() {
  try {
    const val = window.localStorage?.getItem(STORAGE_KEY);
    return val === 'light' || val === 'dark' ? val : null;
  } catch {
    return null;
  }
}

function applySchemeToDom(storedScheme, autoScheme) {
  const resolved = storedScheme || autoScheme || getTimeBasedScheme();
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', resolved);
  }
  document.documentElement.dataset.theme = resolved;
  return resolved;
}

function notifySameTabListeners(nextStored, nextAutoScheme) {
  for (const cb of listeners) {
    cb(nextStored, nextAutoScheme);
  }
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(
        new CustomEvent(THEME_EVENT, {
          detail: { storedScheme: nextStored, autoScheme: nextAutoScheme },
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
  const [autoScheme, setAutoScheme] = useState(() => getTimeBasedScheme());

  const resolvedTheme = storedScheme || autoScheme;

  useEffect(() => {
    applySchemeToDom(storedScheme, autoScheme);
  }, [storedScheme, autoScheme]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const syncListener = (nextStored, nextAuto) => {
      setStoredScheme(nextStored);
      setAutoScheme(nextAuto);
    };
    listeners.add(syncListener);

    const refreshAutoScheme = () => {
      setAutoScheme(getTimeBasedScheme());
    };

    const intervalId = window.setInterval(refreshAutoScheme, 60_000);
    const onStorage = (e) => {
      if (e.key === STORAGE_KEY) {
        setStoredScheme(e.newValue === 'light' || e.newValue === 'dark' ? e.newValue : null);
      }
    };

    window.addEventListener('storage', onStorage);
    document.addEventListener('visibilitychange', refreshAutoScheme);
    return () => {
      listeners.delete(syncListener);
      window.clearInterval(intervalId);
      window.removeEventListener('storage', onStorage);
      document.removeEventListener('visibilitychange', refreshAutoScheme);
    };
  }, []);

  const setThemeScheme = useCallback((targetScheme) => {
    const currentAuto = getTimeBasedScheme();
    if (targetScheme !== 'light' && targetScheme !== 'dark') {
      try {
        window.localStorage?.removeItem(STORAGE_KEY);
      } catch {
        // Ignore blocked storage
      }
      setAutoScheme(currentAuto);
      setStoredScheme(null);
      applySchemeToDom(null, currentAuto);
      notifySameTabListeners(null, currentAuto);
      return;
    }
    try {
      window.localStorage?.setItem(STORAGE_KEY, targetScheme);
    } catch {
      // Ignore blocked storage
    }
    setAutoScheme(currentAuto);
    setStoredScheme(targetScheme);
    applySchemeToDom(targetScheme, currentAuto);
    notifySameTabListeners(targetScheme, currentAuto);
  }, []);

  const toggleTheme = useCallback(() => {
    const currentAuto = getTimeBasedScheme();
    const currentRendered = storedScheme || currentAuto;
    const targetScheme = currentRendered === 'dark' ? 'light' : 'dark';
    setThemeScheme(targetScheme);
  }, [storedScheme, setThemeScheme]);

  const resetToAutoTheme = useCallback(() => {
    setThemeScheme('auto');
  }, [setThemeScheme]);

  return {
    theme: resolvedTheme,
    isDark: resolvedTheme === 'dark',
    isOverride: storedScheme !== null,
    toggleTheme,
    setThemeScheme,
    resetToAutoTheme,
  };
}
