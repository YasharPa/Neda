import request from "supertest";
import { describe, expect, it } from "vitest";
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
