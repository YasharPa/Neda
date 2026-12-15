import { compareWords } from "./hebrewText";

export const BLANK = "___";

// טקסט להקראה בלי המילה החסרה – במקום החסר יש הפסקה קצרה
export const withoutBlank = (text) => text.replace(BLANK, " ... ").replace(/\s+/g, " ").trim();

// בדיקה סלחנית של תשובה כתובה – אותה בדיקה כמו בהכתבה
export const checkClozeAnswer = (question, typed) =>
  compareWords(question.answer, typed).isCorrect;
