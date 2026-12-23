import { supabase } from "./client";

export const signsAPI = {
  async getPage(from, to) {
    try {
      const { data, error } = await supabase
        .from("road_signs")
        .select("*")
        // סדר קבוע – אחרת עמודים עלולים לחזור על תמרורים או לדלג עליהם
        .order("sign_code", { ascending: true })
        .range(from, to);

      if (error) throw error;
      return { data: data || [], error: null };
    } catch (error) {
      console.error("Error fetching road signs page:", error);
      return { data: [], error };
    }
  },

  async getAll() {
    try {
      const { data, error } = await supabase
        .from("road_signs")
        .select("sign_code, image_url, hebrew_name, persian_name, category")
        .order("sign_code", { ascending: true });

      if (error) throw error;
      return { data: data || [], error: null };
    } catch (error) {
      console.error("Error fetching road signs:", error);
      return { data: [], error };
    }
  },
};
