import { create } from "zustand";
import { persist } from "zustand/middleware";

// Roles del backend: apps/users/models.py User.Role
export type UserRole = "superadmin" | "admin" | "trainer" | "client";

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  gym_id: string | null;
  gym_name: string | null;
}

interface AuthState {
  token: string | null;
  refreshToken: string | null;
  user: AuthUser | null;
  isAuthenticated: boolean;
  login: (token: string, refreshToken: string, user: AuthUser) => void;
  setToken: (token: string) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      refreshToken: null,
      user: null,
      isAuthenticated: false,
      login: (token, refreshToken, user) =>
        set({ token, refreshToken, user, isAuthenticated: true }),
      setToken: (token) => set({ token }),
      logout: () =>
        set({ token: null, refreshToken: null, user: null, isAuthenticated: false }),
    }),
    {
      name: "gymflow-auth",
    }
  )
);
