import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const apiUrl = import.meta.env.VITE_API_URL ?? "";
export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// בקשה לשרת שלנו. token אופציונלי: בלעדיו נשלחת בקשה ציבורית בלי Authorization
export const request = async (path, options = {}, token) => {
  const headers = { "Content-Type": "application/json" };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${apiUrl}/api${path}`, { ...options, headers });
  if (res.status === 204) {
    return { data: null, error: null };
  }
  const body = await res.json();

  if (!res.ok) {
    return { data: null, error: body.error };
  }

  return { ...body, error: null };
};

// לנתיבים שדורשים התחברות - מצרף את ה-token של המשתמש המחובר
export const apiFetch = async (path, options = {}) => {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  return request(path, options, session?.access_token);
};

// לנתיבים ציבוריים (גם לאורחים) - בלי token
export const publicFetch = (path, options = {}) => request(path, options);
