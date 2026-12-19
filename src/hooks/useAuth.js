import { useCallback, useEffect, useState } from 'react';
import { applyAnalyticsUser } from '../services/analytics.js';
import { buildLoginUrl, buildSignupUrl, getIdentityMe, logoutIdentity } from '../services/api.js';
import { clearSoftBlockState } from '../services/softBlock.js';

export function useAuth() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getIdentityMe();
      const resolved = data?.user || data || null;
      setUser(resolved);
      await applyAnalyticsUser(resolved);
      return resolved;
    } catch {
      setUser(null);
      await applyAnalyticsUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const signIn = useCallback(() => {
    if (typeof window === 'undefined') return;
    window.location.assign(buildLoginUrl(window.location.href));
  }, []);

  const createAccount = useCallback(() => {
    if (typeof window === 'undefined') return;
    window.location.assign(buildSignupUrl(window.location.href));
  }, []);

  const signOut = useCallback(async () => {
    try {
      await logoutIdentity();
    } catch {
      // Ignore logout transport errors
    } finally {
      clearSoftBlockState();
      setUser(null);
      await applyAnalyticsUser(null);
    }
  }, []);

  return {
    user,
    loading,
    isAuthenticated: Boolean(user && (user.id || user._id)),
    refreshUser,
    signIn,
    createAccount,
    signOut,
  };
}
