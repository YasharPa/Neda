import { describe, expect, it } from "vitest";
import { blankWord } from "../lib/blankWord.js";

describe("blankWord", () => {
  it("blanks a plain single word", () => {
    expect(blankWord("אני אוהב קפה חם", "קפה")).toBe("אני אוהב ___ חם");
  });

  it("matches a word with niqqud against a sentence without it, and the other way round", () => {
    expect(blankWord("אני אוהב קפה חם", "קָפֶה")).toBe("אני אוהב ___ חם");
    expect(blankWord("אֲנִי אוֹהֵב קָפֶה חָם", "קפה")).toBe("אֲנִי אוֹהֵב ___ חָם");
  });

  it("keeps a prefix letter visible before the blank", () => {
    expect(blankWord("אני רשום בכללית כבר שנה", "כללית")).toBe("אני רשום ב___ כבר שנה");
  });

  it("keeps two prefix letters visible", () => {
    expect(blankWord("אני יודע שהבית שלי גדול", "בית")).toBe("אני יודע שה___ שלי גדול");
  });

  it("does not match a word inside another word", () => {
    expect(blankWord("אמא שלי באה הביתה היום", "אם")).toBeNull();
  });

  it("does not match more than two prefix letters", () => {
    expect(blankWord("הוא אמר שכשהבית גדול טוב", "בית")).toBeNull();
  });

  it("blanks a two-word phrase", () => {
    expect(blankWord("אני אוהב לשתות קפה חם בבוקר", "קפה חם")).toBe("אני אוהב לשתות ___ בבוקר");
  });

  it("skips a three-word phrase", () => {
    expect(blankWord("אני אוהב לשתות קפה חם עם חלב בבוקר", "קפה חם עם")).toBeNull();
  });

  it("skips a match that leaves fewer than three visible words", () => {
    expect(blankWord("אני אוהב קפה", "קפה")).toBeNull();
    expect(blankWord("אני אוהב קפה חם", "קפה")).toBe("אני אוהב ___ חם");
  });

  it("skips a sentence that does not contain the word", () => {
    expect(blankWord("אני אוהב תה חם מאוד", "קפה")).toBeNull();
  });

  it("uses the first of two occurrences", () => {
    expect(blankWord("קפה טוב וגם קפה חם", "קפה")).toBe("___ טוב וגם קפה חם");
  });

  it("keeps punctuation around the blank", () => {
    expect(blankWord("אני אוהב, כמובן, קפה חם.", "קפה")).toBe("אני אוהב, כמובן, ___ חם.");
    expect(blankWord("אני אוהב לשתות קפה.", "קפה")).toBe("אני אוהב לשתות ___.");
  });

  it("returns null for an empty sentence or target", () => {
    expect(blankWord("", "קפה")).toBeNull();
    expect(blankWord("אני אוהב קפה חם", "")).toBeNull();
    expect(blankWord(null, "קפה")).toBeNull();
  });
});
