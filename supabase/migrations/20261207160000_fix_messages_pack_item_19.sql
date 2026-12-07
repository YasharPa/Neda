-- תיקון תרגום: פריט 19 בחבילה "משפטים להודעות".
-- "אחזור אליך" = אחזור אליך בכל דרך, לא דווקא "אתקשר" (زنگ می‌زنم).
-- רץ אחרי 20261207120000_add_doctor_work_messages_bank_packs.sql. התוכן ב-docs/packs-draft-15.md.

update public.word_pack_items i
set persian = 'تو جلسه‌ام، بعداً باهات تماس می‌گیرم'
from public.word_packs p
where p.id = i.pack_id
  and p.slug = 'messages'
  and i.hebrew = 'אני בפגישה, אחזור אליך אחר כך';
