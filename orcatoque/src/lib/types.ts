export type Status = "draft" | "sent" | "viewed" | "approved" | "changes_requested" | "declined" | "expired";
export type DiscountType = "none" | "percent" | "amount";

export interface Company {
  id: string; name: string; profession: string | null; tagline: string | null; whatsapp: string | null;
  city: string | null; logo_path: string | null; brand_color: string; default_validity_days: number;
  default_payment_terms: string | null; default_notes: string | null; onboarding_done: boolean;
}
export interface CatalogItem {
  id: string; name: string; description: string | null; unit: string; default_price_cents: number;
}
export interface QuoteLine {
  name: string; details: string | null; unit: string; quantity: number; unit_price_cents: number; line_total_cents: number;
}
export interface QuoteBody {
  number: number | null; title: string; client_name: string; issue_date: string; valid_until: string;
  discount_type: DiscountType; discount_value: number; subtotal_cents: number; discount_cents: number; total_cents: number;
  execution_time: string | null; payment_terms: string | null; notes: string | null;
  approved_at: string | null; approved_by_name: string | null;
}
export interface Quote extends QuoteBody {
  id: string; public_token: string; version: number; status: Exclude<Status, "expired">; effective_status: Status;
  client_whatsapp: string | null; first_sent_at: string | null; view_count: number; last_viewed_at: string | null;
  client_comment: string | null; updated_at: string;
}
export interface QuoteEvent {
  id: number; type: string; actor: string; message: string | null; client_name: string | null; created_at: string;
}
export type SheetCompany = Pick<Company, "name" | "tagline" | "city" | "whatsapp" | "logo_path" | "brand_color">;
export interface PublicQuote {
  status: Status; version: number; show_branding: boolean; company: SheetCompany; quote: QuoteBody & { items: QuoteLine[] };
}
