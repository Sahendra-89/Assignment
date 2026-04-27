'use client';

/**
 * src/context/AuthContext.tsx
 * ─────────────────────────────────────────────────────────────
 * Global auth state management using React Context API.
 *
 * Provides:
 *  • isAuthenticated – boolean
 *  • admin           – AdminUser | null
 *  • isLoading       – initial token validation loading state
 *  • login()         – call backend, store token, update state
 *  • logout()        – clear token, reset state
 *
 * Wrap your app (or just the admin section) with <AuthProvider>.
 * Consume with useAuth() hook.
 * ─────────────────────────────────────────────────────────────
 */

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from 'react';
import { authApi, type AdminUser, type LoginCredentials } from '@/lib/api';

// ── Context shape ─────────────────────────────────────────────

interface AuthContextValue {
  isAuthenticated: boolean;
  admin: AdminUser | null;
  isLoading: boolean;
  login: (credentials: LoginCredentials) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// ── Provider ──────────────────────────────────────────────────

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [admin, setAdmin]               = useState<AdminUser | null>(null);
  const [isAuthenticated, setIsAuth]    = useState(false);
  const [isLoading, setIsLoading]       = useState(true);

  // ── Validate stored token on mount ──────────────────────────
  // This prevents users from being kicked out on page refresh.
  useEffect(() => {
    const validateToken = async () => {
      // Quick sync check – does token exist in localStorage?
      const storedAdmin = authApi.getStoredAdmin();
      if (!storedAdmin) {
        setIsLoading(false);
        return;
      }

      try {
        // Verify token is still valid against the backend
        const { admin: freshAdmin } = await authApi.getMe();
        setAdmin(freshAdmin);
        setIsAuth(true);
      } catch {
        // Token expired or invalid – clear storage
        authApi.logout();
        setAdmin(null);
        setIsAuth(false);
      } finally {
        setIsLoading(false);
      }
    };

    validateToken();
  }, []);

  // ── login ────────────────────────────────────────────────────
  const login = useCallback(async (credentials: LoginCredentials) => {
    const { admin: newAdmin } = await authApi.login(credentials);
    setAdmin(newAdmin);
    setIsAuth(true);
  }, []);

  // ── logout ───────────────────────────────────────────────────
  const logout = useCallback(() => {
    authApi.logout();
    setAdmin(null);
    setIsAuth(false);
  }, []);

  return (
    <AuthContext.Provider value={{ isAuthenticated, admin, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// ── Hook ──────────────────────────────────────────────────────

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an <AuthProvider>');
  }
  return ctx;
}
