"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import {
  loginUser,
  registerUser,
  fetchMe,
  setStoredToken,
  getStoredToken,
  clearStoredToken,
  ApiError,
} from "@/lib/api";
import type { UserProfile } from "@/lib/types";

interface AuthContextType {
  user: UserProfile | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  /** signed in on this device, but the server cannot be reached to confirm it; tried again every few seconds */
  isOffline: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logout: () => void;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  // loading until the stored token is checked
  const [isLoading, setIsLoading] = useState(true);
  const [isOffline, setIsOffline] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // On mount, check the stored token. A server that is off, or answers with an
  // error of its own, says nothing about the token: it is kept and checked again.
  useEffect(() => {
    let live = true;
    let timer = 0;
    const check = async () => {
      const stored = getStoredToken();
      try {
        const profile = stored ? await fetchMe() : null;
        if (!live) return;
        setToken(profile ? stored : null);
        setUser(profile);
        setIsOffline(false);
      } catch (err) {
        if (!live) return;
        if (err instanceof ApiError && (err.status === 401 || err.status === 404)) {
          // expired, invalid, or an account that no longer exists
          clearStoredToken();
          setToken(null);
          setUser(null);
          setIsOffline(false);
        } else {
          setIsOffline(true);
          timer = window.setTimeout(check, 4000);
        }
      }
      setIsLoading(false);
    };
    void check();
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    setError(null);
    setIsLoading(true);
    try {
      const res = await loginUser(email, password);
      setStoredToken(res.access_token);
      setToken(res.access_token);
      const profile = await fetchMe();
      setUser(profile);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Login failed";
      setError(msg);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const register = useCallback(async (email: string, password: string) => {
    setError(null);
    setIsLoading(true);
    try {
      await registerUser(email, password);
      // Auto-login after register
      const res = await loginUser(email, password);
      setStoredToken(res.access_token);
      setToken(res.access_token);
      const profile = await fetchMe();
      setUser(profile);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Registration failed";
      setError(msg);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    clearStoredToken();
    setToken(null);
    setUser(null);
    setError(null);
    if (typeof window !== "undefined") {
      // a full page load, so nothing of this account stays in memory
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href = "/login";
    }
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!user && !!token,
        isLoading,
        isOffline,
        error,
        login,
        register,
        logout,
        clearError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
