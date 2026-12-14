import { useCallback, useRef, useState } from 'react';

export function useGameFullscreen(initial = false) {
  const [isFullscreen, setIsFullscreen] = useState(Boolean(initial));
  const userExitedRef = useRef(false);

  const enterFullscreen = useCallback(() => {
    userExitedRef.current = false;
    setIsFullscreen(true);
  }, []);

  const exitFullscreen = useCallback(() => {
    userExitedRef.current = true;
    setIsFullscreen(false);
  }, []);

  const requestAutoFullscreen = useCallback(() => {
    if (!userExitedRef.current) {
      setIsFullscreen(true);
    }
  }, []);

  const resetExitPreference = useCallback(() => {
    userExitedRef.current = false;
  }, []);

  return {
    isFullscreen,
    enterFullscreen,
    exitFullscreen,
    requestAutoFullscreen,
    resetExitPreference,
  };
}
