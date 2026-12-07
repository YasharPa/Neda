import { useCallback, useEffect, useState } from "react";
import { packsAPI } from "../lib/supabaseClient";
import LoadError from "./LoadError";
import SmallSpinner from "./SmallSpinner";
import { fillText } from "../lib/fillText";
import { useAuth } from "../hooks/useAuth";

// addition - השורה מ-/packs/mine אם המשתמש כבר הוסיף את החבילה, אחרת undefined
const PackCard = ({ pack, addition, language, translate, onSelect }) => {
  const t = translate?.packs;
  const title = language === "he" ? pack.title_he : pack.title_fa;
  const description =
    language === "he" ? pack.description_he : pack.description_fa;
  const newItemCount = addition?.newItemCount ?? 0;

  return (
    <button
      type="button"
      onClick={() => onSelect(pack)}
      className="glass-card glass-card-interactive group relative overflow-hidden p-5 text-right flex items-start gap-4 w-full hover:-translate-y-0.5 transition-all duration-200"
    >
      <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-emerald-400 to-green-500"></div>
      <div className="w-12 h-12 shrink-0 rounded-2xl bg-emerald-50 dark:bg-emerald-900/30 flex items-center justify-center text-2xl">
        {pack.icon}
      </div>
      <div className="flex-1 min-w-0 flex flex-col gap-1">
        <h3 className="m-0 text-lg font-bold text-slate-800 dark:text-slate-100">
          {title}
        </h3>
        <p className="m-0 text-sm text-slate-600 dark:text-dark-muted">
          {description}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <span className="px-3 py-0.5 rounded-full text-xs font-semibold bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300">
            {fillText(t?.itemCount || "{count} פריטים", { count: pack.itemCount })}
          </span>
          {addition && (
            <span className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
              <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>
              {t?.added || "נוספה למילים שלי"}
            </span>
          )}
          {newItemCount > 0 && (
            <span className="px-3 py-0.5 rounded-full text-xs font-bold bg-brand-600 text-white dark:bg-brand-500 dark:text-white shadow-sm">
              {fillText(t?.newItems || "{count} פריטים חדשים", { count: newItemCount })}
            </span>
          )}
        </div>
      </div>
      <span className="self-center text-xl text-brand-600 dark:text-brand-400 transition-transform duration-200 group-hover:-translate-x-1">
        ←
      </span>
    </button>
  );
};

// רשימת החבילות הפעילות. עובדת גם לאורחים (נתיב ציבורי).
// למשתמש מחובר טוענים גם אילו חבילות הוסיף ואת הפריטים החדשים.
// אחרי הוספה בחלון החבילות, "חזרה לחבילות" מרכיב את הרשימה מחדש, ולכן היא נטענת שוב
const PackList = ({ translate, language, onSelect }) => {
  const t = translate?.packs;
  const { user } = useAuth();
  const [packs, setPacks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  // slug -> השורה מ-/packs/mine. ריק לאורחים או אם הטעינה נכשלה (אז מציגים רשימה רגילה)
  const [additions, setAdditions] = useState(new Map());

  useEffect(() => {
    if (!user) {
      setAdditions(new Map());
      return;
    }
    let cancelled = false;
    packsAPI.getMine().then(({ data }) => {
      if (cancelled || !data) return;
      setAdditions(new Map(data.map((addition) => [addition.slug, addition])));
    });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const loadPacks = useCallback(async () => {
    setLoading(true);
    setError(false);
    const { data, error } = await packsAPI.getAll();
    if (error) {
      setError(true);
    } else {
      setPacks(data);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadPacks();
  }, [loadPacks]);

  if (loading) return <SmallSpinner />;

  if (error) {
    return (
      <LoadError
        message={t?.loadError || "לא הצלחנו לטעון את החבילות"}
        onRetry={loadPacks}
        translate={translate}
      />
    );
  }

  if (packs.length === 0) {
    return (
      <p className="m-0 p-6 text-center text-slate-500 dark:text-dark-muted">
        {t?.noPacks || "אין חבילות כרגע"}
      </p>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {packs.map((pack) => (
        <PackCard
          key={pack.id}
          pack={pack}
          addition={additions.get(pack.slug)}
          language={language}
          translate={translate}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
};

export default PackList;
