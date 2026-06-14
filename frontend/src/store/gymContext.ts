import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * Contexto de gimnasio para el superadmin: cuando "entra" a un gimnasio para
 * administrarlo, guardamos cuál es. El interceptor de axios añade su gym_id a
 * todas las peticiones, y el backend (GymScopedMixin / resolve_gym_id) filtra
 * por ese gym. Para admin/trainer no aplica: ellos ya traen su gym en el token.
 */
interface ActiveGym {
  id: string;
  name: string;
}

interface GymContextState {
  activeGym: ActiveGym | null;
  enterGym: (gym: ActiveGym) => void;
  exitGym: () => void;
}

export const useGymContext = create<GymContextState>()(
  persist(
    (set) => ({
      activeGym: null,
      enterGym: (gym) => set({ activeGym: gym }),
      exitGym: () => set({ activeGym: null }),
    }),
    { name: "gymflow-gym-context" }
  )
);
