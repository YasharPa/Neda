import { supabase } from "../lib/supabase.js";
import { getClozeSentences } from "../services/clozeService.js";

// משפטי חבילות הם תוכן ציבורי (ה-client הכללי); המילים שלי נקראות
// ב-client של המשתמש, רק כשנשלח token תקין (אחרת req.supabase לא קיים)
export const listClozeSentences = async (req, res) => {
  const result = await getClozeSentences(supabase, req.supabase);

  res.json(result);
};
