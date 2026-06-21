export interface Attendance {
  id: string;
  client: string;
  client_name: string;
  client_code: string;
  client_photo_url: string | null;
  registered_by_name: string | null;
  check_in_time: string; // ISO datetime
  check_in_method: string;
  notes: string;
}

export type PaymentMethod = "cash" | "card" | "transfer" | "other" | string;

export interface Payment {
  id: string;
  client: string;
  client_name: string;
  membership_id: string | null;
  membership_end_date: string | null;
  plan_name: string | null;
  amount: string;
  currency: string;
  method: PaymentMethod;
  status: string;
  reference: string;
  notes: string;
  created_at: string;
}
