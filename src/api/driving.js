import { supabase, apiFetch } from "./client";

export const drivingAPI = {
  // כל השאלות הפעילות
  async getAllQuestions() {
    try {
      const { data, error } = await supabase
        .from("driving_questions")
        .select("*")
        .eq("is_active", true)
        .order("id", { ascending: true });

      if (error) throw error;
      return { data: data || [], error: null };
    } catch (error) {
      console.error("Error fetching driving questions:", error);
      return { data: [], error };
    }
  },

  // שמירת תוצאת תשובה
  async saveQuizResult(
    sessionId,
    questionId,
    selectedAnswer,
    responseTime = null,
  ) {
    try {
      const { data, error } = await apiFetch("/driving/results", {
        method: "POST",
        body: JSON.stringify({
          sessionId,
          questionId,
          selectedAnswer,
          responseTime,
        }),
      });

      if (error) throw error;

      return { data, error: null };
    } catch (error) {
      console.error("Error saving quiz result:", error);
      return { data: null, error };
    }
  },

  async getCategoryStats() {
    try {
      const { data, error } = await supabase
        .from("user_category_stats")
        .select("*")
        .order("category", { ascending: true });

      if (error) throw error;
      return { data: data || [], error: null };
    } catch (error) {
      console.error("Error fetching category stats:", error);
      return { data: [], error };
    }
  },

  async getRecentResults(limit = 50) {
    try {
      const { data, error } = await supabase
        .from("user_quiz_results")
        .select(
          `
          *,
          driving_questions (
            category,
            question_he,
            question_fa
          )
        `,
        )
        .order("created_at", { ascending: false })
        .limit(limit);

      if (error) throw error;
      return { data: data || [], error: null };
    } catch (error) {
      console.error("Error fetching recent results:", error);
      return { data: [], error };
    }
  },
};
