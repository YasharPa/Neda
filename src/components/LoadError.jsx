import { primaryBtnClasses } from "../lib/buttonClasses";

// שגיאת טעינה: טקסט אדום וכפתור "נסה שוב"
export default function LoadError({ message, onRetry, translate }) {
  return (
    <div className="flex flex-col items-center gap-3 p-6">
      <p className="m-0 text-center text-red-600 dark:text-red-400">{message}</p>
      <button onClick={onRetry} className={`py-2 px-6 ${primaryBtnClasses}`}>
        {translate?.errors?.tryAgain || "נסה שוב"}
      </button>
    </div>
  );
}
