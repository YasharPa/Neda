import { normalizeHebrew } from "./hebrewText.js";

export const BLANK = "___";

// אותיות שיכולות להיצמד לתחילת מילה (ו ב כ ל מ ה ש) - עד שתיים, והן נשארות גלויות
const PREFIX_LETTERS = "ובכלמהש";
const MAX_PREFIX_LENGTH = 2;
const MAX_TARGET_WORDS = 2;
const MIN_VISIBLE_WORDS = 3;

// האם prefix הוא רצף של עד שתי אותיות-קידומת (גם ריק)
const isPrefix = (prefix) =>
  prefix.length <= MAX_PREFIX_LENGTH &&
  [...prefix].every((letter) => PREFIX_LETTERS.includes(letter));

// מחליפה את המילה (או הצירוף) ב-target במשפט sentence ב-"___".
// מחזירה את המשפט עם החסר, או null אם אי אפשר לבנות ממנו שאלה:
// - ההתאמה היא על מילה שלמה, בלי להסתכל על ניקוד
// - קידומת של עד שתי אותיות נשארת גלויה לפני החסר
// - צירוף של יותר משתי מילים, או התאמה שמשאירה פחות משלוש מילים גלויות - מדלגים
// - משתמשים בהתאמה הראשונה; הטיות של המילה לא מתאימות
export const blankWord = (sentence, target) => {
  if (!sentence || !target) return null;

  const targetWords = normalizeHebrew(target).split(" ").filter(Boolean);
  if (targetWords.length === 0 || targetWords.length > MAX_TARGET_WORDS) return null;

  const tokens = sentence.split(/\s+/).filter(Boolean);
  // הצורה המנורמלת של כל אסימון; אסימון של פיסוק בלבד נהפך למחרוזת ריקה
  const normalized = tokens.map(normalizeHebrew);

  for (let start = 0; start + targetWords.length <= tokens.length; start++) {
    const first = normalized[start];
    if (!first.endsWith(targetWords[0])) continue;

    const prefix = first.slice(0, first.length - targetWords[0].length);
    if (!isPrefix(prefix)) continue;

    const restMatches = targetWords
      .slice(1)
      .every((word, offset) => normalized[start + 1 + offset] === word);
    if (!restMatches) continue;

    const end = start + targetWords.length - 1;
    const visibleWords =
      normalized.filter((word) => word !== "").length - targetWords.length;
    // ההתאמה הראשונה נקבעת; אם היא לא מתאימה לשאלה, לא מחפשים הלאה
    if (visibleWords < MIN_VISIBLE_WORDS) return null;

    // פיסוק שנצמד למילה (מרכאות לפניה, נקודה אחריה) נשאר במקומו
    const leading = tokens[start].match(/^[^\p{L}\p{N}]*/u)[0];
    const trailing = tokens[end].match(/[^\p{L}\p{N}\p{M}]*$/u)[0];

    const blanked = [
      ...tokens.slice(0, start),
      `${leading}${prefix}${BLANK}${trailing}`,
      ...tokens.slice(end + 1),
    ];
    return blanked.join(" ");
  }

  return null;
};
