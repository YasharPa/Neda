import { createClient } from "@supabase/supabase-js";
import { createUserClient } from "../../lib/supabase.js";

// מתחבר כמשתמש הבדיקה ומחזיר טוקן טרי + לקוח שפועל כמוהו (RLS מגביל לשורות שלו)
export const signInTestUser = async () => {
  if (!process.env.TEST_USER_EMAIL || !process.env.TEST_USER_PASSWORD) {
    throw new Error("missing TEST_USER_EMAIL / TEST_USER_PASSWORD: create backend/.env.test (variables listed in CLAUDE.md)");
  }
  // לקוח נפרד בכוונה: התחברות דרך `supabase` המשותף מ-lib הייתה שומרת בו את הסשן,
  // ואז גם הקריאות הציבוריות של האפליקציה בבדיקות היו רצות כמשתמש הבדיקה
  const client = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_ANON_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const { data, error } = await client.auth.signInWithPassword({
    email: process.env.TEST_USER_EMAIL,
    password: process.env.TEST_USER_PASSWORD,
  });
  if (error) throw new Error(`test user sign-in failed: ${error.message}`);

  const token = data.session.access_token;
  return { token, userClient: createUserClient(token), userId: data.user.id };
};

// מוחק את המילים של משתמש הבדיקה. RLS מבטיח שנמחקות רק שורות שלו.
// (תוצאות חידון אין מדיניות מחיקה, ולכן הן לא מתאפסות - הבדיקות לא תלויות בהן)
export const resetTestUser = async (userClient) => {
  const { error } = await userClient
    .from("user_words")
    .delete()
    .not("id", "is", null);
  if (error) throw error;
};
