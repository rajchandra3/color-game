import { useCallback, useRef, useState } from 'react';
import { startRewardedVideoWaterfall } from '../services/rewardedVideo.js';

export function useRewardedShowcase() {
  const [modalState, setModalState] = useState({ open: false, placement: 'rewarded_hint' });
  const resolverRef = useRef(null);

  const openHouseShowcase = useCallback(({ placement }) => {
    return new Promise((resolve) => {
      resolverRef.current = resolve;
      setModalState({ open: true, placement });
    });
  }, []);

  const handleComplete = useCallback((payload) => {
    setModalState((prev) => ({ ...prev, open: false }));
    resolverRef.current?.(payload || { granted: true, reason: 'completed' });
    resolverRef.current = null;
  }, []);

  const handleDismiss = useCallback((payload) => {
    setModalState((prev) => ({ ...prev, open: false }));
    resolverRef.current?.(payload || { granted: false, reason: 'dismissed' });
    resolverRef.current = null;
  }, []);

  const runRewardedVideo = useCallback(
    ({ placement = 'rewarded_hint', streak = 0 } = {}) => {
      return startRewardedVideoWaterfall({
        placement,
        streak,
        openHouseShowcase,
      });
    },
    [openHouseShowcase]
  );

  return {
    modalState,
    runRewardedVideo,
    handleComplete,
    handleDismiss,
  };
}
