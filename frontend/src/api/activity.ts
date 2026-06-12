import { useQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import api from "@/api/axios";
import type { Attendance, Payment } from "@/types/activity";
import type { Paginated } from "@/types/client";

// ── Attendances ────────────────────────────────────────────────

export interface AttendancesParams {
  client_id?: string;
  date_from?: string;
  date_to?: string;
  page?: number;
  page_size?: number;
}

export interface CheckInPayload {
  client_id: string;
  check_in_method?: string;
  notes?: string;
}

export interface CheckInResult {
  access_granted: boolean;
  message: string;
  attendance?: Attendance;
}

export function useClientAttendances(clientId: string | undefined, limit = 5) {
  return useQuery({
    queryKey: ["attendances", "client", clientId, limit],
    enabled: !!clientId,
    queryFn: async () => {
      const { data } = await api.get<Paginated<Attendance>>("/attendance/", {
        params: { client_id: clientId, page_size: limit },
      });
      return data.results;
    },
  });
}

export function useAttendances(params: AttendancesParams) {
  return useQuery({
    queryKey: ["attendances", "list", params],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const { data } = await api.get<Paginated<Attendance>>("/attendance/", { params });
      return data;
    },
  });
}

export function useCheckIn() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CheckInPayload): Promise<CheckInResult> => {
      try {
        const { data } = await api.post<CheckInResult>("/attendance/check-in/", payload);
        return data;
      } catch (err: unknown) {
        // 409 = duplicate, 200 with access_granted=false = no membership
        // axios throws on 4xx/5xx — extract the response body
        const resp = (err as { response?: { data?: CheckInResult; status?: number } })?.response;
        if (resp?.data && typeof resp.data === "object" && "access_granted" in resp.data) {
          // Return as a resolved value so we can show the feedback in the UI
          return resp.data as CheckInResult;
        }
        throw err;
      }
    },
    onSuccess: (result) => {
      if (result.access_granted) {
        qc.invalidateQueries({ queryKey: ["attendances"] });
        qc.invalidateQueries({ queryKey: ["clients"] });
      }
    },
  });
}

// ── Payments ───────────────────────────────────────────────────

export function useClientPayments(clientId: string | undefined, limit = 3) {
  return useQuery({
    queryKey: ["payments", "client", clientId, limit],
    enabled: !!clientId,
    queryFn: async () => {
      const { data } = await api.get<Paginated<Payment>>("/payments/", {
        params: { client_id: clientId, page_size: limit },
      });
      return data.results;
    },
  });
}
