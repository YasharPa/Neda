import { useCallback, useEffect, useState } from "react";
import { packsAPI } from "../lib/supabaseClient";
import LoadError from "./LoadError";
import SmallSpinner from "./SmallSpinner";

// תצוגה מקדימה של חבילה: הפריטים שלה לפי הסדר. עובדת גם לאורחים
const PackPreview = ({ pack, translate, language }) => {
  const t = translate?.packs;
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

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

  const description =
    language === "he" ? pack.description_he : pack.description_fa;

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
        <ul className="m-0 p-0 list-none flex flex-col gap-3">
          {items.map((item) => (
            <li
              key={item.id}
              className="rounded-2xl p-4 bg-slate-50 dark:bg-dark-surface border border-slate-200 dark:border-dark-border flex flex-col gap-1"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <span className="text-lg font-bold text-slate-800 dark:text-slate-100">
                  {item.hebrew}
                </span>
                <span className="text-brand-700 dark:text-brand-300 font-medium">
                  {item.persian}
                </span>
              </div>
              <p className="m-0 text-sm text-slate-500 dark:text-dark-muted">
                {item.example_sentence}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default PackPreview;
