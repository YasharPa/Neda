import { shuffleArray } from "./shuffle";

// שאלה אחת מתוך חמש היא השלמת מילה: אחרי כל ארבע שאלות רב-ברירה
const MULTIPLE_CHOICE_BEFORE_CLOZE = 4;

// הופך פריט מהשרת לשאלת השלמת מילה
const toClozeQuestion = (item) => ({
  kind: "cloze",
  id: `cloze-${item.source}-${item.sourceId}`,
  sentence: item.sentence,
  answer: item.answer,
  translation: item.translation,
  fullSentence: item.fullSentence,
});

// בונה סבב: שאלות רב-ברירה, ואחרי כל ארבע מהן שאלת השלמת מילה, בתוך מספר השאלות שנבחר.
// אם אין מספיק שאלות השלמת מילה, שאלת רב-ברירה ממלאת את המקום (ולהפך אם נגמרו רב-ברירה).
// questionCount יכול להיות "all": אז משתמשים בכל שאלות הרב-ברירה, ומוסיפים להן מקומות להשלמת מילה
export const buildRound = (multipleChoice, clozeItems, questionCount) => {
  const choicePool = shuffleArray(multipleChoice);
  // המילים שלי קודם (מעורבבות), אחריהן שאר המשפטים מעורבבים
  const isMine = (item) => item.source === "myWords";
  const clozePool = [
    ...shuffleArray(clozeItems.filter(isMine)),
    ...shuffleArray(clozeItems.filter((item) => !isMine(item))),
  ].map(toClozeQuestion);

  const total =
    questionCount === "all"
      ? choicePool.length +
        (clozePool.length > 0
          ? Math.floor(choicePool.length / MULTIPLE_CHOICE_BEFORE_CLOZE)
          : 0)
      : questionCount;

  const round = [];
  for (let slot = 0; slot < total; slot++) {
    const isClozeSlot = (slot + 1) % (MULTIPLE_CHOICE_BEFORE_CLOZE + 1) === 0;
    const [primary, secondary] = isClozeSlot
      ? [clozePool, choicePool]
      : [choicePool, clozePool];

    const next = primary.shift() ?? secondary.shift();
    if (!next) break;
    round.push(next);
  }
  return round;
};
