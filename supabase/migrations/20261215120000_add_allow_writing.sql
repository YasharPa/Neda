-- השלמת משפטים: שאלה שהבעלים סימן כמתאימה לכתיבה (תשובה נכונה אחת) יכולה להופיע גם כהשלמת מילה.
-- ברירת המחדל false: שאלות קיימות עם כמה תשובות נכונות ("בבקשה" / "אין בעד מה") לא הופכות לכתיבה בטעות.
-- בטוח להרצה חוזרת. מדיניות הקריאה הציבורית של הטבלה לא משתנה.

alter table public.sentencecompletion
  add column if not exists allow_writing boolean not null default false;
