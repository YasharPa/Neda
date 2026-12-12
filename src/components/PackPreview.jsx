import { useCallback, useEffect, useMemo, useState } from "react";
import { packsAPI } from "../lib/supabaseClient";
import { normalizeHebrew } from "../lib/hebrewText";
import { primaryBtnClasses } from "../lib/buttonClasses";
import { fillText } from "../lib/fillText";
import { useAuth } from "../hooks/useAuth";
import LoadError from "./LoadError";
import SmallSpinner from "./SmallSpinner";

// תצוגה מקדימה של חבילה: הפריטים שלה לפי הסדר. עובדת גם לאורחים.
// myWords - המילים שהדף כבר טען, רק כדי לסמן "כבר יש לך" (השרת מחליט מה באמת נכנס)
const PackPreview = ({
  pack,
  translate,
  language,
  myWords = [],
  onLogin,
  onAdded,
}) => {
  const t = translate?.packs;
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [adding, setAdding] = useState(false);
  // null = עוד לא הוסיפו; { added, skipped } = תוצאת ההוספה האחרונה
  const [result, setResult] = useState(null);
  const [addFailed, setAddFailed] = useState(false);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError(false);
    const { data, error } = await packsAPI.getBySlug(pack.slug);
    if (error) {
      setError(true);
    } else {
      setItems(data.items);
    }
    setLoading(false);
  }, [pack.slug]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  // סט של המילים שלי אחרי נרמול (ניקוד ופיסוק לא משנים)
  const myHebrew = useMemo(
    () => new Set(myWords.map((word) => normalizeHebrew(word.hebrew))),
    [myWords],
  );
  const hasItem = (item) => myHebrew.has(normalizeHebrew(item.hebrew));
  // כמו keepMissingItems בשרת: פריטים שחסרים אצלי, ושני פריטים זהים אחרי נרמול נספרים פעם אחת
  const missingCount = new Set(
    items
      .map((item) => normalizeHebrew(item.hebrew))
      .filter((hebrew) => !myHebrew.has(hebrew)),
  ).size;

  const handleAdd = async () => {
    // אורח - פותחים את חלון ההתחברות, לא שומרים כלום
    if (!user) {
      onLogin?.();
      return;
    }
    setAdding(true);
    setResult(null);
    setAddFailed(false);
    const { data, error } = await packsAPI.add(pack.slug);
    setAdding(false);
    if (error) {
      setAddFailed(true);
      return;
    }
    setResult(data);
    onAdded?.();
  };

  const description =
    language === "he" ? pack.description_he : pack.description_fa;

  const addLabel = adding
    ? t?.adding || "מוסיף..."
    : user
      ? t?.addButton || "הוסף למילים שלי"
      : t?.loginToAdd || "התחברו כדי להוסיף";

  return (
    <div className="flex flex-col gap-4">
      <p className="m-0 text-slate-600 dark:text-dark-muted">{description}</p>

      {loading ? (
        <SmallSpinner />
      ) : error ? (
        <LoadError
          message={t?.previewLoadError || "לא הצלחנו לטעון את החבילה"}
          onRetry={loadItems}
          translate={translate}
        />
      ) : (
        <>
          {/* הוספה */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <button
              type="button"
              onClick={handleAdd}
              disabled={adding}
              className={`py-3 px-6 w-full sm:w-auto ${primaryBtnClasses}`}
            >
              {addLabel}
            </button>
            {user && (
              <span className="text-sm text-slate-500 dark:text-dark-muted">
                {missingCount === 0
                  ? t?.allOwned || "כל הפריטים כבר במילים שלך"
                  : fillText(t?.missingCount || "{count} פריטים יתווספו", {
                      count: missingCount,
                    })}
              </span>
            )}
          </div>

          {addFailed && (
            <p
              role="alert"
              className="m-0 text-red-600 dark:text-red-400"
            >
              {t?.addError || "לא הצלחנו להוסיף את החבילה. נסו שוב."}
            </p>
          )}
          {result && (
            <p
              role="status"
              className="m-0 rounded-xl px-4 py-3 bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300 font-medium"
            >
              {fillText(
                t?.addResult || "נוספו {added} מילים, {skipped} כבר היו אצלך",
                result,
              )}
            </p>
          )}

          <ul className="m-0 p-0 list-none flex flex-col gap-3">
            {items.map((item) => {
              const owned = user && hasItem(item);
              return (
                <li
                  key={item.id}
                  className={`rounded-2xl p-4 border flex flex-col gap-1 ${
                    owned
                      ? "bg-emerald-50/60 border-emerald-200 dark:bg-emerald-900/10 dark:border-emerald-900/50"
                      : "bg-slate-50 border-slate-200 dark:bg-dark-surface dark:border-dark-border"
                  }`}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <span className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                      {item.hebrew}
                      {owned && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
                          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>
                          {t?.alreadyHave || "כבר יש לך"}
                        </span>
                      )}
                    </span>
                    <span className="text-brand-700 dark:text-brand-300 font-medium">
                      {item.persian}
                    </span>
                  </div>
                  <p className="m-0 text-sm text-slate-500 dark:text-dark-muted">
                    {item.example_sentence}
                  </p>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
};

export default PackPreview;
