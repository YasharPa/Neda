import { shuffleArray } from "./shuffle";
import { BLANK } from "./clozeText";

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

// הופך שאלת רב-ברירה שמסומנת "מתאימה לכתיבה" לשאלת השלמת מילה:
// החסר נשאר, התשובה הנכונה היא המילה, והרמז הוא תרגום המשפט כולו לפרסית
const choiceToClozeQuestion = (question) => {
  const answer = question.options.find((opt) => opt.key === question.correctAnswer).answer;
  return {
    kind: "cloze",
    id: `cloze-choice-${question.id}`,
    choiceId: question.id,
    sentence: question.question,
    answer,
    translation: question.translationFA,
    fullSentence: question.question.replace(BLANK, answer),
  };
};

// בונה סבב: שאלות רב-ברירה, ואחרי כל ארבע מהן שאלת השלמת מילה, בתוך מספר השאלות שנבחר.
// היחס ארבע לאחת נשמר תמיד: כשאחד הסוגים נגמר, הסבב נגמר (ויכול לצאת קצר מהמספר שנבחר).
// אין שאלות השלמת מילה בכלל (כתיבה כבויה, או שהשרת לא ענה): סבב של רב-ברירה בלבד.
// questionCount יכול להיות "all": ממשיכים כל עוד יש שאלה מהסוג שהמקום הבא צריך.
// סדר מקורות הכתיבה: המילים שלי (מעורבבות), ואז תערובת אקראית של משפטי חבילות
// ושאלות רב-ברירה שמתאימות לכתיבה. שאלה כזו מופיעה בסבב פעם אחת, כרב-ברירה או ככתיבה
export const buildRound = (multipleChoice, clozeItems, questionCount, includeWriting = true) => {
  const choicePool = shuffleArray(multipleChoice);
  const isMine = (item) => item.source === "myWords";
  const clozePool = includeWriting
    ? [
        ...shuffleArray(clozeItems.filter(isMine)).map(toClozeQuestion),
        ...shuffleArray([
          ...clozeItems.filter((item) => !isMine(item)).map(toClozeQuestion),
          ...multipleChoice.filter((q) => q.allowWriting).map(choiceToClozeQuestion),
        ]),
      ]
    : [];

  // מוציא את השאלה מהמאגר השני כשהיא נלקחה באחד המאגרים
  const takeFrom = (pool, other) => {
    const next = pool.shift();
    if (!next) return undefined;
    const twin = next.choiceId ?? next.id;
    const index = other.findIndex((q) => (q.choiceId ?? q.id) === twin);
    if (index !== -1) other.splice(index, 1);
    return next;
  };

  const total = questionCount === "all" ? Infinity : questionCount;
  const withCloze = clozePool.length > 0;

  const round = [];
  for (let slot = 0; slot < total; slot++) {
    const isClozeSlot = withCloze && (slot + 1) % (MULTIPLE_CHOICE_BEFORE_CLOZE + 1) === 0;
    const next = isClozeSlot
      ? takeFrom(clozePool, choicePool)
      : takeFrom(choicePool, clozePool);
    if (!next) break;
    round.push(next);
  }
  return round;
};
