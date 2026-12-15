import { useState } from "react";
import { normalizeHebrew } from "../lib/hebrewText";
import { BLANK, withoutBlank } from "../lib/clozeText";
import { fillText } from "../lib/fillText";
import Speaker from "./Speaker";

// משפט עם החסר, או עם התשובה הנכונה בתוכו אחרי שענו
export const Sentence = ({ text, fill }) => {
  const [before, after] = text.split(BLANK);
  return (
    <>
      {before}
      {fill ? (
        <span className="text-emerald-600 dark:text-emerald-400 underline decoration-2 underline-offset-8">
          {fill}
        </span>
      ) : (
        <span className="inline-block min-w-[4rem] border-b-4 border-brand-400 mx-1 align-baseline">&nbsp;</span>
      )}
      {after}
    </>
  );
};

// שאלת השלמת מילה: כותבים את המילה החסרה. התוצאה (result) נשמרת בהורה, כדי שגם
// קיצור Enter הגלובלי יידע שענו. ההורה מציג את הקומפוננטה עם key לכל שאלה, ולכן הרמז מתאפס.
export default function WordClozeQuestion({ question, t, result, onSubmit, onNext, nextLabel }) {
  const [typed, setTyped] = useState("");
  // 0 = בלי רמז, 1 = מספר האותיות, 2 = גם האות הראשונה
  const [hintLevel, setHintLevel] = useState(0);

  const answered = result !== null;
  const answerLetters = normalizeHebrew(question.answer).replace(/ /g, "");
  const canSubmit = typed.trim() !== "";

  const submit = () => {
    if (!answered && canSubmit) onSubmit(typed);
  };

  const handleKeyDown = (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    if (answered) onNext();
    else submit();
  };

  let inputClass =
    "w-full px-4 py-3 rounded-xl text-xl text-center font-bold border-2 outline-none transition-all ";
  if (!answered) {
    inputClass +=
      "bg-slate-50 dark:bg-dark-surface border-slate-200 dark:border-slate-700 hover:border-brand-400 focus:border-brand-500 text-slate-800 dark:text-slate-100";
  } else if (result.isCorrect) {
    inputClass +=
      "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-500 text-emerald-700 dark:text-emerald-400";
  } else {
    inputClass += "bg-red-50 dark:bg-red-900/20 border-red-500 text-red-700 dark:text-red-400";
  }

  return (
    <>
      <div className="flex flex-col items-center gap-3">
        <span className="text-xs font-semibold bg-brand-100 dark:bg-brand-900/30 text-brand-700 dark:text-brand-300 px-3 py-1 rounded-full">
          {t.writingBadge}
        </span>
        <div className="w-full bg-brand-50/50 dark:bg-brand-900/20 p-6 rounded-2xl border border-brand-100 dark:border-brand-800/50 flex items-center gap-4">
          <Speaker text={withoutBlank(question.sentence)} lang="he-IL" label={t.listenSentence} />
          <p className="flex-1 text-2xl md:text-3xl text-center font-bold text-slate-800 dark:text-slate-100 leading-relaxed m-0">
            <Sentence text={question.sentence} fill={answered ? question.answer : null} />
          </p>
        </div>
        <p className="m-0 text-slate-600 dark:text-dark-muted font-medium">
          {t.translationLabel}: {question.translation}
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <input
          type="text"
          dir="rtl"
          lang="he"
          autoFocus
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          value={typed}
          readOnly={answered}
          onChange={(e) => setTyped(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={t.writingPlaceholder}
          className={inputClass}
        />

        {!answered && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {hintLevel < 2 && (
                <button
                  type="button"
                  onClick={() => setHintLevel((level) => level + 1)}
                  className="text-sm font-medium px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  {hintLevel === 0 ? t.hintButton : t.hintMore}
                </button>
              )}
              {hintLevel >= 1 && (
                <span className="text-sm font-medium text-slate-600 dark:text-dark-muted">
                  {fillText(t.hintLetters, { count: answerLetters.length })}
                  {hintLevel >= 2 && ` · ${fillText(t.hintFirstLetter, { letter: answerLetters[0] })}`}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={submit}
              disabled={!canSubmit}
              className="bg-brand-600 hover:bg-brand-500 text-white rounded-xl py-3 px-8 font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {t.checkAnswer}
            </button>
          </div>
        )}
      </div>

      {answered && (
        <>
          <div
            className={`p-6 rounded-2xl flex flex-col gap-3 ${
              result.isCorrect
                ? "bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800/50"
                : "bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/50"
            } animate-slide-up`}
          >
            <div className="flex items-center justify-between gap-3">
              <p
                className={`text-xl font-bold m-0 ${
                  result.isCorrect ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"
                }`}
              >
                {result.isCorrect
                  ? t.correctWord + "!"
                  : t.wrongWord + ". " + t.theWordIs + ": " + question.answer}
              </p>
              <Speaker text={question.fullSentence} lang="he-IL" />
            </div>
            <p className="m-0 text-lg text-slate-700 dark:text-slate-300">{question.fullSentence}</p>
          </div>

          <button
            className="mt-2 w-full bg-brand-600 hover:bg-brand-500 text-white py-4 rounded-xl font-bold text-xl shadow-lg shadow-brand-500/20 hover:shadow-brand-500/40 transition-all hover:-translate-y-1 animate-slide-up"
            onClick={onNext}
          >
            {nextLabel}
          </button>
        </>
      )}
    </>
  );
}
