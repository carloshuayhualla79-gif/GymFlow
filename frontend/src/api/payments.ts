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

export interface PaymentsSummary {
  total: string;
  count: number;
  by_method: { method: string; label: string; total: string; count: number }[];
}

/** Total y desglose por método del período filtrado (mismos filtros que el listado). */
export function usePaymentsSummary(params: Omit<PaymentsParams, "page" | "page_size">) {
  return useQuery({
    queryKey: ["payments", "summary", params],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const { data } = await api.get<PaymentsSummary>("/payments/summary/", { params });
      return data;
    },
  });
}

/** Descarga un CSV autenticado (el header Bearer viaja por axios, no sirve un <a href>). */
export async function downloadCsv(url: string, params: Record<string, string | undefined>) {
  const { data, headers } = await api.get<Blob>(url, { params, responseType: "blob" });
  const disposition: string = headers["content-disposition"] ?? "";
  const match = disposition.match(/filename="?([^";]+)"?/);
  const filename = match?.[1] ?? "export.csv";
  const href = URL.createObjectURL(data);
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(href);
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
