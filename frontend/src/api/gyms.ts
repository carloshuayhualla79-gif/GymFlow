import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/api/axios";

export interface Gym {
  id: string;
  name: string;
  slug: string;
  status: string;
  phone: string;
  address: string;
  logo_url: string;
  client_count: number;
  admin_email: string | null;
  created_at: string;
  updated_at: string;
}

export interface OnboardPayload {
  gym_name: string;
  phone?: string;
  address?: string;
  admin_first_name: string;
  admin_last_name: string;
  admin_email: string;
  admin_password: string;
}

export interface OnboardResult {
  gym: Gym;
  admin: { id: string; full_name: string; email: string; email_sent: boolean };
}

const gymKeys = { all: ["gyms"] as const };

export function useGyms() {
  return useQuery({
    queryKey: gymKeys.all,
    queryFn: async () => {
      const { data } = await api.get<{ results: Gym[] } | Gym[]>("/gyms/");
      return Array.isArray(data) ? data : data.results;
    },
  });
}

export function useOnboardGym() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: OnboardPayload) => {
      const { data } = await api.post<OnboardResult>("/gyms/onboard/", payload);
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: gymKeys.all }),
  });
}

export function useDeleteGym() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (gymId: string) => {
      await api.delete(`/gyms/${gymId}/`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: gymKeys.all }),
  });
}

export interface ResetAdminPasswordResult {
  admin: { full_name: string; email: string };
  new_password: string;
}

export function useResetAdminPassword() {
  return useMutation({
    mutationFn: async ({ gymId, newPassword }: { gymId: string; newPassword?: string }) => {
      const { data } = await api.post<ResetAdminPasswordResult>(
        `/gyms/${gymId}/reset-admin-password/`,
        newPassword ? { new_password: newPassword } : {}
      );
      return data;
    },
  });
}
