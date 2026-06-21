import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/api/axios";
import type {
  MembershipPlan,
  PlanFormData,
  ExpiringMembership,
} from "@/types/membership";
import type { Paginated } from "@/types/client";

// Membresías que vencen en los próximos N días (ordenadas por end_date asc).
// Por defecto 7, igual que antes.
export function useExpiringMemberships(days = 7) {
  return useQuery({
    queryKey: ["memberships", "expiring", days],
    queryFn: async () => {
      const { data } = await api.get<ExpiringMembership[]>(
        "/memberships/expiring/",
        { params: { days } }
      );
      return data;
    },
    staleTime: 60_000, // refresco máx. cada 60s
  });
}

export const planKeys = {
  all: ["plans"] as const,
  list: () => ["plans", "list"] as const,
  active: () => ["plans", "active"] as const,
};

export function usePlans() {
  return useQuery({
    queryKey: planKeys.list(),
    queryFn: async () => {
      const { data } = await api.get<Paginated<MembershipPlan> | MembershipPlan[]>(
        "/memberships/plans/"
      );
      // El endpoint puede venir paginado o como array según config.
      return Array.isArray(data) ? data : data.results;
    },
  });
}

export function useActivePlans() {
  return useQuery({
    queryKey: planKeys.active(),
    queryFn: async () => {
      const { data } = await api.get<MembershipPlan[]>("/memberships/plans/active/");
      return data;
    },
  });
}

export function useCreatePlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: PlanFormData) => {
      const { data } = await api.post<MembershipPlan>("/memberships/plans/", payload);
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: planKeys.all }),
  });
}

export function useTogglePlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { data } = await api.patch<MembershipPlan>(
        `/memberships/plans/${id}/`,
        { is_active }
      );
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: planKeys.all }),
  });
}

export function useUpdatePlan(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<PlanFormData> & { is_active?: boolean }) => {
      const { data } = await api.patch<MembershipPlan>(
        `/memberships/plans/${id}/`,
        payload
      );
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: planKeys.all }),
  });
}
