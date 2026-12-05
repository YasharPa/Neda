import { supabase } from "../lib/supabase.js";
import { getActivePacks, getPackBySlug } from "../services/packsService.js";

// חבילות הן תוכן ציבורי (גם לאורחים), לכן משתמשים ב-client הכללי ולא ב-req.supabase
export const listPacks = async (req, res) => {
  const data = await getActivePacks(supabase);

  res.json({ data });
};

export const getPack = async (req, res) => {
  const data = await getPackBySlug(supabase, req.params.slug);

  res.json({ data });
};
