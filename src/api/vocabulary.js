import { supabase, apiFetch } from "./client";

export const vocabularyAPI = {
  async getAll() {
    let allWords = [];
    let page = 1;
    let hasMore;
    do {
      const result = await apiFetch(`/words?page=${page}&limit=100`);
      if (result.error) throw new Error(result.error);
      allWords = [...allWords, ...result.data];
      hasMore = result.hasMore;
      page++;
    } while (hasMore);

    return { data: allWords, error: null };
  },

  async add(wordData) {
    try {
      const { data, error } = await apiFetch("/words/", {
        method: "POST",
        body: JSON.stringify(wordData),
      });
      if (error) throw error;

      return { data: [data], error: null };
    } catch (error) {
      console.error("Error adding word:", error);
      return { data: null, error };
    }
  },

  async update(wordId, wordData) {
    try {
      const { data, error } = await apiFetch(`/words/${wordId}`, {
        method: "PUT",
        body: JSON.stringify(wordData),
      });

      if (error) throw error;

      return { data, error: null };
    } catch (error) {
      console.error("Error updating word:", error);
      return { data: null, error };
    }
  },

  async updateDifficulty(id, difficulty) {
    try {
      const { data, error } = await apiFetch(`/words/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ difficulty }),
      });

      if (error) throw error;
      return { data, error: null };
    } catch (error) {
      console.error("Error updating difficulty:", error);
      return { data: null, error };
    }
  },

  async delete(id) {
    try {
      const { error } = await apiFetch(`/words/${id}`, {
        method: "DELETE",
      });

      if (error) throw error;
      return { error: null };
    } catch (error) {
      console.error("Error deleting word:", error);
      return { error };
    }
  },

  async getStats() {
    try {
      const { data: allWords, error: allError } = await supabase
        .from("user_words")
        .select("id, difficulty");

      if (allError) throw allError;

      const stats = {
        total: allWords.length,
        classified: allWords.filter((word) => word.difficulty !== null).length,
        easy: allWords.filter((word) => word.difficulty === "easy").length,
        medium: allWords.filter((word) => word.difficulty === "medium").length,
        hard: allWords.filter((word) => word.difficulty === "hard").length,
        unclassified: allWords.filter((word) => word.difficulty === null)
          .length,
      };

      return { data: stats, error: null };
    } catch (error) {
      console.error("Error fetching stats:", error);
      return { data: null, error };
    }
  },
};
