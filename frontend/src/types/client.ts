export type ClientStatus = "active" | "inactive";

export type MembershipStatus =
  | "active"
  | "frozen"
  | "expired"
  | "cancelled";

export interface ActiveMembership {
  id: string;
  status: MembershipStatus;
  plan_id: string | null;
  plan_name: string | null;
  start_date: string; // ISO date
  end_date: string; // ISO date
  days_remaining: number;
}

export interface Client {
  id: string;
  client_code: string;
  full_name: string;
  first_name: string;
  last_name: string;
  document_type: string;
  document_number: string;
  birth_date: string | null;
  phone: string;
  email: string;
  status: ClientStatus;
  notes: string;
  photo_url: string;
  active_membership: ActiveMembership | null;
  created_at: string;
  updated_at: string;
}

// Respuesta paginada estándar de DRF (PageNumberPagination)
export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}
