import { describe, expect, it } from "vitest";
import { normalizeHebrew } from "../lib/hebrewText.js";

describe("normalizeHebrew", () => {
  it("removes niqqud", () => {
    expect(normalizeHebrew("שָׁלוֹם")).toBe("שלום");
  });

  it("treats punctuation as a separator and collapses spaces", () => {
    expect(normalizeHebrew("  מה   שלומך?! ")).toBe("מה שלומך");
    expect(normalizeHebrew("בוקר-טוב")).toBe("בוקר טוב");
  });

  it("makes a word with and without niqqud/punctuation equal", () => {
    expect(normalizeHebrew("תּוֹדָה!")).toBe(normalizeHebrew("תודה"));
  });

  it("returns an empty string for no input", () => {
    expect(normalizeHebrew()).toBe("");
  });
});
