-- הוספות חבילה (Adding a pack): מתי כל משתמש הוסיף כל חבילה.
-- לא שומרים כאן אילו מילים נוספו - המילים עצמן מועתקות ל-user_words (ראו docs/adr/0001).
-- added_at משמש בהמשך לזיהוי פריטים חדשים (New items).

create table public.user_pack_additions (
  user_id uuid not null references auth.users (id) on delete cascade,
  pack_id bigint not null references public.word_packs (id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (user_id, pack_id)
);

create index user_pack_additions_pack_idx
  on public.user_pack_additions (pack_id);

alter table public.user_pack_additions enable row level security;

-- כל משתמש רואה וכותב רק את השורות שלו
create policy "Users manage own pack additions"
  on public.user_pack_additions for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.user_pack_additions from anon;
