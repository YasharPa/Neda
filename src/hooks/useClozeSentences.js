import { useEffect, useRef, useState } from "react";
import { clozeAPI } from "../lib/supabaseClient";

// כמה זמן מחכים לשרת אחרי לחיצה על "התחל", לפני שמתחילים סבב בלי שאלות כתיבה.
// הטעינה מתחילה כבר כשמסך ההגדרות נפתח, אז בפועל מחכים יותר מזה.
// מגבלה: התעוררות של Render אחרי זמן בלי שימוש לוקחת לפעמים יותר מזה,
// ואז הסבב הראשון יוצא בלי שאלות כתיבה.
const MAX_WAIT_MS = 10000;

// טוען את משפטי השלמת-המילה ברקע כבר במסך ההגדרות, כדי שהסבב לא יחכה להם.
// loadItems() מחזיר את הפריטים, או [] אם השרת איטי או נכשל - כתיבה לעולם לא חוסמת תרגול.
// items: הפריטים אחרי שהתשובה הגיעה ([] אם נכשלה), null לפני כן
// skippedMyWords: כמה מהמילים של המשתמש לא נכנסו (0 לאורח, ולפני שהתשובה הגיעה)
export function useClozeSentences(user) {
  const promiseRef = useRef(null);
  const [items, setItems] = useState(null);
  const [skippedMyWords, setSkippedMyWords] = useState(0);

  useEffect(() => {
    let ignore = false;
    setItems(null);
    setSkippedMyWords(0);
    promiseRef.current = clozeAPI.getSentences().then(({ data, skippedMyWords: skipped }) => {
      if (!ignore) {
        setItems(data ?? []);
        setSkippedMyWords(skipped ?? 0);
      }
      return data ?? [];
    });
    return () => {
      ignore = true;
    };
  }, [user]);

  const loadItems = () => {
    const timeout = new Promise((resolve) => setTimeout(() => resolve([]), MAX_WAIT_MS));
    return Promise.race([promiseRef.current ?? Promise.resolve([]), timeout]);
  };

  return { items, loadItems, skippedMyWords };
}
