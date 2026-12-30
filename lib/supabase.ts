import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** True bila env var Supabase sudah diisi (bukan placeholder). */
export const isSupabaseConfigured = Boolean(
  url &&
    anonKey &&
    url.startsWith("https://") &&
    !url.includes("your-project-ref") &&
    anonKey !== "your-anon-public-key",
);

let client: SupabaseClient | null = null;

/**
 * Client Supabase (anon key + Row Level Security).
 * Mengembalikan null bila env var belum diisi, supaya UI bisa
 * menampilkan layar setup alih-alih crash.
 */
export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!client) {
    client = createClient(url as string, anonKey as string, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return client;
}
