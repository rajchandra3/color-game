import { useCallback, useEffect, useState } from 'react';

export const AUTO_NEXT_STORAGE_KEY = 'color_tile_auto_next_v1';
const AUTO_NEXT_EVENT = 'ct-auto-next-change';

export function readAutoNextPreference(win = typeof window !== 'undefined' ? window : null) {
  try {
    return win?.localStorage?.getItem(AUTO_NEXT_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function writeAutoNextPreference(enabled, win = typeof window !== 'undefined' ? window : null) {
  const next = Boolean(enabled);
  try {
    if (next) {
      win?.localStorage?.setItem(AUTO_NEXT_STORAGE_KEY, '1');
    } else {
      win?.localStorage?.removeItem(AUTO_NEXT_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
  if (win && typeof win.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
    win.dispatchEvent(new CustomEvent(AUTO_NEXT_EVENT, { detail: { autoNext: next } }));
  }
  return next;
}

export function useAutoNext() {
  const [autoNext, setAutoNextState] = useState(() => readAutoNextPreference());

  useEffect(() => {
    const onChange = (e) => {
      if (typeof e?.detail?.autoNext === 'boolean') {
        setAutoNextState(e.detail.autoNext);
      } else {
        setAutoNextState(readAutoNextPreference());
      }
    };
    window.addEventListener(AUTO_NEXT_EVENT, onChange);
    return () => window.removeEventListener(AUTO_NEXT_EVENT, onChange);
  }, []);

  const setAutoNext = useCallback((nextVal) => {
    const persisted = writeAutoNextPreference(nextVal);
    setAutoNextState(persisted);
    return persisted;
  }, []);

  const toggleAutoNext = useCallback(() => {
    return setAutoNext(!readAutoNextPreference());
  }, [setAutoNext]);

  return { autoNext, setAutoNext, toggleAutoNext };
}
