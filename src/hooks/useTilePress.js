import { useCallback, useEffect, useRef, useState } from 'react';
import { playTilePressSound } from '../services/sound.js';

export function useTilePress(durationMs = 160) {
  const [pressedTileId, setPressedTileId] = useState(null);
  const timerRef = useRef(null);

  const triggerTilePress = useCallback(
    (tileId, tileIndex = 0) => {
      playTilePressSound(tileIndex);
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      setPressedTileId(tileId);
      timerRef.current = setTimeout(() => {
        setPressedTileId(null);
        timerRef.current = null;
      }, durationMs);
    },
    [durationMs]
  );

  useEffect(
    () => () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    },
    []
  );

  return { pressedTileId, triggerTilePress };
}
