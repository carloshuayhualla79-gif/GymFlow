export type Currency = "PEN" | "USD";

export interface MembershipPlan {
  id: string;
  gym: string;
  name: string;
  description: string;
  price: string; // DecimalField llega como string
  currency: Currency;
  duration_days: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PlanFormData {
  name: string;
  description: string;
  price: string;
  currency: Currency;
  duration_days: number;
}

// Subconjunto de MembershipSerializer usado por el widget de vencimientos.
export interface ExpiringMembership {
  id: string;
  client: string; // UUID del cliente (para el link al perfil)
  client_name: string;
  client_code: string;
  plan_name: string | null;
  end_date: string;
  days_remaining: number;
}
