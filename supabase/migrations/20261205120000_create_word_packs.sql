-- חבילות מוכנות (Packs) ופריטי החבילה (Pack items), תוכן ציבורי לקריאה בלבד.
-- המונחים מוגדרים ב-GLOSSARY.md, וההחלטה להעתיק פריטים ל-user_words ב-docs/adr/0001.
-- זרע: חבילה אחת, "בסופר". שאר החבילות יגיעו במיגרציה נפרדת.

create table public.word_packs (
  id bigint generated always as identity primary key,
  slug text not null unique,
  title_he text not null,
  title_fa text not null,
  description_he text not null,
  description_fa text not null,
  icon text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.word_pack_items (
  id bigint generated always as identity primary key,
  pack_id bigint not null references public.word_packs (id) on delete cascade,
  hebrew text not null,
  persian text not null,
  example_sentence text not null,
  position integer not null,
  created_at timestamptz not null default now(),
  unique (pack_id, hebrew)
);

create index word_pack_items_pack_position_idx
  on public.word_pack_items (pack_id, position);

alter table public.word_packs enable row level security;
alter table public.word_pack_items enable row level security;

-- תוכן ציבורי - גם אורחים רואים חבילות פעילות
create policy "Anyone reads active packs"
  on public.word_packs for select to anon, authenticated
  using (is_active);

-- פריטים נראים רק אם החבילה שלהם פעילה
create policy "Anyone reads items of active packs"
  on public.word_pack_items for select to anon, authenticated
  using (
    exists (
      select 1 from public.word_packs p
      where p.id = word_pack_items.pack_id and p.is_active
    )
  );

revoke insert, update, delete on public.word_packs from anon, authenticated;
revoke insert, update, delete on public.word_pack_items from anon, authenticated;

-- חבילה "בסופר"
with pack as (
  insert into public.word_packs (slug, title_he, title_fa, description_he, description_fa, icon)
  values (
    'supermarket',
    'בסופר',
    'در سوپرمارکت',
    'מילים ומשפטים לקניות בסופרמרקט',
    'کلمات و جمله‌ها برای خرید از سوپرمارکت',
    '🛒'
  )
  returning id
)
insert into public.word_pack_items (pack_id, hebrew, persian, example_sentence, position)
select pack.id, v.hebrew, v.persian, v.example_sentence, v.position
from pack, (values
  ('לחם', 'نان', 'אני קונה לחם טרי כל בוקר.', 1),
  ('חלב', 'شیر', 'צריך לקנות חלב לקפה.', 2),
  ('ביצים', 'تخم‌مرغ', 'תביא בבקשה תבנית ביצים.', 3),
  ('גבינה', 'پنیر', 'איזו גבינה אתה אוהב?', 4),
  ('מים', 'آب', 'אני רוצה בקבוק מים קרים.', 5),
  ('ירקות', 'سبزیجات', 'הירקות בסופר הזה טריים.', 6),
  ('פירות', 'میوه‌ها', 'הילדים אוהבים פירות.', 7),
  ('עגבנייה', 'گوجه‌فرنگی', 'כמה עולה קילו עגבניות?', 8),
  ('מלפפון', 'خیار', 'אני צריך שני מלפפונים לסלט.', 9),
  ('תפוח', 'سیب', 'התפוחים האלה מתוקים מאוד.', 10),
  ('בשר', 'گوشت', 'איפה מחלקת הבשר?', 11),
  ('עוף', 'مرغ', 'אני מכין עוף לארוחת ערב.', 12),
  ('אורז', 'برنج', 'קניתי שקית אורז גדולה.', 13),
  ('סוכר', 'شکر', 'אין לנו סוכר בבית.', 14),
  ('שמן', 'روغن', 'צריך בקבוק שמן זית.', 15),
  ('עגלה', 'چرخ خرید', 'קח עגלה, יש לנו הרבה קניות.', 16),
  ('סל', 'سبد', 'אני לוקח רק סל קטן.', 17),
  ('שקית', 'کیسه', 'אפשר שקית, בבקשה?', 18),
  ('קופה', 'صندوق', 'יש תור ארוך בקופה.', 19),
  ('מבצע', 'حراج (تخفیف ویژه)', 'יש מבצע על גבינות השבוע.', 20),
  ('מחיר', 'قیمت', 'מה המחיר של המוצר הזה?', 21),
  ('קבלה', 'رسید', 'אפשר לקבל קבלה, בבקשה?', 22),
  ('מזומן', 'پول نقد', 'אין לי מזומן, אני משלם בכרטיס.', 23),
  ('תאריך תפוגה', 'تاریخ انقضا', 'תבדוק את תאריך התפוגה על החלב.', 24),
  ('כשר', 'کاشر (مطابق قوانین غذایی یهودی)', 'האם המוצר הזה כשר?', 25),
  ('כמה זה עולה?', 'این چنده؟', 'סליחה, כמה זה עולה?', 26),
  ('איפה אפשר למצוא...?', 'کجا می‌تونم ... پیدا کنم؟', 'איפה אפשר למצוא אורז?', 27),
  ('אפשר לשלם בכרטיס אשראי?', 'می‌تونم با کارت اعتباری پرداخت کنم؟', 'בקופה שאלתי: אפשר לשלם בכרטיס אשראי?', 28)
) as v (hebrew, persian, example_sentence, position);
