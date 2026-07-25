import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, tokenStore, ApiError } from "./api";

export interface Organizer {
  id: string;
  name: string;
  email: string;
}

interface AuthContextValue {
  organizer: Organizer | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [organizer, setOrganizer] = useState<Organizer | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!tokenStore.get()) {
      setOrganizer(null);
      setLoading(false);
      return;
    }
    try {
      const me = await api<Organizer>("/api/organizer/me");
      setOrganizer(me);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) tokenStore.clear();
      setOrganizer(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api<{ access_token: string; organizer: Organizer }>(
      "/api/organizer/login",
      { method: "POST", body: { email, password }, auth: false },
    );
    tokenStore.set(res.access_token);
    setOrganizer(res.organizer);
  }, []);

  const register = useCallback(async (name: string, email: string, password: string) => {
    const res = await api<{ access_token: string; organizer: Organizer }>(
      "/api/organizer/register",
      { method: "POST", body: { name, email, password }, auth: false },
    );
    tokenStore.set(res.access_token);
    setOrganizer(res.organizer);
  }, []);

  const logout = useCallback(() => {
    tokenStore.clear();
    setOrganizer(null);
  }, []);

  return (
    <AuthContext.Provider value={{ organizer, loading, login, register, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}