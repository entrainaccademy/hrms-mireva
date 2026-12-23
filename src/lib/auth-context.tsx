"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "./api";
import { connectSocket, disconnectSocket } from "./socket";
import type { AuthEmployee } from "./types";

interface AuthContextValue {
  employee: AuthEmployee | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginWithPhone: (phone: string) => Promise<void>;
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

  useEffect(() => {
    const token = typeof window !== "undefined" ? localStorage.getItem("mireva_token") : null;
    if (!employee || !token) {
      disconnectSocket();
      return;
    }
    const socket = connectSocket(token);
    const onAttendanceUpdated = () => window.dispatchEvent(new Event("mireva:attendance-updated"));
    const onLeaveUpdated = () => window.dispatchEvent(new Event("mireva:leave-updated"));
    const onNotificationNew = () => window.dispatchEvent(new Event("mireva:notifications-updated"));
    socket.on("attendance:updated", onAttendanceUpdated);
    socket.on("leave:updated", onLeaveUpdated);
    socket.on("notification:new", onNotificationNew);
    return () => {
      socket.off("attendance:updated", onAttendanceUpdated);
      socket.off("leave:updated", onLeaveUpdated);
      socket.off("notification:new", onNotificationNew);
    };
  }, [employee]);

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

  const loginWithPhone = useCallback(
    async (phone: string) => {
      const data = await apiFetch<{ token: string; employee: AuthEmployee }>("/auth/login-phone", {
        method: "POST",
        body: JSON.stringify({ phone }),
      });
      localStorage.setItem("mireva_token", data.token);
      setEmployee(data.employee);
      router.push(data.employee.permissions?.includes("VIEW_DASHBOARD") ? "/dashboard" : data.employee.permissions?.includes("VIEW_EMPLOYEES") ? "/employees" : "/leave");
    },
    [router],
  );

  const logout = useCallback(() => {
    localStorage.removeItem("mireva_token");
    disconnectSocket();
    setEmployee(null);
    router.push("/login");
  }, [router]);

  return (
    <AuthContext.Provider value={{ employee, loading, login, loginWithPhone, refresh, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
