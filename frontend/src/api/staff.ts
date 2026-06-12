import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/api/axios";

export type StaffRole = "admin" | "trainer" | "superadmin";

export interface Staff {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  phone: string;
  role: StaffRole;
  is_active: boolean;
  date_joined: string;
}

export interface StaffFormData {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  role: StaffRole;
  password?: string;
}

export const STAFF_ROLES: { value: StaffRole; label: string }[] = [
  { value: "admin", label: "Administrador" },
  { value: "trainer", label: "Entrenador" },
];

const staffKeys = {
  all: ["staff"] as const,
};

export function useStaff() {
  return useQuery({
    queryKey: staffKeys.all,
    queryFn: async () => {
      const { data } = await api.get<{ results: Staff[] } | Staff[]>("/users/");
      // El endpoint puede o no paginar; normalizamos.
      return Array.isArray(data) ? data : data.results;
    },
  });
}

export function useCreateStaff() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: StaffFormData) => {
      const { data } = await api.post<Staff>("/users/", payload);
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: staffKeys.all }),
  });
}

export function useUpdateStaff(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<StaffFormData>) => {
      const { data } = await api.patch<Staff>(`/users/${id}/`, payload);
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: staffKeys.all }),
  });
}

export function useDeactivateStaff() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/users/${id}/deactivate/`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: staffKeys.all }),
  });
}
