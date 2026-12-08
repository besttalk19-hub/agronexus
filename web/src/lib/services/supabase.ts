import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const globalForSupabase = globalThis as typeof globalThis & {
  __agronexusSupabaseClient?: SupabaseClient;
  __agronexusSupabaseCacheKey?: string;
};

function getSupabaseEnv(): { url: string; key: string } {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    ""
  ).trim();
  return { url, key };
}

function isPlaceholder(value: string): boolean {
  const lower = value.toLowerCase();
  return (
    !lower ||
    lower.includes("your-project-id") ||
    lower.includes("your-service-role") ||
    lower.includes("your-anon-key")
  );
}

/**
 * Mengembalikan true jika URL Supabase & API key valid tersedia di environment.
 * Jika false, Data Service Layer otomatis fallback ke in-memory seed store lokal.
 */
export function isSupabaseConfigured(): boolean {
  const { url, key } = getSupabaseEnv();
  if (isPlaceholder(url) || isPlaceholder(key)) {
    return false;
  }
  return url.startsWith("http://") || url.startsWith("https://");
}

/**
 * Mengembalikan singleton Supabase server client untuk digunakan di Next.js Route Handlers.
 * Memprioritaskan SUPABASE_SERVICE_ROLE_KEY dengan fallback ke NEXT_PUBLIC_SUPABASE_ANON_KEY.
 */
export function getSupabaseAdminClient(): SupabaseClient {
  if (!isSupabaseConfigured()) {
    throw new Error(
      "Konfigurasi Supabase belum lengkap. Isi NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di .env.local."
    );
  }

  const { url, key } = getSupabaseEnv();
  const cacheKey = `${url}::${key.slice(0, 12)}`;

  if (
    globalForSupabase.__agronexusSupabaseClient &&
    globalForSupabase.__agronexusSupabaseCacheKey === cacheKey
  ) {
    return globalForSupabase.__agronexusSupabaseClient;
  }

  const client = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  globalForSupabase.__agronexusSupabaseClient = client;
  globalForSupabase.__agronexusSupabaseCacheKey = cacheKey;
  return client;
}
