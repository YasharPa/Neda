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

// החבילות שהמשתמש הוסיף, ולכל אחת כמה פריטים חדשים יש בה:
// פריטים שנוספו לחבילה אחרי ההוספה האחרונה, וחסרים במילים שלי אחרי נרמול.
// פריט ישן שהמשתמש מחק לא נספר, כי הוא נוצר לפני added_at.
export const getMyPackAdditions = async (supabase) => {
  const { data: additions, error } = await supabase
    .from("user_pack_additions")
    .select("pack_id, added_at, pack:word_packs(slug)")
    .order("added_at", { ascending: true });

  if (error) throw error;

  // חבילה שכובתה (is_active = false) חוזרת עם pack = null בגלל ה-RLS - לא מציגים אותה
  const activeAdditions = additions.filter((addition) => addition.pack !== null);
  if (activeAdditions.length === 0) return [];

  // רק פריטים שנוצרו אחרי ההוספה הכי ישנה יכולים להיות חדשים בחבילה כלשהי
  const { data: items, error: itemsError } = await supabase
    .from("word_pack_items")
    .select("pack_id, hebrew, created_at")
    .in(
      "pack_id",
      activeAdditions.map((addition) => addition.pack_id),
    )
    .gt("created_at", activeAdditions[0].added_at);

  if (itemsError) throw itemsError;

  const addedAtByPack = new Map(
    activeAdditions.map((addition) => [addition.pack_id, Date.parse(addition.added_at)]),
  );
  const itemsSinceAddition = items.filter(
    (item) => Date.parse(item.created_at) > addedAtByPack.get(item.pack_id),
  );

  // קוראים את המילים שלי רק אם יש בכלל מה לבדוק
  const existing =
    itemsSinceAddition.length > 0 ? await getMyNormalizedHebrew(supabase) : new Set();

  // לכל חבילה: סט של פריטים חדשים מנורמלים, כדי ששני פריטים דומים ייספרו פעם אחת (כמו בהוספה)
  const newByPack = new Map();
  for (const item of itemsSinceAddition) {
    const key = normalizeHebrew(item.hebrew);
    if (existing.has(key)) continue;
    if (!newByPack.has(item.pack_id)) newByPack.set(item.pack_id, new Set());
    newByPack.get(item.pack_id).add(key);
  }

  return activeAdditions.map((addition) => ({
    pack_id: addition.pack_id,
    slug: addition.pack.slug,
    added_at: addition.added_at,
    newItems: newByPack.get(addition.pack_id)?.size ?? 0,
  }));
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
