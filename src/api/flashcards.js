import { supabase } from "./client";

export const flashcardsAPI = {
  async saveSession({ deckType, known, partial, unknown }, userID) {
    try {
      const { data, error } = await supabase
        .from("flashcard_sessions")
        .insert([
          {
            user_id: userID,
            deck_type: deckType,
            total_cards: known + partial + unknown,
            known,
            partial,
            unknown,
          },
        ])
        .select();

      if (error) throw error;
      return { data, error: null };
    } catch (error) {
      console.error("Error saving flashcard session:", error);
      return { data: null, error };
    }
  },

  async getStats() {
    try {
      const { data, error } = await supabase
        .rpc("get_flashcard_stats")
        .single();

      if (error) throw error;

      const sessions = Number(data.sessions);
      const cardsReviewed = Number(data.cards_reviewed);
      const known = Number(data.known);
      const knownPercentage =
        cardsReviewed > 0 ? Math.round((known / cardsReviewed) * 100) : 0;

      return {
        data: { sessions, cardsReviewed, known, knownPercentage },
        error: null,
      };
    } catch (error) {
      console.error("Error fetching flashcard stats:", error);
      return { data: null, error };
    }
  },
};
