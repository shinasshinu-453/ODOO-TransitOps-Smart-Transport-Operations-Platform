import React, { createContext, useContext, useState, useCallback } from 'react';
import { authApi } from '../lib/api';

export type Role = 'FLEET_MANAGER' | 'DRIVER' | 'SAFETY_OFFICER' | 'FINANCIAL_ANALYST';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface AuthOrg {
  id: string;
  name: string;
  slug: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  org: AuthOrg | null;
  token: string | null;
  login: (email: string, password: string) => Promise<void>;
  registerOrg: (data: Record<string, unknown>) => Promise<void>;
  logout: () => void;
  isAuthenticated: boolean;
  hasRole: (...roles: Role[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => {
    const stored = localStorage.getItem('transitops_user');
    return stored ? JSON.parse(stored) : null;
  });
  const [org, setOrg] = useState<AuthOrg | null>(() => {
    const stored = localStorage.getItem('transitops_org');
    return stored ? JSON.parse(stored) : null;
  });
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('token'));

  const _persist = (t: string, u: AuthUser, o: AuthOrg) => {
    localStorage.setItem('token', t);
    localStorage.setItem('transitops_user', JSON.stringify(u));
    localStorage.setItem('transitops_org', JSON.stringify(o));
    setToken(t);
    setUser(u);
    setOrg(o);
  };

  const login = useCallback(async (email: string, password: string) => {
    const res = await authApi.login(email, password);
    const { token: t, user: u, org: o } = res.data;
    _persist(t, u, o);
  }, []);

  const registerOrg = useCallback(async (data: Record<string, unknown>) => {
    const res = await authApi.registerOrg(data);
    const { token: t, user: u, org: o } = res.data;
    _persist(t, u, o);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('transitops_user');
    localStorage.removeItem('transitops_org');
    setToken(null);
    setUser(null);
    setOrg(null);
  }, []);

  const hasRole = useCallback((...roles: Role[]) => {
    return user ? roles.includes(user.role) : false;
  }, [user]);

  return (
    <AuthContext.Provider value={{ user, org, token, login, registerOrg, logout, isAuthenticated: !!user, hasRole }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
