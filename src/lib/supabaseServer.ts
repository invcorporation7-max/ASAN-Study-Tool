import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null | undefined;

export function getSupabaseServerClient(): SupabaseClient | null {
  if (cachedClient !== undefined) return cachedClient;
  const url = String(process.env.SUPABASE_URL || '').trim();
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !key) {
    cachedClient = null;
    return null;
  }
  try {
    cachedClient = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  } catch (err) {
    console.warn('Supabase client init skipped:', err instanceof Error ? err.message : err);
    cachedClient = null;
  }
  return cachedClient;
}

export function getExamLedgerBucketName(): string {
  return String(process.env.SUPABASE_STORAGE_BUCKET || 'exam-materials').trim() || 'exam-materials';
}
