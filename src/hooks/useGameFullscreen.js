import { useCallback, useEffect, useRef, useState } from 'react';

export const PLAYABLE_BASE_PATHS = Object.freeze([
  '/color-tile/',
  '/daily/',
  '/blitz/',
  '/games/2048/',
  '/games/stack-tower-3d/',
  '/games/block-fit/',
  '/games/word-sprint/',
  '/games/marble-tilt-3d/',
  '/games/cube-runner-3d/',
  '/games/world-cricket-league/',
  '/games/memory-pulse/',
  '/games/tile-match/',
  '/games/reaction-tap/',
  '/games/snake-zen/',
]);

const GAME_ID_TO_BASE_PATH = Object.freeze({
  'color-tile': '/color-tile/',
  'color-tile-daily': '/daily/',
  'color-tile-blitz': '/blitz/',
  classic: '/color-tile/',
  daily: '/daily/',
  blitz: '/blitz/',
  2048: '/games/2048/',
  'stack-tower-3d': '/games/stack-tower-3d/',
  'block-fit': '/games/block-fit/',
  'word-sprint': '/games/word-sprint/',
  'marble-tilt-3d': '/games/marble-tilt-3d/',
  'cube-runner-3d': '/games/cube-runner-3d/',
  'world-cricket-league': '/games/world-cricket-league/',
  'memory-pulse': '/games/memory-pulse/',
  'tile-match': '/games/tile-match/',
  'reaction-tap': '/games/reaction-tap/',
  'snake-zen': '/games/snake-zen/',
});

export function resolvePlayableRoute(pathname = '') {
  if (typeof pathname !== 'string' || !pathname.trim()) return null;
  let normalized = pathname.trim().replace(/\/index\.html$/i, '/');
  if (!normalized.startsWith('/')) normalized = `/${normalized}`;
  if (!normalized.endsWith('/')) normalized = `${normalized}/`;

  let isPlayPath = false;
  let basePath = normalized;
  if (/\/play\/$/i.test(normalized)) {
    isPlayPath = true;
    basePath = normalized.replace(/play\/$/i, '');
  }

  if (!PLAYABLE_BASE_PATHS.includes(basePath)) {
    return null;
  }

  return {
    basePath,
    playPath: `${basePath}play/`,
    isPlayPath,
  };
}

export function isDirectPlayLocation(win = typeof window !== 'undefined' ? window : null) {
  if (!win?.location) return false;
  const route = resolvePlayableRoute(win.location.pathname || '');
  if (route?.isPlayPath) return true;
  try {
    const params = new URLSearchParams(win.location.search || '');
    return params.get('play') === '1' || params.get('focus') === '1';
  } catch {
    return false;
  }
}

function buildCleanSearch(rawSearch = '') {
  if (!rawSearch) return '';
  try {
    const params = new URLSearchParams(rawSearch);
    params.delete('focus');
    params.delete('play');
    const serialized = params.toString();
    return serialized ? `?${serialized}` : '';
  } catch {
    return '';
  }
}

export function buildDirectPlayUrl(
  win = typeof window !== 'undefined' ? window : null,
  { gameId = '', originFallback = 'https://games.rajchandra.me' } = {}
) {
  const route = resolvePlayableRoute(win?.location?.pathname || '');
  const playPath =
    route?.playPath ||
    `${GAME_ID_TO_BASE_PATH[gameId] || '/games/snake-zen/'}play/`;
  const origin =
    win?.location?.origin && win.location.origin !== 'null'
      ? win.location.origin
      : originFallback;
  const cleanSearch = route ? buildCleanSearch(win?.location?.search || '') : '';
  const hash = route ? win?.location?.hash || '' : '';
  return `${origin}${playPath}${cleanSearch}${hash}`;
}

export function syncPlayUrl(
  active,
  win = typeof window !== 'undefined' ? window : null,
  { mode = 'push' } = {}
) {
  if (!win?.location || !win?.history) return false;
  const route = resolvePlayableRoute(win.location.pathname || '');
  if (!route) return false;

  const targetPath = active ? route.playPath : route.basePath;
  const cleanSearch = buildCleanSearch(win.location.search || '');
  const hash = win.location.hash || '';
  const nextUrl = `${targetPath}${cleanSearch}${hash}`;
  const currentUrl = `${win.location.pathname || ''}${win.location.search || ''}${hash}`;

  if (currentUrl === nextUrl) return false;

  try {
    const fn = mode === 'replace' ? win.history.replaceState : win.history.pushState;
    fn?.call(win.history, { ghDirectPlay: Boolean(active) }, '', nextUrl);
    return true;
  } catch {
    return false;
  }
}

export function useGameFullscreen(
  initial = false,
  { allowDirectPlay = true, onPopExit = null } = {}
) {
  const [isFullscreen, setIsFullscreen] = useState(
    () => Boolean(initial) || (Boolean(allowDirectPlay) && isDirectPlayLocation())
  );
  const userExitedRef = useRef(false);
  const isFullscreenRef = useRef(isFullscreen);
  isFullscreenRef.current = isFullscreen;
  const onPopExitRef = useRef(onPopExit);
  onPopExitRef.current = onPopExit;

  const enterFullscreen = useCallback(() => {
    userExitedRef.current = false;
    setIsFullscreen(true);
    syncPlayUrl(true, typeof window !== 'undefined' ? window : null, { mode: 'push' });
  }, []);

  const exitFullscreen = useCallback(() => {
    userExitedRef.current = true;
    setIsFullscreen(false);
    syncPlayUrl(false, typeof window !== 'undefined' ? window : null, { mode: 'replace' });
  }, []);

  const requestAutoFullscreen = useCallback(() => {
    if (!userExitedRef.current) {
      setIsFullscreen(true);
      syncPlayUrl(true, typeof window !== 'undefined' ? window : null, { mode: 'replace' });
    }
  }, []);

  const resetExitPreference = useCallback(() => {
    userExitedRef.current = false;
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onPopState = () => {
      const route = resolvePlayableRoute(window.location.pathname || '');
      if (!route) return;
      const nextOpen = isDirectPlayLocation(window);
      userExitedRef.current = !nextOpen;
      if (!nextOpen && isFullscreenRef.current && typeof onPopExitRef.current === 'function') {
        onPopExitRef.current();
      }
      setIsFullscreen(nextOpen);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  return {
    isFullscreen,
    enterFullscreen,
    exitFullscreen,
    requestAutoFullscreen,
    resetExitPreference,
  };
}

export function useFocusPlayUrlSync(focusMode, setFocusMode, { onPopExit = null } = {}) {
  const prevFocusRef = useRef(focusMode);
  const fromPopStateRef = useRef(false);
  const focusModeRef = useRef(focusMode);
  focusModeRef.current = focusMode;
  const onPopExitRef = useRef(onPopExit);
  onPopExitRef.current = onPopExit;

  useEffect(() => {
    if (prevFocusRef.current === focusMode) return;
    prevFocusRef.current = focusMode;
    if (fromPopStateRef.current) {
      fromPopStateRef.current = false;
      return;
    }
    syncPlayUrl(focusMode, typeof window !== 'undefined' ? window : null, {
      mode: focusMode ? 'push' : 'replace',
    });
  }, [focusMode]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onPopState = () => {
      const route = resolvePlayableRoute(window.location.pathname || '');
      if (!route) return;
      const nextOpen = isDirectPlayLocation(window);
      if (nextOpen === focusModeRef.current) return;
      fromPopStateRef.current = true;
      if (!nextOpen && typeof onPopExitRef.current === 'function') {
        onPopExitRef.current();
      }
      setFocusMode(nextOpen);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [setFocusMode]);
}
