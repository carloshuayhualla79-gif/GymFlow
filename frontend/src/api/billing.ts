import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/api/axios";

export type SubscriptionStatus = "trialing" | "active" | "past_due" | "canceled";

export interface SubscriptionPlan {
  id: string;
  code: string;
  name: string;
  price: string;
  currency: string;
  interval: string;
}

export interface Subscription {
  id: string;
  gym: string;
  gym_name: string;
  plan: SubscriptionPlan | null;
  status: SubscriptionStatus;
  is_usable: boolean;
  days_remaining: number | null;
  trial_ends_at: string | null;
  current_period_end: string | null;
  card_brand: string;
  card_last4: string;
}

export function useSubscription(enabled = true) {
  return useQuery({
    queryKey: ["billing", "subscription"],
    queryFn: async () => {
      const { data } = await api.get<Subscription>("/billing/subscription/");
      return data;
    },
    enabled,
    staleTime: 60_000,
  });
}

interface CheckoutResult extends Subscription {
  test_mode?: boolean;
}

export function useCheckout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (token: string) => {
      const { data } = await api.post<CheckoutResult>("/billing/checkout/", { token });
      return data;
    },
    onSuccess: () => {
      // Renueva el estado de la suscripción y libera los datos que estaban bloqueados.
      qc.invalidateQueries({ queryKey: ["billing", "subscription"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

// ── Superadmin: facturación de toda la plataforma ─────────────────────────────

export function usePlatformSubscriptions() {
  return useQuery({
    queryKey: ["billing", "platform"],
    queryFn: async () => {
      const { data } = await api.get<Subscription[]>("/billing/subscriptions/");
      return data;
    },
    staleTime: 30_000,
  });
}

/** Activación manual (cobro por Yape/transferencia): activa 1 mes. */
export function useActivateSubscription() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (gymId: string) => {
      const { data } = await api.post<Subscription>(`/billing/subscriptions/${gymId}/activate/`, {});
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["billing", "platform"] });
    },
  });
}
