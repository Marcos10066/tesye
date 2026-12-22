import { createClient } from "@supabase/supabase-js";

// A chave "publishable" é pública por definição: quem protege os dados é o RLS do banco.
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "https://nltbfkjtndlyrcuugqkr.supabase.co";
const KEY = import.meta.env.VITE_SUPABASE_KEY || "sb_publishable_zoF93dhbWlTsQ4b4wcAwOA_-IKwfudI";

export const db = createClient(SUPABASE_URL, KEY);
export const CONTACT_EMAIL: string = import.meta.env.VITE_CONTACT_EMAIL || "";
export const logoUrl = (path: string | null) =>
  path ? `${SUPABASE_URL}/storage/v1/object/public/logos/${path}` : null;
