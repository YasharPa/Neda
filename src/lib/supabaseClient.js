import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const apiUrl = import.meta.env.VITE_API_URL ?? "";
export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// בקשה לשרת שלנו. token אופציונלי: בלעדיו נשלחת בקשה ציבורית בלי Authorization
const request = async (path, options = {}, token) => {
  const headers = { "Content-Type": "application/json" };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${apiUrl}/api${path}`, { ...options, headers });
  if (res.status === 204) {
    return { data: null, error: null };
  }
  const body = await res.json();

  if (!res.ok) {
    return { data: null, error: body.error };
  }

  return { ...body, error: null };
};

// לנתיבים שדורשים התחברות - מצרף את ה-token של המשתמש המחובר
const apiFetch = async (path, options = {}) => {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  return request(path, options, session?.access_token);
};

// לנתיבים ציבוריים (גם לאורחים) - בלי token
const publicFetch = (path, options = {}) => request(path, options);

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
export const drivingAPI = {
  // העלאת תמונה
  async uploadImage(file, questionId = null) {
    try {
      const fileExt = file.name.split(".").pop();
      const fileName = `${questionId || Date.now()}_${Math.random()
        .toString(36)
        .substring(7)}.${fileExt}`;
      const filePath = `questions/${fileName}`;

      const { error } = await supabase.storage
        .from("question-images")
        .upload(filePath, file, {
          cacheControl: "3600",
          upsert: false,
        });

      if (error) throw error;

      // קבלת URL ציבורי
      const {
        data: { publicUrl },
      } = supabase.storage.from("question-images").getPublicUrl(filePath);

      return { data: { path: filePath, url: publicUrl }, error: null };
    } catch (error) {
      console.error("Error uploading image:", error);
      return { data: null, error };
    }
  },

  // מחיקת תמונה
  async deleteImage(imagePath) {
    try {
      const { error } = await supabase.storage
        .from("question-images")
        .remove([imagePath]);

      return { error };
    } catch (error) {
      console.error("Error deleting image:", error);
      return { error };
    }
  },

  // הוספת שאלה חדשה
  async addQuestion(questionData, imageFile = null) {
    try {
      let imageUrl = null;
      let imagePath = null;

      // העלאת תמונה אם קיימת
      if (imageFile) {
        const { data: imageData, error: imageError } =
          await this.uploadImage(imageFile);
        if (imageError) {
          console.error("Error uploading image:", imageError);
          return { data: null, error: imageError };
        }
        imageUrl = imageData.url;
        imagePath = imageData.path;
      }

      // הוספת השאלה עם URL התמונה
      const { data, error } = await supabase
        .from("driving_questions")
        .insert([
          {
            ...questionData,
            image_url: imageUrl,
            created_at: new Date().toISOString(),
          },
        ])
        .select();

      if (error) {
        // מחיקת התמונה אם נכשלה הוספת השאלה
        if (imagePath) {
          await this.deleteImage(imagePath);
        }
        throw error;
      }

      return { data, error: null };
    } catch (error) {
      console.error("Error adding question:", error);
      return { data: null, error };
    }
  },

  // עדכון שאלה
  async updateQuestion(questionId, questionData, newImageFile = null) {
    try {
      let imageUrl = questionData.image_url;
      let imagePath = null;

      // טיפול בתמונה חדשה
      if (newImageFile) {
        // מחיקת תמונה ישנה אם קיימת
        if (questionData.image_url) {
          const oldImagePath = questionData.image_url.split("/").pop();
          await this.deleteImage(`questions/${oldImagePath}`);
        }

        // העלאת תמונה חדשה
        const { data: imageData, error: imageError } = await this.uploadImage(
          newImageFile,
          questionId,
        );
        if (imageError) {
          console.error("Error uploading new image:", imageError);
          return { data: null, error: imageError };
        }
        imageUrl = imageData.url;
        imagePath = imageData.path;
      }

      // עדכון השאלה
      const { data, error } = await supabase
        .from("driving_questions")
        .update({
          ...questionData,
          image_url: imageUrl,
          updated_at: new Date().toISOString(),
        })
        .eq("id", questionId)
        .select();

      if (error) {
        // מחיקת התמונה החדשה אם נכשל העדכון
        if (imagePath) {
          await this.deleteImage(imagePath);
        }
        throw error;
      }

      return { data, error: null };
    } catch (error) {
      console.error("Error updating question:", error);
      return { data: null, error };
    }
  },

  // מחיקת שאלה
  async deleteQuestion(questionId) {
    try {
      // קבלת פרטי השאלה לפני מחיקה
      const { data: question } = await supabase
        .from("driving_questions")
        .select("image_url")
        .eq("id", questionId)
        .single();

      // מחיקת השאלה
      const { error } = await supabase
        .from("driving_questions")
        .delete()
        .eq("id", questionId);

      if (error) throw error;

      // מחיקת התמונה אם קיימת
      if (question?.image_url) {
        const imagePath = question.image_url.split("/").pop();
        await this.deleteImage(`questions/${imagePath}`);
      }

      return { error: null };
    } catch (error) {
      console.error("Error deleting question:", error);
      return { error };
    }
  },

  // העלאה מרובה של שאלות מ-JSON
  async bulkImportQuestions(questionsArray) {
    try {
      const results = [];
      const errors = [];

      for (let i = 0; i < questionsArray.length; i++) {
        const question = questionsArray[i];

        try {
          const { data, error } = await this.addQuestion(question);

          if (error) {
            errors.push({ index: i, question: question.question_he, error });
          } else {
            results.push(data[0]);
          }
        } catch (error) {
          errors.push({ index: i, question: question.question_he, error });
        }

        // המתנה קצרה בין העלאות כדי לא להעמיס על השרת
        await new Promise((resolve) => setTimeout(resolve, 100));
      }

      return {
        data: {
          imported: results.length,
          failed: errors.length,
          results,
          errors,
        },
        error: errors.length > 0 ? errors : null,
      };
    } catch (error) {
      console.error("Error in bulk import:", error);
      return { data: null, error };
    }
  },

  // קבלת כל השאלות (הפונקציות הקיימות נשארות)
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

  // שאר הפונקציות הקיימות...
  async getQuestionsByCategory(category) {
    try {
      const { data, error } = await supabase
        .from("driving_questions")
        .select("*")
        .eq("category", category)
        .eq("is_active", true)
        .order("id", { ascending: true });

      if (error) throw error;
      return { data: data || [], error: null };
    } catch (error) {
      console.error("Error fetching questions by category:", error);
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

  async getSmartNextQuestion(excludeIds = []) {
    try {
      const { data: categoryStats } = await this.getCategoryStats();

      let weakestCategory = null;
      let lowestSuccessRate = 1;

      if (categoryStats && categoryStats.length > 0) {
        categoryStats.forEach((stat) => {
          if (stat.total_questions > 0) {
            const successRate = stat.correct_answers / stat.total_questions;
            if (successRate < lowestSuccessRate) {
              lowestSuccessRate = successRate;
              weakestCategory = stat.category;
            }
          }
        });
      }

      let query = supabase
        .from("driving_questions")
        .select("*")
        .eq("is_active", true);

      if (excludeIds.length > 0) {
        query = query.not("id", "in", `(${excludeIds.join(",")})`);
      }

      if (weakestCategory) {
        query = query.eq("category", weakestCategory);
      }

      const { data, error } = await query.limit(10);

      if (error) throw error;

      if (!data || data.length === 0) {
        const { data: allQuestions, error: allError } = await supabase
          .from("driving_questions")
          .select("*")
          .eq("is_active", true)
          .not(
            "id",
            "in",
            excludeIds.length > 0 ? `(${excludeIds.join(",")})` : "(0)",
          )
          .limit(10);

        if (allError) throw allError;
        return {
          data:
            allQuestions && allQuestions.length > 0
              ? allQuestions[Math.floor(Math.random() * allQuestions.length)]
              : null,
          error: null,
        };
      }

      const randomQuestion = data[Math.floor(Math.random() * data.length)];
      return { data: randomQuestion, error: null };
    } catch (error) {
      console.error("Error getting smart next question:", error);
      return { data: null, error };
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

  async getCategories() {
    try {
      const { data, error } = await supabase
        .from("driving_questions")
        .select("category")
        .eq("is_active", true)
        .order("category", { ascending: true });

      if (error) throw error;

      const uniqueCategories = [...new Set(data.map((item) => item.category))];
      return { data: uniqueCategories, error: null };
    } catch (error) {
      console.error("Error fetching categories:", error);
      return { data: [], error };
    }
  },
};

export const sentenceCompletionAPI = {
  // פונקציות API רלוונטיות אם יש צורך
  async getData() {
    try {
      const { data, error } = await supabase
        .from("sentencecompletion")
        .select("*")
        .order("id", { ascending: true });

      if (error) throw error;
      return { data: data || [], error: null };
    } catch (error) {
      console.error("Error fetching sentence completion questions:", error);
      return { data: [], error };
    }
  },

  async saveSession({ total, correct }, userID) {
    try {
      const { data, error } = await supabase
        .from("sentence_sessions")
        .insert([{ user_id: userID, total, correct }])
        .select();

      if (error) throw error;
      return { data, error: null };
    } catch (error) {
      console.error("Error saving sentence session:", error);
      return { data: null, error };
    }
  },

  async getStats() {
    try {
      const { data, error } = await supabase.rpc("get_sentence_stats").single();

      if (error) throw error;

      const sessions = Number(data.sessions);
      const answered = Number(data.answered);
      const correct = Number(data.correct);
      const percentage =
        answered > 0 ? Math.round((correct / answered) * 100) : 0;

      return { data: { sessions, answered, correct, percentage }, error: null };
    } catch (error) {
      console.error("Error fetching sentence stats:", error);
      return { data: null, error };
    }
  },
};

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

export const writingAPI = {
  // משפטים להודעות יומיומיות לתרגול הכתבה, אפשר לסנן לפי קטגוריה
  async getPhrases(category = null) {
    try {
      let query = supabase
        .from("messaging_phrases")
        .select("id, text_he, text_fa, category, difficulty")
        .eq("is_active", true);

      if (category) {
        query = query.eq("category", category);
      }

      const { data, error } = await query;
      if (error) throw error;
      return { data: data || [], error: null };
    } catch (error) {
      console.error("Error fetching messaging phrases:", error);
      return { data: [], error };
    }
  },
};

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
