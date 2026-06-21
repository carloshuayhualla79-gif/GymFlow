import { useQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import api from "@/api/axios";
import type { Payment } from "@/types/activity";
import type { Paginated } from "@/types/client";

export interface PaymentsParams {
  page?: number;
  page_size?: number;
  method?: string;
  date_from?: string;
  date_to?: string;
}

export function usePayments(params: PaymentsParams = {}, enabled = true) {
  return useQuery({
    queryKey: ["payments", "list", params],
    placeholderData: keepPreviousData,
    enabled,
    queryFn: async () => {
      const { data } = await api.get<Paginated<Payment>>("/payments/", { params });
      return data;
    },
  });
}

export interface PaymentPayload {
  client_id: string;
  plan_id: string;
  amount: string;
  currency: string;
  method: string;
  start_date?: string;
  reference?: string;
  notes?: string;
}

// Crea un pago que, atómicamente, asigna también una membresía
// (backend: PaymentService.create_with_membership).
export function useCreatePayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: PaymentPayload) => {
      const { data } = await api.post<Payment>("/payments/", payload);
      return data;
    },
    onSuccess: (_data, vars) => {
      // Refrescar perfil, listados y actividad del cliente.
      qc.invalidateQueries({ queryKey: ["clients"] });
      qc.invalidateQueries({ queryKey: ["clients", "detail", vars.client_id] });
      qc.invalidateQueries({ queryKey: ["memberships"] });
      qc.invalidateQueries({ queryKey: ["memberships", "expiring"] });
      qc.invalidateQueries({ queryKey: ["payments", "client", vars.client_id] });
      qc.invalidateQueries({ queryKey: ["payments", "list"] });
      // Sin esto, la alerta de "por vencer"/"vencida" se queda viendo la
      // lista vieja en pantalla tras renovar (el backend ya invalidó su
      // caché, pero React Query seguía mostrando los datos que ya tenía).
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export const PAYMENT_METHODS: { value: string; label: string }[] = [
  { value: "cash", label: "Efectivo" },
  { value: "card", label: "Tarjeta" },
  { value: "transfer", label: "Transferencia" },
  { value: "yape", label: "Yape" },
  { value: "plin", label: "Plin" },
  { value: "other", label: "Otro" },
];
