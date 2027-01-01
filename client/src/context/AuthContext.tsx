import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  api,
  type Meta,
  type RegistrationStatus,
  type Settings,
  type TelegramRegistrationStart,
  type User,
} from "../lib/api";

interface AuthContextValue {
  user: User | null;
  settings: Settings | null;
  meta: Meta | null;
  loading: boolean;
  login: (identifier: string, password: string) => Promise<User>;
  register: (input: { email: string; username: string; password: string }) => Promise<User>;
  startRegistration: (input: {
    email: string;
    username: string;
    password: string;
    website?: string;
  }) => Promise<TelegramRegistrationStart>;
  checkRegistration: (token: string) => Promise<RegistrationStatus>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  refreshMeta: () => Promise<void>;
  applyUser: (user: User | null) => void;
  applySettings: (settings: Settings) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshMeta = useCallback(async () => {
    try {
      const data = await api<Meta>("/meta");
      setMeta(data);
      setSettings((current) => current ?? data.settings);
    } catch {
      /* non-fatal */
    }
  }, []);

  const refresh = useCallback(async () => {
    try {
      const data = await api<{ user: User | null; settings: Settings }>("/auth/me");
      setUser(data.user);
      setSettings(data.settings);
    } catch {
      /* keep current state */
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [me, metaData] = await Promise.all([
          api<{ user: User | null; settings: Settings }>("/auth/me"),
          api<Meta>("/meta"),
        ]);
        if (cancelled) return;
        setUser(me.user);
        setSettings(me.settings);
        setMeta(metaData);
      } catch {
        /* unauthenticated or API offline */
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (identifier: string, password: string) => {
    const data = await api<{ user: User; settings: Settings }>("/auth/login", {
      method: "POST",
      json: { identifier, password },
    });
    setUser(data.user);
    setSettings(data.settings);
    setMeta((current) => (current ? { ...current, settings: data.settings } : current));
    return data.user;
  }, []);

  const register = useCallback(async (input: { email: string; username: string; password: string }) => {
    const data = await api<{ user: User; settings: Settings }>("/auth/register", {
      method: "POST",
      json: input,
    });
    setUser(data.user);
    setSettings(data.settings);
    setMeta((current) => (current ? { ...current, settings: data.settings } : current));
    return data.user;
  }, []);

  const startRegistration = useCallback(
    async (input: { email: string; username: string; password: string; website?: string }) =>
      api<TelegramRegistrationStart>("/auth/register/start", { method: "POST", json: input }),
    []
  );

  const checkRegistration = useCallback(async (token: string) => {
    const data = await api<RegistrationStatus>(`/auth/register/status?token=${encodeURIComponent(token)}`);
    if (data.status === "completed") {
      setUser(data.user);
      setSettings(data.settings);
      setMeta((current) => (current ? { ...current, settings: data.settings } : current));
    }
    return data;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api("/auth/logout", { method: "POST" });
    } catch {
      /* ignore */
    }
    setUser(null);
  }, []);

  const applyUser = useCallback((next: User | null) => {
    setUser(next);
  }, []);

  const applySettings = useCallback((next: Settings) => {
    setSettings(next);
    setMeta((current) => (current ? { ...current, settings: next } : current));
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      settings,
      meta,
      loading,
      login,
      register,
      startRegistration,
      checkRegistration,
      logout,
      refresh,
      refreshMeta,
      applyUser,
      applySettings,
    }),
    [
      user,
      settings,
      meta,
      loading,
      login,
      register,
      startRegistration,
      checkRegistration,
      logout,
      refresh,
      refreshMeta,
      applyUser,
      applySettings,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
