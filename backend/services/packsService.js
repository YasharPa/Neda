import HttpError from "../lib/HttpError.js";
import { normalizeHebrew } from "../lib/hebrewText.js";

const PACK_COLUMNS =
  "id, slug, title_he, title_fa, description_he, description_fa, icon";

export const getActivePacks = async (supabase) => {
  const { data, error } = await supabase
    .from("word_packs")
    .select(`${PACK_COLUMNS}, word_pack_items(count)`)
    .eq("is_active", true)
    .order("created_at", { ascending: true })
    .order("id", { ascending: true });

  if (error) throw error;

  // Supabase מחזיר את הספירה כמערך [{ count }] - הופכים אותה למספר אחד
  return data.map(({ word_pack_items, ...pack }) => ({
    ...pack,
    itemCount: word_pack_items[0]?.count ?? 0,
  }));
};

export const getPackBySlug = async (supabase, slug) => {
  const { data, error } = await supabase
    .from("word_packs")
    .select(
      `${PACK_COLUMNS}, items:word_pack_items(id, hebrew, persian, example_sentence, position)`,
    )
    .eq("slug", slug)
    .eq("is_active", true)
    .order("position", { referencedTable: "items", ascending: true })
    .maybeSingle();

  if (error) throw error;

  if (data === null) {
    throw new HttpError(404, "pack not found");
  }
  return data;
};

// PostgREST מחזיר עד 1000 שורות בבקשה, לכן קוראים את המילים בדפים
const WORDS_BATCH = 1000;

// כל ה-hebrew של המילים של המשתמש (RLS מגביל ל-user הנוכחי), מנורמלים לסט
const getMyNormalizedHebrew = async (supabase) => {
  const existing = new Set();
  let from = 0;
  let batch;
  do {
    const { data, error } = await supabase
      .from("user_words")
      .select("hebrew")
      .order("id", { ascending: true })
      .range(from, from + WORDS_BATCH - 1);

    if (error) throw error;

    batch = data;
    for (const word of batch) existing.add(normalizeHebrew(word.hebrew));
    from += WORDS_BATCH;
  } while (batch.length === WORDS_BATCH);

  return existing;
};

// הוספת חבילה: מעתיקה ל-user_words רק פריטים שחסרים (אחרי נרמול), ומחזירה ספירות בלבד
export const addPackToMyWords = async (supabase, userId, slug) => {
  const pack = await getPackBySlug(supabase, slug);
  const existing = await getMyNormalizedHebrew(supabase);

  const missing = [];
  for (const item of pack.items) {
    const key = normalizeHebrew(item.hebrew);
    if (existing.has(key)) continue;
    // מוסיפים לסט גם פריטים שנכנסים עכשיו, כדי שגם שני פריטים דומים באותה חבילה לא ייכנסו פעמיים
    existing.add(key);
    missing.push({
      user_id: userId,
      hebrew: item.hebrew,
      persian: item.persian,
      example_sentence: item.example_sentence,
      category: pack.title_he,
      difficulty: null,
    });
  }

  if (missing.length > 0) {
    const { error } = await supabase.from("user_words").insert(missing);
    if (error) throw error;
  }

  // רק אחרי שההכנסה הצליחה - רושמים מתי המשתמש הוסיף את החבילה
  const { error: additionError } = await supabase
    .from("user_pack_additions")
    .upsert(
      {
        user_id: userId,
        pack_id: pack.id,
        added_at: new Date().toISOString(),
      },
      { onConflict: "user_id,pack_id" },
    );

  if (additionError) throw additionError;

  return { added: missing.length, skipped: pack.items.length - missing.length };
};
