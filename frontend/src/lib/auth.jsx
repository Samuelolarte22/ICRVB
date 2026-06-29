import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { authMe, authLogout, fetchSite } from './api';

const AuthCtx = createContext({ user: null, loading: true, site: null, refresh: () => {}, logout: () => {} });

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [site, setSite] = useState(null);

  const refresh = useCallback(async () => {
    try {
      const u = await authMe();
      setUser(u);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    // CRITICAL: skip /auth/me if returning from OAuth callback (AuthCallback handles it)
    // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
    if (window.location.hash?.includes('session_id=')) {
      setLoading(false);
      return;
    }
    (async () => {
      await Promise.allSettled([refresh(), fetchSite().then(setSite).catch(() => {})]);
      setLoading(false);
    })();
  }, [refresh]);

  const logout = useCallback(async () => {
    try { await authLogout(); } catch {}
    setUser(null);
  }, []);

  const reloadSite = useCallback(async () => {
    try { setSite(await fetchSite()); } catch {}
  }, []);

  return (
    <AuthCtx.Provider value={{ user, loading, site, refresh, logout, reloadSite, setUser, setSite }}>
      {children}
    </AuthCtx.Provider>
  );
}

export const useAuth = () => useContext(AuthCtx);
