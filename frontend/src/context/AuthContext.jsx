import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, getAuthToken, setAuthToken } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('cheetah_auth_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => getAuthToken());
  const [isLoading, setIsLoading] = useState(Boolean(getAuthToken()));

  const login = useCallback((nextUser, nextToken) => {
    setUser(nextUser);
    setToken(nextToken || '');
    setAuthToken(nextToken || '');
    if (nextUser) {
      localStorage.setItem('cheetah_auth_user', JSON.stringify(nextUser));
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Clear local session regardless of network outcome
    }
    setUser(null);
    setToken('');
    setAuthToken('');
    localStorage.removeItem('cheetah_auth_user');
  }, []);

  const refreshUser = useCallback(async () => {
    const activeToken = getAuthToken();
    if (!activeToken) {
      setIsLoading(false);
      return null;
    }
    try {
      const data = await apiRequest('/api/auth/me');
      if (data?.user) {
        setUser(data.user);
        localStorage.setItem('cheetah_auth_user', JSON.stringify(data.user));
        return data.user;
      }
      return null;
    } catch {
      setUser(null);
      setToken('');
      setAuthToken('');
      localStorage.removeItem('cheetah_auth_user');
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(user && token),
        isLoading,
        login,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
