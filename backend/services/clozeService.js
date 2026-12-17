import { blankWord } from "../lib/blankWord.js";
import { normalizeHebrew } from "../lib/hebrewText.js";

// הופכת שורות (פריטי חבילה או מילים שלי) לפריטי השלמת-מילה.
// שורה שאי אפשר להסתיר בה את המילה (ראו blankWord) לא נכללת.
// source: "pack" או "myWords"
const toClozeItems = (rows, source) =>
  rows.flatMap((row) => {
    const sentence = blankWord(row.example_sentence, row.hebrew);
    if (sentence === null) return [];

    return [
      {
        source,
        sourceId: row.id,
        sentence,
        answer: row.hebrew,
        translation: row.persian,
        fullSentence: row.example_sentence,
      },
    ];
  });

// משפטי השלמת-מילה מדוגמאות של פריטי חבילה בחבילות פעילות.
// פריט שאי אפשר להסתיר בו את המילה (ראו blankWord) לא נכלל.
// נקרא בבקשה אחת: PostgREST מחזיר עד 1000 שורות, ובחבילות יש כמה מאות פריטים.
const getPackSentences = async (supabase) => {
  const { data, error } = await supabase
    .from("word_pack_items")
    .select("id, hebrew, persian, example_sentence, pack:word_packs!inner(is_active)")
    .eq("pack.is_active", true)
    .order("id", { ascending: true });

  if (error) throw error;

  return toClozeItems(data, "pack");
};

// משפטי השלמת-מילה מהמילים של המשתמש (RLS מגביל לשורות שלו).
// sentences: המילים שאפשר לבנות מהן שאלה; skipped: כמה לא
// (אין משפט, או שהמילה לא מופיעה בו). כמו בחבילות, בקריאה אחת (עד 1000 שורות).
const getMyWordsSentences = async (userSupabase) => {
  const { data, error } = await userSupabase
    .from("user_words")
    .select("id, hebrew, persian, example_sentence")
    .order("created_at", { ascending: true });

  if (error) throw error;

  const sentences = toClozeItems(data, "myWords");

  return { sentences, skipped: data.length - sentences.length };
};

// userSupabase: ה-client של המשתמש המחובר, או undefined לאורח
export const getClozeSentences = async (supabase, userSupabase) => {
  const packSentences = await getPackSentences(supabase);
  if (!userSupabase) return { data: packSentences, skippedMyWords: 0 };

  const mine = await getMyWordsSentences(userSupabase);

  // פריט חבילה שהמילה שלו כבר ב"המילים שלי" מופיע רק פעם אחת, כמילה שלי.
  // מילה שלי שאי אפשר לבנות ממנה שאלה לא מסתירה את פריט החבילה - אחרת המילה לא תופיע בכלל
  const myHebrew = new Set(mine.sentences.map((item) => normalizeHebrew(item.answer)));
  const packOnly = packSentences.filter(
    (item) => !myHebrew.has(normalizeHebrew(item.answer)),
  );

  return { data: [...mine.sentences, ...packOnly], skippedMyWords: mine.skipped };
};
