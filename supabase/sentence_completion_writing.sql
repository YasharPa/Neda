-- השלמת משפטים: משפטים שמתאימים גם לכתיבה (השלמת מילה)
-- יש להריץ אחרי sentence_completion.sql ואחרי migrations/20261215120000_add_allow_writing.sql.
-- הרצה חוזרת לא תכפיל משפטים.
--
-- כלל לשאלה שמסומנת allow_writing = true: במשפט רק מילה אחת נכונה.
-- בכתיבה אין ארבע אפשרויות, ולכן משפט כמו "אני שותה ___" (מים? קפה? תה?) לא מתאים.
-- להוספת משפט: עוד שורה ב-values (הגרשיים בטקסט מוכפלים: '').

insert into public.sentencecompletion
  (question, answer_a, answer_b, answer_c, answer_d, correct_answer,
   explanation_he, explanation_fa, translation_fa, difficulty, topic, allow_writing)
select v.*
from (values
  ('ירושלים היא הבירה של ___.', 'ישראל', 'מצרים', 'ירדן', 'לבנון', 'a', 'ירושלים היא בירת ישראל.', 'اورشلیم پایتخت اسرائیل است.', 'اورشلیم پایتخت اسرائیل است.', 'easy', 'everyday', true),
  ('אחרי יום שישי בא יום ___.', 'ראשון', 'שבת', 'חמישי', 'שני', 'b', 'סדר הימים: חמישי, שישי, שבת, ואז ראשון.', 'ترتیب روزها: پنجشنبه، جمعه، شنبه (שבת)، و بعد یکشنبه.', 'بعد از جمعه، شنبه می‌آید.', 'easy', 'everyday', true),
  ('ארבע ועוד ארבע הן ___.', 'שש', 'שבע', 'שמונה', 'תשע', 'c', '4 + 4 = 8, בעברית: שמונה.', '۴ + ۴ = ۸ و «هشت» در عبری «שמונה» است.', 'چهار به‌علاوهٔ چهار می‌شود هشت.', 'easy', 'everyday', true),
  ('בשבוע יש שבעה ___.', 'חודשים', 'שנים', 'ימים', 'שעות', 'c', 'בשבוע יש שבעה ימים.', 'در هفته هفت روز («ימים») هست.', 'در هفته هفت روز هست.', 'easy', 'everyday', true),
  ('בבוקר אני אומר "___ טוב" לשכנים.', 'ערב', 'בוקר', 'לילה', 'צהריים', 'b', 'ברכת הבוקר היא "בוקר טוב".', 'سلام صبح در عبری «בוקר טוב» است.', 'صبح به همسایه‌ها «صبح بخیر» می‌گویم.', 'easy', 'everyday', true),
  ('השמש זורחת ביום, והירח זורח ב___.', 'בוקר', 'לילה', 'קיץ', 'חורף', 'b', 'הירח נראה בלילה: "בלילה".', 'ماه در شب دیده می‌شود: «בלילה» (در شب).', 'خورشید روز می‌تابد و ماه شب.', 'medium', 'prepositions', true)
) as v(question, answer_a, answer_b, answer_c, answer_d, correct_answer,
       explanation_he, explanation_fa, translation_fa, difficulty, topic, allow_writing)
where not exists (
  select 1 from public.sentencecompletion s where s.question = v.question
);
