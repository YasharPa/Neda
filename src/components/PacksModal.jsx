import { useEffect, useRef, useState } from "react";
import PackList from "./PackList";
import PackPreview from "./PackPreview";

// חלון החבילות: רשימה ← תצוגה מקדימה של חבילה.
// initialPack - פותח ישר על התצוגה המקדימה (למשל מהרשימה שבדף הריק)
// user / myWords / onLogin / onAdded עוברים לתצוגה המקדימה בשביל כפתור ההוספה
const PacksModal = ({
  translate,
  language,
  onClose,
  initialPack = null,
  user,
  myWords,
  onLogin,
  onAdded,
}) => {
  const t = translate?.packs;
  const [selectedPack, setSelectedPack] = useState(initialPack);
  const mouseDownOnBackdropRef = useRef(false);

  // נעילת גלילה וסגירה עם Escape
  useEffect(() => {
    document.body.style.overflow = "hidden";
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "unset";
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  // סגירה רק אם הלחיצה התחילה והסתיימה על הרקע (לא בגרירת סימון טקסט)
  const handleBackdropMouseDown = (e) => {
    mouseDownOnBackdropRef.current = e.target === e.currentTarget;
  };

  const handleBackdropClick = (e) => {
    if (mouseDownOnBackdropRef.current && e.target === e.currentTarget) {
      onClose();
    }
    mouseDownOnBackdropRef.current = false;
  };

  const title = selectedPack
    ? language === "he"
      ? selectedPack.title_he
      : selectedPack.title_fa
    : t?.title || "חבילות מוכנות";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-overlayFadeIn p-4"
      onMouseDown={handleBackdropMouseDown}
      onClick={handleBackdropClick}
    >
      <div
        dir="rtl"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="glass-card !rounded-3xl !bg-white dark:!bg-dark-bg shadow-2xl relative w-full max-w-2xl max-h-[85vh] flex flex-col animate-formSlideIn overflow-hidden"
      >
        <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-emerald-400 to-green-500"></div>

        <button
          type="button"
          onClick={onClose}
          aria-label={t?.close || "סגור"}
          className="absolute top-3 left-3 w-8 h-8 rounded-full flex items-center justify-center bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 transition-colors"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        </button>

        {/* כותרת */}
        <div className="px-6 pt-6 pb-4 pl-14 flex flex-col gap-2">
          {selectedPack && (
            <button
              type="button"
              onClick={() => setSelectedPack(null)}
              className="self-start text-sm font-semibold text-brand-600 dark:text-brand-400 hover:underline"
            >
              → {t?.back || "חזרה לחבילות"}
            </button>
          )}
          <h2 className="m-0 text-2xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            {selectedPack && <span>{selectedPack.icon}</span>}
            {title}
          </h2>
          {!selectedPack && (
            <p className="m-0 text-slate-600 dark:text-dark-muted">
              {t?.subtitle}
            </p>
          )}
        </div>

        {/* תוכן נגלל */}
        <div className="px-6 pb-6 overflow-y-auto">
          {selectedPack ? (
            <PackPreview
              key={selectedPack.slug}
              pack={selectedPack}
              translate={translate}
              language={language}
              user={user}
              myWords={myWords}
              onLogin={onLogin}
              onAdded={onAdded}
            />
          ) : (
            <PackList
              translate={translate}
              language={language}
              onSelect={setSelectedPack}
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default PacksModal;
