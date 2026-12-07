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
  const myNormalizedHebrew = new Set();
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
    for (const word of batch) myNormalizedHebrew.add(normalizeHebrew(word.hebrew));
    from += WORDS_BATCH;
  } while (batch.length === WORDS_BATCH);

  return myNormalizedHebrew;
};

// הפריטים שחסרים במילים שלי אחרי נרמול. פריט שחוזר על פריט קודם ברשימה נשאר פעם אחת,
// כדי ששני פריטים דומים באותה חבילה לא ייכנסו (או ייספרו) פעמיים
const keepMissingItems = (items, myNormalizedHebrew) => {
  const seen = new Set(myNormalizedHebrew);
  return items.filter((item) => {
    const key = normalizeHebrew(item.hebrew);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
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
  const additionsOfActivePacks = additions.filter((addition) => addition.pack !== null);
  if (additionsOfActivePacks.length === 0) return [];

  // רק פריטים שנוצרו אחרי ההוספה הכי ישנה יכולים להיות חדשים בחבילה כלשהי
  const { data: items, error: itemsError } = await supabase
    .from("word_pack_items")
    .select("pack_id, hebrew, created_at")
    .in(
      "pack_id",
      additionsOfActivePacks.map((addition) => addition.pack_id),
    )
    .gt("created_at", additionsOfActivePacks[0].added_at);

  if (itemsError) throw itemsError;

  // קוראים את המילים שלי רק אם יש בכלל מה לבדוק
  const myNormalizedHebrew =
    items.length > 0 ? await getMyNormalizedHebrew(supabase) : new Set();

  // כל חבילה נספרת לבד, מול ה-added_at שלה
  return additionsOfActivePacks.map((addition) => {
    const addedAt = Date.parse(addition.added_at);
    const itemsSinceAddition = items.filter(
      (item) =>
        item.pack_id === addition.pack_id && Date.parse(item.created_at) > addedAt,
    );

    return {
      pack_id: addition.pack_id,
      slug: addition.pack.slug,
      added_at: addition.added_at,
      newItemCount: keepMissingItems(itemsSinceAddition, myNormalizedHebrew).length,
    };
  });
};

// הוספת חבילה: מעתיקה ל-user_words רק פריטים שחסרים (אחרי נרמול), ומחזירה ספירות בלבד
export const addPackToMyWords = async (supabase, userId, slug) => {
  const { data: packRow, error: packError } = await supabase
    .from("word_packs")
    .select("id")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();

  if (packError) throw packError;
  if (packRow === null) {
    throw new HttpError(404, "pack not found");
  }

  // רושמים את ההוספה לפני שקוראים את הפריטים, עם now() של Postgres:
  // פריט שנוסף לחבילה מעכשיו - או שנקרא ומועתק, או שהוא אחרי added_at ונספר כפריט חדש
  const { error: additionError } = await supabase.rpc("mark_pack_added", {
    p_pack_id: packRow.id,
  });
  if (additionError) throw additionError;

  const pack = await getPackBySlug(supabase, slug);
  const myNormalizedHebrew = await getMyNormalizedHebrew(supabase);

  const missing = keepMissingItems(pack.items, myNormalizedHebrew).map((item) => ({
    user_id: userId,
    hebrew: item.hebrew,
    persian: item.persian,
    example_sentence: item.example_sentence,
    category: pack.title_he,
    difficulty: null,
  }));

  if (missing.length > 0) {
    const { error } = await supabase.from("user_words").insert(missing);
    if (error) throw error;
  }

  return { added: missing.length, skipped: pack.items.length - missing.length };
};
