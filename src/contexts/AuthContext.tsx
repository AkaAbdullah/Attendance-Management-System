import React, { createContext, useContext, useState, useEffect } from 'react';
import type { Admin } from '../types';

interface AuthContextType {
  admin: Admin | null;
  isLoading: boolean;
  login: (admin: Admin) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

const ADMIN_SESSION_KEY = 'nursetrack_session';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const saved = sessionStorage.getItem(ADMIN_SESSION_KEY);
    if (saved) {
      try {
        setAdmin(JSON.parse(saved));
      } catch {
        sessionStorage.removeItem(ADMIN_SESSION_KEY);
      }
    }
    setIsLoading(false);
  }, []);

  const login = (adminData: Admin) => {
    setAdmin(adminData);
    sessionStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(adminData));
  };

  const logout = () => {
    setAdmin(null);
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
  };

  return (
    <AuthContext.Provider value={{ admin, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
