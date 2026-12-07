import { supabase } from "../lib/supabase.js";
import {
  addPackToMyWords,
  getActivePacks,
  getMyPackAdditions,
  getPackBySlug,
} from "../services/packsService.js";

// חבילות הן תוכן ציבורי (גם לאורחים), לכן משתמשים ב-client הכללי ולא ב-req.supabase
export const listPacks = async (req, res) => {
  const data = await getActivePacks(supabase);

  res.json({ data });
};

export const getPack = async (req, res) => {
  const data = await getPackBySlug(supabase, req.params.slug);

  res.json({ data });
};

// החבילות שהמשתמש הוסיף ומספר הפריטים החדשים - נתונים אישיים, לכן req.supabase
export const getMyPacks = async (req, res) => {
  const data = await getMyPackAdditions(req.supabase);

  res.json({ data });
};

// הוספה כותבת למילים של המשתמש - לכן req.supabase (RLS בשם המשתמש)
export const addPack = async (req, res) => {
  const data = await addPackToMyWords(
    req.supabase,
    req.user.id,
    req.params.slug,
  );

  res.status(201).json({ data });
};
