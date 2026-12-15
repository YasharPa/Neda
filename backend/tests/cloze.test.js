import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { signInTestUser, resetTestUser } from "./helpers/testUser.js";
import app from "../app.js";

describe("GET /api/cloze-sentences (guest)", () => {
  it("returns only pack items with a blank, and skippedMyWords 0", async () => {
    const res = await request(app).get("/api/cloze-sentences");

    expect(res.status).toBe(200);
    expect(res.body.skippedMyWords).toBe(0);
    expect(res.body.data.length).toBeGreaterThan(0);

    for (const item of res.body.data) {
      expect(item.source).toBe("pack");
      expect(item.sourceId).toBeTruthy();
      expect(item.sentence).toContain("___");
      expect(item.answer).toBeTruthy();
      expect(item.translation).toBeTruthy();
      expect(item.fullSentence).toBeTruthy();
      expect(item.fullSentence).not.toContain("___");
    }
  });

  it("leaves out Pack items that cannot be blanked", async () => {
    const packs = (await request(app).get("/api/packs")).body.data;
    const totalItems = packs.reduce((sum, pack) => sum + pack.itemCount, 0);

    const res = await request(app).get("/api/cloze-sentences");

    // חלק מהפריטים (למשל צירופים ארוכים משתי מילים) לא ניתנים להסתרה
    expect(res.body.data.length).toBeLessThan(totalItems);
  });
});

describe("GET /api/cloze-sentences (signed in)", () => {
  let token;
  let userClient;
  let userId;
  const auth = () => ({ Authorization: `Bearer ${token}` });

  const addWord = async (word) => {
    const { data, error } = await userClient
      .from("user_words")
      .insert({ ...word, user_id: userId })
      .select()
      .single();
    if (error) throw error;
    return data;
  };

  const getCloze = () => request(app).get("/api/cloze-sentences").set(auth());

  beforeAll(async () => {
    ({ token, userClient, userId } = await signInTestUser());
  });

  // כל בדיקה מתחילה בלי מילים של משתמש הבדיקה
  beforeEach(async () => {
    await resetTestUser(userClient);
  });

  afterAll(async () => {
    await resetTestUser(userClient);
  });

  it("adds the user's usable words as myWords items", async () => {
    const word = await addWord({
      hebrew: "מחשב",
      persian: "کامپیوتر",
      example_sentence: "אני עובד על המחשב כל יום",
    });

    const res = await getCloze();

    expect(res.status).toBe(200);
    const mine = res.body.data.filter((item) => item.source === "myWords");
    expect(mine).toEqual([
      {
        source: "myWords",
        sourceId: word.id,
        sentence: "אני עובד על ה___ כל יום",
        answer: "מחשב",
        translation: "کامپیوتر",
        fullSentence: "אני עובד על המחשב כל יום",
      },
    ]);
    expect(res.body.skippedMyWords).toBe(0);
  });

  it("counts words whose example sentence lacks the word in skippedMyWords", async () => {
    await addWord({
      hebrew: "מחשב",
      persian: "کامپیوتر",
      example_sentence: "אני אוהב לקרוא ספרים בערב",
    });
    await addWord({ hebrew: "שולחן", persian: "میز", example_sentence: "" });

    const res = await getCloze();

    expect(res.body.data.filter((item) => item.source === "myWords")).toHaveLength(0);
    expect(res.body.skippedMyWords).toBe(2);
  });

  it("shows a Pack item that matches one of the user's words once, as myWords", async () => {
    const guest = (await request(app).get("/api/cloze-sentences")).body.data;
    const packItem = guest[0];
    const word = await addWord({
      hebrew: packItem.answer,
      persian: packItem.translation,
      example_sentence: packItem.fullSentence,
    });

    const res = await getCloze();

    const matching = res.body.data.filter((item) => item.answer === packItem.answer);
    expect(matching).toHaveLength(1);
    expect(matching[0].source).toBe("myWords");
    expect(matching[0].sourceId).toBe(word.id);
  });

  it("returns 401 with an error for an invalid token, not guest data", async () => {
    const res = await request(app)
      .get("/api/cloze-sentences")
      .set({ Authorization: "Bearer not-a-real-token" });

    expect(res.status).toBe(401);
    expect(res.body.error).toBeTruthy();
    expect(res.body.data).toBeUndefined();
  });
});
