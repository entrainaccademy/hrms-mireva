"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "./api";
import type { AuthEmployee } from "./types";

interface AuthContextValue {
  employee: AuthEmployee | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  refresh: () => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [employee, setEmployee] = useState<AuthEmployee | null>(null);
  const [loading, setLoading] = useState(
    () => typeof window !== "undefined" && !!localStorage.getItem("mireva_token"),
  );
  const router = useRouter();

  const refresh = useCallback(async () => {
    const data = await apiFetch<{ employee: AuthEmployee }>("/auth/me");
    setEmployee(data.employee);
  }, []);

  useEffect(() => {
    const token = localStorage.getItem("mireva_token");
    if (!token) return;
    apiFetch<{ employee: AuthEmployee }>("/auth/me")
      .then(({ employee }) => setEmployee(employee))
      .catch(() => {
        localStorage.removeItem("mireva_token");
      })
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const data = await apiFetch<{ token: string; employee: AuthEmployee }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      localStorage.setItem("mireva_token", data.token);
      setEmployee(data.employee);
      router.push(data.employee.permissions?.includes("VIEW_DASHBOARD") ? "/dashboard" : data.employee.permissions?.includes("VIEW_EMPLOYEES") ? "/employees" : "/leave");
    },
    [router],
  );

  const logout = useCallback(() => {
    localStorage.removeItem("mireva_token");
    setEmployee(null);
    router.push("/login");
  }, [router]);

  return (
    <AuthContext.Provider value={{ employee, loading, login, refresh, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
