import { useQuery } from "@tanstack/react-query";
import api from "@/api/axios";

export interface MonthlyRevenue {
  month: string;
  label: string;
  amount: string;
}

export interface AttendanceDay {
  date: string;
  label: string;
  count: number;
}

export interface RevenueByPlan {
  plan: string;
  total: string;
  count: number;
}

export interface DashboardStats {
  active_clients: number;
  revenue_this_month: string;
  revenue_last_month: string;
  checkins_today: number;
  expiring_soon_count: number;
  payments_today: string;
  new_clients_this_month: number;
  monthly_revenue: MonthlyRevenue[];
  attendance_week: AttendanceDay[];
  revenue_by_plan: RevenueByPlan[];
}

export function useDashboardStats() {
  return useQuery({
    queryKey: ["dashboard", "stats"],
    queryFn: async () => {
      const { data } = await api.get<DashboardStats>("/dashboard/stats/");
      return data;
    },
    staleTime: 60_000,
    refetchInterval: 60_000,
  });
}

export interface CashByMethod {
  method: string;
  label: string;
  total: string;
  count: number;
}

export interface CashReport {
  date: string;
  total: string;
  count: number;
  by_method: CashByMethod[];
}

export function useCashReport(date: string) {
  return useQuery({
    queryKey: ["dashboard", "cash-report", date],
    queryFn: async () => {
      const { data } = await api.get<CashReport>("/dashboard/cash-report/", {
        params: { date },
      });
      return data;
    },
    staleTime: 30_000,
  });
}

export interface PlatformStats {
  total_gyms: number;
  active_gyms: number;
  total_clients: number;
  revenue_this_month: string;
  checkins_today: number;
}

export function usePlatformStats(enabled = true) {
  return useQuery({
    queryKey: ["dashboard", "platform"],
    queryFn: async () => {
      const { data } = await api.get<PlatformStats>("/dashboard/platform/");
      return data;
    },
    enabled,
    staleTime: 60_000,
  });
}

export type AlertPriority = "high" | "medium" | "low";
export type AlertType = "expiring_urgent" | "expiring_soon" | "at_risk" | string;

export interface DashboardAlert {
  type: AlertType;
  message: string;
  client_id: string;
  priority: AlertPriority;
}

const PRIORITY_ORDER: Record<AlertPriority, number> = { high: 0, medium: 1, low: 2 };

export function useDashboardAlerts() {
  return useQuery({
    queryKey: ["dashboard", "alerts"],
    queryFn: async () => {
      const { data } = await api.get<{ count: number; results: DashboardAlert[] }>(
        "/dashboard/alerts/"
      );
      // Ordenar por prioridad por si el backend no lo garantiza.
      return [...data.results].sort(
        (a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]
      );
    },
    staleTime: 60_000,
    refetchInterval: 60_000,
  });
}
