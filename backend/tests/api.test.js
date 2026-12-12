import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { signInTestUser, resetTestUser } from "./helpers/auth.js";

// app נטען רק אחרי שהסביבה (מ-vitest.config.js) כבר קיימת, כי lib/supabase.js קורא אותה בזמן הטעינה
const { default: app } = await import("../app.js");

let token;
let userClient;
let userId;
const FAKE_USER_ID = "00000000-0000-0000-0000-000000000000";
const auth = () => ({ Authorization: `Bearer ${token}` });

const newWord = {
  hebrew: "שלום",
  persian: "سلام",
  example_sentence: "test sentence",
  category: "test",
};

beforeAll(async () => {
  ({ token, userClient, userId } = await signInTestUser());
  await resetTestUser(userClient);
});

afterAll(async () => {
  await resetTestUser(userClient);
});

describe("auth", () => {
  it("GET /api/health is public", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
  });

  it("rejects requests without a token", async () => {
    expect((await request(app).get("/api/words")).status).toBe(401);
    expect((await request(app).get("/api/me")).status).toBe(401);
  });

  it("rejects an invalid token", async () => {
    const res = await request(app)
      .get("/api/me")
      .set("Authorization", "Bearer not-a-real-token");
    expect(res.status).toBe(401);
  });

  it("GET /api/me returns the test user", async () => {
    const res = await request(app).get("/api/me").set(auth());
    expect(res.status).toBe(200);
    expect(res.body.email).toBe(process.env.TEST_USER_EMAIL);
  });
});

describe("words", () => {
  it("runs the full lifecycle: create, read, patch, update, delete", async () => {
    // create - a fake user_id in the body must be ignored
    const created = await request(app)
      .post("/api/words")
      .set(auth())
      .send({ ...newWord, user_id: FAKE_USER_ID });
    expect(created.status).toBe(201);
    const { id, user_id } = created.body.data;
    expect(user_id).toBe(userId);

    const got = await request(app).get(`/api/words/${id}`).set(auth());
    expect(got.status).toBe(200);
    expect(got.body.data.hebrew).toBe("שלום");

    const list = await request(app).get("/api/words?limit=10").set(auth());
    expect(list.status).toBe(200);
    expect(list.body.data.map((word) => word.id)).toContain(id);
    expect(list.body.total).toBe(1);

    const patched = await request(app)
      .patch(`/api/words/${id}`)
      .set(auth())
      .send({ difficulty: "easy" });
    expect(patched.status).toBe(200);
    expect(patched.body.data.difficulty).toBe("easy");

    const bad = await request(app)
      .patch(`/api/words/${id}`)
      .set(auth())
      .send({ difficulty: "banana" });
    expect(bad.status).toBe(400);

    const updated = await request(app)
      .put(`/api/words/${id}`)
      .set(auth())
      .send({ ...newWord, hebrew: "תודה", example_sentence: "edited" });
    expect(updated.status).toBe(200);
    expect(updated.body.data.hebrew).toBe("תודה");

    expect((await request(app).delete(`/api/words/${id}`).set(auth())).status).toBe(204);
    expect((await request(app).delete(`/api/words/${id}`).set(auth())).status).toBe(404);
    expect((await request(app).get(`/api/words/${id}`).set(auth())).status).toBe(404);
  });

  it("rejects a word with a missing field", async () => {
    const res = await request(app)
      .post("/api/words")
      .set(auth())
      .send({ hebrew: "שלום" });
    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });

  it("returns 404 for an id that is not a uuid or does not exist", async () => {
    expect((await request(app).get("/api/words/abc").set(auth())).status).toBe(404);
    const missing = "11111111-1111-1111-1111-111111111111";
    const res = await request(app)
      .patch(`/api/words/${missing}`)
      .set(auth())
      .send({ difficulty: "easy" });
    expect(res.status).toBe(404);
  });
});

describe("driving results", () => {
  it("computes isCorrect on the server", async () => {
    // שאלה אמיתית מהטבלה הציבורית; התשובה הנכונה נקראת ישירות מהמסד
    const { data: question, error } = await userClient
      .from("driving_questions")
      .select("id, correct_answer")
      .eq("is_active", true)
      .limit(1)
      .single();
    expect(error).toBeNull();

    const sessionId = crypto.randomUUID();
    const wrong = (question.correct_answer + 1) % 4;

    const right = await request(app)
      .post("/api/driving/results")
      .set(auth())
      .send({ sessionId, questionId: question.id, selectedAnswer: question.correct_answer });
    expect(right.status).toBe(201);
    expect(right.body.data).toEqual({
      isCorrect: true,
      correctAnswer: question.correct_answer,
    });

    // גם אם הלקוח מנסה לשלוח isCorrect, השרת מתעלם ממנו
    const notRight = await request(app)
      .post("/api/driving/results")
      .set(auth())
      .send({ sessionId, questionId: question.id, selectedAnswer: wrong, isCorrect: true });
    expect(notRight.status).toBe(201);
    expect(notRight.body.data.isCorrect).toBe(false);
  });

  it("validates the body and the question id", async () => {
    const bad = await request(app)
      .post("/api/driving/results")
      .set(auth())
      .send({ sessionId: "nope", questionId: 1, selectedAnswer: 0 });
    expect(bad.status).toBe(400);

    const missing = await request(app)
      .post("/api/driving/results")
      .set(auth())
      .send({ sessionId: crypto.randomUUID(), questionId: 999999999, selectedAnswer: 0 });
    expect(missing.status).toBe(404);
  });

  it("requires a token", async () => {
    const res = await request(app).post("/api/driving/results").send({});
    expect(res.status).toBe(401);
  });
});
