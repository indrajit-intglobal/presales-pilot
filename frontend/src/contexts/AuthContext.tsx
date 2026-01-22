import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { User, UserRole } from '@/types';
import { api, authApi } from '@/lib/api';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const storedToken = localStorage.getItem('access_token');
    if (storedToken) {
      setToken(storedToken);
      api.setToken(storedToken);
      authApi.me().then(({ data, error }) => {
        if (data && !error) {
          setUser({
            id: data.id,
            name: data.name,
            email: data.email,
            role: data.role as UserRole,
            avatar: data.avatar,
          });
        } else {
          api.setToken(null);
          setToken(null);
        }
        setIsLoading(false);
      });
    } else {
      setIsLoading(false);
    }
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    setIsLoading(true);

    const { data, error } = await authApi.login(email, password);

    if (error || !data) {
      setIsLoading(false);
      throw new Error(error || 'Login failed');
    }

    localStorage.setItem('access_token', data.access_token);
    setToken(data.access_token);
    api.setToken(data.access_token);
    setUser({
      id: data.user.id,
      name: data.user.name,
      email: data.user.email,
      role: data.user.role as UserRole,
      avatar: data.user.avatar,
    });
    setIsLoading(false);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('access_token');
    api.setToken(null);
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!user,
        isLoading,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
