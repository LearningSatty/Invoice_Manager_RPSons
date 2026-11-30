import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
const configuredMode = import.meta.env.VITE_APP_ENV;

if (!supabaseUrl || !supabaseAnonKey || configuredMode !== import.meta.env.MODE) {
  throw new Error(`Configure VITE_APP_ENV, VITE_SUPABASE_URL, and VITE_SUPABASE_ANON_KEY in the client .env.${import.meta.env.MODE} file`);
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
