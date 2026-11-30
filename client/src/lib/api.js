import { supabase } from './supabase';

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export async function apiFetch(url, options = {}) {
  const { data: { session } } = await supabase.auth.getSession();
  const headers = new Headers(options.headers || {});
  if (session?.access_token) {
    headers.set('Authorization', `Bearer ${session.access_token}`);
  }
  return fetch(`${apiBaseUrl}${url}`, { ...options, headers });
}

export async function apiRequest(url, options = {}) {
  const response = await apiFetch(url, options);
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error || `Request failed with status ${response.status}`);
  }
  return result;
}

export function usernameToAuthEmail(username) {
  return `${username.trim().toLowerCase()}@login.invoice-manager.invalid`;
}
