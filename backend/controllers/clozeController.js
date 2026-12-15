import { supabase } from "../lib/supabase.js";
import { getClozeSentences } from "../services/clozeService.js";

// משפטי חבילות הם תוכן ציבורי, לכן ה-client הכללי
export const listClozeSentences = async (req, res) => {
  const result = await getClozeSentences(supabase);

  res.json(result);
};
