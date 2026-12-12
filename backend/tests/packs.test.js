import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { signInTestUser, resetTestUser } from "./helpers/testUser.js";
import { normalizeHebrew } from "../lib/hebrewText.js";
import app from "../app.js";

const SLUG = "supermarket";

let token;
let userClient;
const auth = () => ({ Authorization: `Bearer ${token}` });

// all of the test user's words, read straight from the DB (RLS limits them to the user)
const getMyWords = async () => {
  const { data, error } = await userClient
    .from("user_words")
    .select("id, hebrew, category, difficulty");
  if (error) throw error;
  return data;
};

const getPack = async () => (await request(app).get(`/api/packs/${SLUG}`)).body.data;

// adding a Pack, checking the 201 every time
const addPack = async () => {
  const res = await request(app).post(`/api/packs/${SLUG}/add`).set(auth());
  expect(res.status).toBe(201);
  return res.body.data;
};

const getMineEntry = async () => {
  const res = await request(app).get("/api/packs/mine").set(auth());
  expect(res.status).toBe(200);
  return res.body.data.find((entry) => entry.slug === SLUG);
};

beforeAll(async () => {
  ({ token, userClient } = await signInTestUser());
  await resetTestUser(userClient);
});

afterAll(async () => {
  await resetTestUser(userClient);
});

describe("public Pack reads", () => {
  it("lists active Packs without a token, each with a numeric itemCount", async () => {
    const res = await request(app).get("/api/packs");
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    for (const pack of res.body.data) {
      expect(Number.isInteger(pack.itemCount)).toBe(true);
    }
    expect(res.body.data.some((pack) => pack.slug === SLUG)).toBe(true);
  });

  it("returns one Pack with its items ordered by position", async () => {
    const list = (await request(app).get("/api/packs")).body.data;
    const listed = list.find((pack) => pack.slug === SLUG);

    const res = await request(app).get(`/api/packs/${SLUG}`);
    expect(res.status).toBe(200);
    const positions = res.body.data.items.map((item) => item.position);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    expect(res.body.data.items).toHaveLength(listed.itemCount);
  });

  it("returns 404 with an error message for an unknown Pack", async () => {
    const res = await request(app).get("/api/packs/no-such-pack");
    expect(res.status).toBe(404);
    expect(res.body.error).toBeTruthy();
  });
});

// the tests below build on each other: one add, then add again, then mine, then delete
describe("adding a Pack", () => {
  // the test user's Pack additions are not reset between runs, so mine must show
  // an added_at from this run, not from an older one (5s slack for clock skew)
  let startedAt;

  it("requires a token", async () => {
    expect((await request(app).post(`/api/packs/${SLUG}/add`)).status).toBe(401);
    expect((await request(app).get("/api/packs/mine")).status).toBe(401);
  });

  it("copies only missing items, treating niqqud as the same word", async () => {
    const pack = await getPack();

    // the user already has the first item, written with niqqud (qamats after the first letter)
    const target = pack.items[0].hebrew;
    const withNiqqud = target[0] + "ָ" + target.slice(1);
    const created = await request(app).post("/api/words").set(auth()).send({
      hebrew: withNiqqud,
      persian: "test",
      example_sentence: "test",
      category: "test-niqqud",
    });
    expect(created.status).toBe(201);

    // expected skipped, the way the server decides it: near-duplicates inside the Pack count once
    const seen = new Set([normalizeHebrew(withNiqqud)]);
    let expectedSkipped = 0;
    for (const item of pack.items) {
      const key = normalizeHebrew(item.hebrew);
      if (seen.has(key)) expectedSkipped++;
      seen.add(key);
    }

    startedAt = Date.now() - 5000;
    const result = await addPack();
    expect(Object.keys(result).sort()).toEqual(["added", "skipped"]);
    expect(result.skipped).toBe(expectedSkipped);
    expect(result.added + result.skipped).toBe(pack.items.length);

    const words = await getMyWords();
    const added = words.filter((word) => word.id !== created.body.data.id);
    expect(added).toHaveLength(result.added);
    expect(added.some((word) => normalizeHebrew(word.hebrew) === normalizeHebrew(target))).toBe(false);
    for (const word of added) {
      expect(word.category).toBe(pack.title_he);
      expect(word.difficulty).toBeNull();
    }
    const keys = words.map((word) => normalizeHebrew(word.hebrew));
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("adds nothing the second time", async () => {
    expect((await addPack()).added).toBe(0);
  });

  it("lists the added Pack in mine with no New items", async () => {
    const entry = await getMineEntry();
    expect(entry).toBeDefined();
    expect(entry.pack_id).toBeTruthy();
    expect(Date.parse(entry.added_at)).toBeGreaterThan(startedAt);
    expect(entry.newItemCount).toBe(0);
  });

  it("does not count a deleted word as a New item, and adding again brings it back", async () => {
    const pack = await getPack();
    const victim = (await getMyWords()).find((word) => word.category === pack.title_he);
    expect(victim).toBeDefined();

    const deleted = await request(app).delete(`/api/words/${victim.id}`).set(auth());
    expect(deleted.status).toBe(204);
    expect((await getMineEntry()).newItemCount).toBe(0);

    expect((await addPack()).added).toBe(1);
  });

  it("returns 404 when adding an unknown Pack", async () => {
    const res = await request(app).post("/api/packs/no-such-pack/add").set(auth());
    expect(res.status).toBe(404);
  });
});
