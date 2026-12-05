import { useCallback, useEffect, useState } from "react";
import { packsAPI } from "../lib/supabaseClient";

// ספינר קטן לטעינה בתוך כרטיס או חלון
export const SmallSpinner = () => (
  <div className="flex justify-center p-8">
    <div className="w-10 h-10 border-4 border-slate-200 dark:border-slate-800 border-t-brand-500 rounded-full animate-spin"></div>
  </div>
);

// שגיאת טעינה: טקסט אדום וכפתור "נסה שוב"
export const LoadError = ({ message, onRetry, translate }) => (
  <div className="flex flex-col items-center gap-3 p-6">
    <p className="m-0 text-center text-red-600 dark:text-red-400">{message}</p>
    <button
      onClick={onRetry}
      className="bg-brand-600 text-white rounded-xl py-2 px-6 font-bold hover:bg-brand-500 transition-colors"
    >
      {translate?.errors?.tryAgain || "נסה שוב"}
    </button>
  </div>
);

// מחליף {count} בטקסט במספר
const withCount = (text, count) => text.replace("{count}", count);

const PackCard = ({ pack, language, translate, onSelect }) => {
  const t = translate?.packs;
  const title = language === "he" ? pack.title_he : pack.title_fa;
  const description =
    language === "he" ? pack.description_he : pack.description_fa;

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
        <span className="self-start mt-1 px-3 py-0.5 rounded-full text-xs font-semibold bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300">
          {withCount(t?.itemCount || "{count} פריטים", pack.itemCount)}
        </span>
      </div>
      <span className="self-center text-xl text-brand-600 dark:text-brand-400 transition-transform duration-200 group-hover:-translate-x-1">
        ←
      </span>
    </button>
  );
};

// רשימת החבילות הפעילות. עובדת גם לאורחים (נתיב ציבורי)
const PackList = ({ translate, language, onSelect }) => {
  const t = translate?.packs;
  const [packs, setPacks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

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
          language={language}
          translate={translate}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
};

export default PackList;
