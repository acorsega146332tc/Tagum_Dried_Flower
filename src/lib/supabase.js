import { createClient } from '@supabase/supabase-js';

// Read from .env (restart the dev server after changing it).
const url = (import.meta.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
const key = (import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim();

// A working config needs a real https project URL (never the bare supabase.co
// domain) and a real key. Anything else shows the setup screen instead of
// failing later with a confusing "Failed to fetch" on login/signup.
function isValidUrl(value) {
  if (!value || value.includes('YOUR_PROJECT')) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && parsed.hostname.includes('.') && parsed.hostname !== 'supabase.co';
  } catch {
    return false;
  }
}

const isValidKey = Boolean(key) && !key.includes('YOUR_SUPABASE') && !key.includes('YOUR_PUBLISHABLE') && key.length > 20;

export const isSupabaseConfigured = isValidUrl(url) && isValidKey;
export const supabase = isSupabaseConfigured ? createClient(url, key) : null;
