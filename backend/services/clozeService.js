import { blankWord } from "../lib/blankWord.js";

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

  return data.flatMap((item) => {
    const sentence = blankWord(item.example_sentence, item.hebrew);
    if (sentence === null) return [];

    return [
      {
        source: "pack",
        sourceId: item.id,
        sentence,
        answer: item.hebrew,
        translation: item.persian,
        fullSentence: item.example_sentence,
      },
    ];
  });
};

export const getClozeSentences = async (supabase) => {
  const data = await getPackSentences(supabase);

  // skippedMyWords יתמלא כשיתווספו המילים שלי (אורחים: תמיד 0)
  return { data, skippedMyWords: 0 };
};
