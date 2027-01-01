import 'server-only';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | null = null;

/**
 * Server-side Supabase client. It uses the secret key, which bypasses RLS,
 * so every query must filter by the Clerk user ID itself.
 *
 * Created on first use so that a build without the secret key still succeeds.
 */
export function getSupabase(): SupabaseClient {
  if (client) return client;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!url?.startsWith('http')) {
    throw new Error('NEXT_PUBLIC_SUPABASE_URL is missing or is not a URL');
  }
  if (!secretKey) {
    throw new Error('SUPABASE_SECRET_KEY is missing');
  }

  client = createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}
