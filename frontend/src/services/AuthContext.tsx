import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { User } from '../types';
import { auth } from '../services/api';
import { PrismApiError } from '../services/api';

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string, rememberMe?: boolean) => Promise<void>;
  register: (email: string, username: string, password: string, fullName?: string, orgName?: string) => Promise<void>;
  logout: () => Promise<void>;
  forgotPassword: (email: string) => Promise<string>;
  resetPassword: (token: string, password: string) => Promise<string>;
  verifyEmail: (token: string) => Promise<string>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<string>;
  checkPasswordStrength: (password: string) => Promise<{ score: number; label: string; errors: string[] }>;
  error: string | null;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(auth.getCurrentUser());
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const refreshIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearError = useCallback(() => setError(null), []);

  const refreshAuth = useCallback(async () => {
    const token = localStorage.getItem('prism_access_token');
    if (!token) {
      setIsLoading(false);
      return;
    }
    if (window.location.pathname.includes('/reset-password') || window.location.pathname.includes('/verify-email')) {
      setIsLoading(false);
      return;
    }
    const result = await auth.refreshToken();
    if (result) {
      setUser(result.user);
    } else {
      setUser(null);
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  useEffect(() => {
    if (user) {
      refreshIntervalRef.current = setInterval(async () => {
        try {
          const session = await auth.validateSession();
          if (!session.valid) {
            setUser(null);
            auth.logout();
          }
        } catch {
          // ignore
        }
      }, 60000);
    }
    return () => {
      if (refreshIntervalRef.current) {
        clearInterval(refreshIntervalRef.current);
      }
    };
  }, [user]);

  const login = async (email: string, password: string, rememberMe = false) => {
    setError(null);
    try {
      const data = await auth.login(email, password, rememberMe);
      setUser(data.user);
    } catch (err) {
      const message = err instanceof PrismApiError ? err.message : 'Unable to connect to PRISM services.';
      setError(message);
      throw err;
    }
  };

  const register = async (email: string, username: string, password: string, fullName?: string, orgName?: string) => {
    setError(null);
    try {
      const data = await auth.register(email, username, password, fullName, orgName);
      setUser(data.user);
    } catch (err) {
      const message = err instanceof PrismApiError ? err.message : 'Unable to connect to PRISM services.';
      setError(message);
      throw err;
    }
  };

  const logout = async () => {
    await auth.logout();
    setUser(null);
    setError(null);
  };

  const forgotPassword = async (email: string): Promise<string> => {
    setError(null);
    try {
      const result = await auth.forgotPassword(email);
      return result.message;
    } catch (err) {
      const message = err instanceof PrismApiError ? err.message : 'Unable to process request.';
      setError(message);
      throw err;
    }
  };

  const resetPassword = async (token: string, password: string): Promise<string> => {
    setError(null);
    try {
      const result = await auth.resetPassword(token, password);
      return result.message;
    } catch (err) {
      const message = err instanceof PrismApiError ? err.message : 'Unable to reset password.';
      setError(message);
      throw err;
    }
  };

  const verifyEmail = async (token: string): Promise<string> => {
    setError(null);
    try {
      const result = await auth.verifyEmail(token);
      return result.message;
    } catch (err) {
      const message = err instanceof PrismApiError ? err.message : 'Unable to verify email.';
      setError(message);
      throw err;
    }
  };

  const changePassword = async (currentPassword: string, newPassword: string): Promise<string> => {
    setError(null);
    try {
      const result = await auth.changePassword(currentPassword, newPassword);
      return result.message;
    } catch (err) {
      const message = err instanceof PrismApiError ? err.message : 'Unable to change password.';
      setError(message);
      throw err;
    }
  };

  const checkPasswordStrength = async (password: string) => {
    try {
      return await auth.checkPasswordStrength(password);
    } catch {
      return { score: 0, label: 'Unknown', errors: [] };
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user, isLoading, isAuthenticated: !!user,
        login, register, logout,
        forgotPassword, resetPassword, verifyEmail, changePassword,
        checkPasswordStrength,
        error, clearError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};

export default AuthContext;
