import { supabase, request } from "./client";

export const clozeAPI = {
  // משפטי השלמת-מילה מהשרת: { data, skippedMyWords, error }.
  // הנתיב עם אימות אופציונלי - שולחים token כשיש, ועובד גם בלעדיו (אורח)
  async getSentences() {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      const { data, skippedMyWords, error } = await request(
        "/cloze-sentences",
        {},
        session?.access_token,
      );
      if (error) throw new Error(error);

      return { data, skippedMyWords, error: null };
    } catch (error) {
      console.error("Error fetching cloze sentences:", error);
      return { data: [], skippedMyWords: 0, error };
    }
  },
};
