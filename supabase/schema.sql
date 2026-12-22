-- תמונת מצב של סכמת public במסד החי, נכון ל-2026-12-22.
-- לקריאה בלבד: הקובץ מתעד מה קיים, ולא מריצים אותו על המסד החי.
-- שינוי סכמה נכתב כקובץ חדש ב-supabase/migrations, ואחרי שהוא הורץ מעדכנים גם כאן.
-- אין כאן נתונים. הרשאות (grants) מופיעות רק לפונקציות; הגישה לשורות נקבעת ב-RLS.

-- ============ תוכן ציבורי (קריאה לכולם, בלי מדיניות כתיבה) ============

create table public.driving_questions (
  id bigint primary key,                 -- בלי identity: חייבים לתת id בהוספה
  category text,
  difficulty_level integer,
  question_he text,
  question_fa text,
  image_url text,
  image_alt_he text,
  image_alt_fa text,
  option_a_he text,
  option_a_fa text,
  option_b_he text,
  option_b_fa text,
  option_c_he text,
  option_c_fa text,
  option_d_he text,
  option_d_fa text,
  correct_answer integer,                -- 0 עד 3
  explanation_he text,
  explanation_fa text,
  tags text,
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  created_by uuid references auth.users (id)
);

create table public.road_signs (
  sign_code text primary key,
  category text,
  hebrew_name text,
  persian_name text,
  image_url text
);

create table public.messaging_phrases (
  id bigint generated always as identity primary key,
  text_he text not null,
  text_fa text not null,
  category text not null
    check (category in ('greetings', 'questions', 'plans', 'replies', 'feelings', 'everyday')),
  difficulty text not null default 'easy'
    check (difficulty in ('easy', 'medium', 'hard')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index messaging_phrases_category_idx
  on public.messaging_phrases (category) where is_active;

-- העמודה allow_writing (migrations/20261215120000_add_allow_writing.sql) עוד לא קיימת במסד החי
create table public.sentencecompletion (
  id bigint generated always as identity primary key,
  question text not null,
  answer_a text not null,
  answer_b text not null,
  answer_c text not null,
  answer_d text not null,
  correct_answer text not null check (correct_answer in ('a', 'b', 'c', 'd')),
  explanation_he text,
  explanation_fa text,
  difficulty text,
  created_at timestamptz not null default now(),
  translation_fa text,
  topic text
);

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

-- ============ נתונים אישיים (כל משתמש רואה רק את השורות שלו) ============

create table public.user_words (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id),   -- בלי ברירת מחדל: חייבים לתת בהוספה
  hebrew text not null,
  persian text not null,
  example_sentence text not null,
  category text,
  created_at timestamptz not null default timezone('utc'::text, now()),
  difficulty text,                       -- easy / medium / hard / null (בלי check במסד)
  updated_at timestamptz default timezone('utc'::text, now())
);

create table public.user_pack_additions (
  user_id uuid not null references auth.users (id) on delete cascade,
  pack_id bigint not null references public.word_packs (id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (user_id, pack_id)
);

create index user_pack_additions_pack_idx
  on public.user_pack_additions (pack_id);

create table public.user_quiz_results (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  session_id uuid not null,
  question_id bigint not null references public.driving_questions (id) on delete cascade,
  selected_answer integer not null,
  is_correct boolean not null,
  response_time_ms integer,
  created_at timestamptz not null default now()
);

create index user_quiz_results_user_created_idx
  on public.user_quiz_results (user_id, created_at desc);

create table public.user_category_stats (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category text not null,
  total_questions integer not null default 0 check (total_questions >= 0),
  correct_answers integer not null default 0,
  last_updated timestamptz not null default now(),
  unique (user_id, category),
  check (correct_answers >= 0 and correct_answers <= total_questions)
);

create table public.flashcard_sessions (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  deck_type text not null check (deck_type in ('words', 'signs')),
  total_cards integer not null default 0,
  known integer not null default 0,
  partial integer not null default 0,
  unknown integer not null default 0,
  created_at timestamptz not null default now()
);

create index flashcard_sessions_user_created_idx
  on public.flashcard_sessions (user_id, created_at desc);

create table public.sentence_sessions (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  total integer not null default 0,
  correct integer not null default 0,
  created_at timestamptz not null default now()
);

create index sentence_sessions_user_created_idx
  on public.sentence_sessions (user_id, created_at desc);

-- ============ RLS ============

alter table public.driving_questions enable row level security;
alter table public.road_signs enable row level security;
alter table public.messaging_phrases enable row level security;
alter table public.sentencecompletion enable row level security;
alter table public.word_packs enable row level security;
alter table public.word_pack_items enable row level security;
alter table public.user_words enable row level security;
alter table public.user_pack_additions enable row level security;
alter table public.user_quiz_results enable row level security;
alter table public.user_category_stats enable row level security;
alter table public.flashcard_sessions enable row level security;
alter table public.sentence_sessions enable row level security;

create policy "Enable read access for all users" on public.driving_questions
  for select using (true);
create policy "Enable read access for all users" on public.road_signs
  for select using (true);
create policy "Anyone reads active phrases" on public.messaging_phrases
  for select to anon, authenticated using (is_active);
create policy "sentencecompletion_read_all" on public.sentencecompletion
  for select to anon, authenticated using (true);
create policy "Anyone reads active packs" on public.word_packs
  for select to anon, authenticated using (is_active);
create policy "Anyone reads items of active packs" on public.word_pack_items
  for select to anon, authenticated
  using (exists (
    select 1 from public.word_packs p
    where p.id = word_pack_items.pack_id and p.is_active
  ));

create policy "Users can manage their own words" on public.user_words
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own pack additions" on public.user_pack_additions
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "Users read own quiz results" on public.user_quiz_results
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users insert own quiz results" on public.user_quiz_results
  for insert to authenticated with check ((select auth.uid()) = user_id);

create policy "Users read own category stats" on public.user_category_stats
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users insert own category stats" on public.user_category_stats
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users update own category stats" on public.user_category_stats
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "flashcard_sessions_select_own" on public.flashcard_sessions
  for select using (auth.uid() = user_id);
create policy "flashcard_sessions_insert_own" on public.flashcard_sessions
  for insert with check (auth.uid() = user_id);
create policy "flashcard_sessions_delete_own" on public.flashcard_sessions
  for delete using (auth.uid() = user_id);

create policy "sentence_sessions_select_own" on public.sentence_sessions
  for select using (auth.uid() = user_id);
create policy "sentence_sessions_insert_own" on public.sentence_sessions
  for insert with check (auth.uid() = user_id);

-- ============ פונקציות (כולן security invoker, חוץ מ-rls_auto_enable) ============

create function public.get_flashcard_stats()
returns table (sessions bigint, cards_reviewed bigint, known bigint)
language sql stable set search_path to 'public'
as $$
  select count(*), coalesce(sum(total_cards), 0), coalesce(sum(known), 0)
  from public.flashcard_sessions
  where user_id = auth.uid();
$$;

create function public.get_sentence_stats()
returns table (sessions bigint, answered bigint, correct bigint)
language sql stable set search_path to 'public'
as $$
  select count(*), coalesce(sum(total), 0), coalesce(sum(correct), 0)
  from public.sentence_sessions
  where user_id = auth.uid();
$$;

create function public.update_category_stats(cat text, is_correct boolean)
returns void
language plpgsql set search_path to ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  if cat is null then
    return;
  end if;

  insert into public.user_category_stats (user_id, category, total_questions, correct_answers)
  values (auth.uid(), cat, 1, case when is_correct then 1 else 0 end)
  on conflict (user_id, category) do update
    set total_questions = public.user_category_stats.total_questions + 1,
        correct_answers = public.user_category_stats.correct_answers + case when is_correct then 1 else 0 end,
        last_updated = now();
end;
$$;

revoke execute on function public.update_category_stats(text, boolean) from public, anon;
grant execute on function public.update_category_stats(text, boolean) to authenticated;

create function public.mark_pack_added(p_pack_id bigint)
returns void
language plpgsql set search_path to ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  insert into public.user_pack_additions (user_id, pack_id, added_at)
  values (auth.uid(), p_pack_id, now())
  on conflict (user_id, pack_id) do update
    set added_at = now();
end;
$$;

revoke execute on function public.mark_pack_added(bigint) from public, anon;
grant execute on function public.mark_pack_added(bigint) to authenticated;

-- קיימים במסד גם הפונקציה rls_auto_enable() וה-event trigger בשם ensure_rls:
-- הם מפעילים RLS אוטומטית על כל טבלה חדשה ב-public. הגוף שלהם לא מועתק לכאן.
