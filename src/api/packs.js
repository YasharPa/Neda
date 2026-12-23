import { apiFetch, publicFetch } from "./client";

export const packsAPI = {
  // החבילות הפעילות, עם itemCount לכל חבילה
  async getAll() {
    try {
      const { data, error } = await publicFetch("/packs");
      if (error) throw new Error(error);

      return { data, error: null };
    } catch (error) {
      console.error("Error fetching packs:", error);
      return { data: null, error };
    }
  },

  // חבילה אחת עם הפריטים שלה לפי הסדר (items)
  async getBySlug(slug) {
    try {
      const { data, error } = await publicFetch(
        `/packs/${encodeURIComponent(slug)}`,
      );
      if (error) throw new Error(error);

      return { data, error: null };
    } catch (error) {
      console.error("Error fetching pack:", error);
      return { data: null, error };
    }
  },

  // החבילות שהמשתמש הוסיף: [{ pack_id, slug, added_at, newItemCount }]. רק למשתמש מחובר
  async getMine() {
    try {
      const { data, error } = await apiFetch("/packs/mine");
      if (error) throw new Error(error);

      return { data, error: null };
    } catch (error) {
      console.error("Error fetching my packs:", error);
      return { data: null, error };
    }
  },

  // הוספת חבילה למילים שלי (משתמש מחובר). השרת מחליט מה חסר ומחזיר { added, skipped }
  async add(slug) {
    try {
      const { data, error } = await apiFetch(
        `/packs/${encodeURIComponent(slug)}/add`,
        { method: "POST" },
      );
      if (error) throw new Error(error);

      return { data, error: null };
    } catch (error) {
      console.error("Error adding pack:", error);
      return { data: null, error };
    }
  },
};
