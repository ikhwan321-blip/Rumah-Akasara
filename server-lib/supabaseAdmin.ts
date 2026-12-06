import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedAdminClient: SupabaseClient | null = null;

export function getSupabaseConfigStatus() {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const anonKey = (process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  const isPlaceholderUrl = !url || url.includes('YOUR_PROJECT_ID');
  const isPlaceholderService = !serviceKey || serviceKey.includes('YOUR_SUPABASE_SERVICE_ROLE_KEY');
  const isPlaceholderAnon = !anonKey || anonKey.includes('YOUR_SUPABASE_ANON_KEY');

  return {
    configured: !isPlaceholderUrl && !isPlaceholderService,
    clientConfigured: !isPlaceholderUrl && !isPlaceholderAnon,
    url: isPlaceholderUrl ? '' : url,
    serviceKey: isPlaceholderService ? '' : serviceKey,
  };
}

export function getSupabaseAdmin(): SupabaseClient | null {
  const status = getSupabaseConfigStatus();
  if (!status.configured) return null;
  if (!cachedAdminClient) {
    cachedAdminClient = createClient(status.url, status.serviceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return cachedAdminClient;
}
