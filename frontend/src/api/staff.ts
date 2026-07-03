import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/api/axios";
import type { UserRole } from "@/store/authStore";

export interface StaffMember {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  phone: string;
  role: UserRole;
  is_active: boolean;
  date_joined: string;
}

export interface StaffFormData {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  role: "admin" | "trainer";
  /** Requerida al crear; en edición, vacía = no cambiar. */
  password?: string;
}

const staffKeys = { all: ["staff"] as const };

export function useStaff() {
  return useQuery({
    queryKey: staffKeys.all,
    queryFn: async () => {
      const { data } = await api.get<{ results: StaffMember[] } | StaffMember[]>("/users/");
      return Array.isArray(data) ? data : data.results;
    },
  });
}

export function useCreateStaff() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: StaffFormData) => {
      const { data } = await api.post<StaffMember>("/users/", payload);
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: staffKeys.all }),
  });
}

export function useUpdateStaff(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: StaffFormData) => {
      const body: Partial<StaffFormData> = { ...payload };
      if (!body.password) delete body.password;
      const { data } = await api.patch<StaffMember>(`/users/${id}/`, body);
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
