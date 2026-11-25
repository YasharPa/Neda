import { supabase } from "../lib/supabase.js";
import { getSignByCode, getSignsPage } from "../services/signsService.js";

// תמרורים הם תוכן ציבורי, לכן משתמשים ב-client הכללי ולא ב-req.supabase
export const getSign = async (req, res) => {
  const data = await getSignByCode(supabase, req.params.code);

  res.json({ data: data });
};

export const listSigns = async (req, res) => {
  const result = await getSignsPage(supabase, req.pagination);

  res.json(result);
};
