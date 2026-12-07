-- רישום הוספת חבילה לפי השעון של Postgres (נקרא מ-addPackToMyWords לפני שקוראים את הפריטים).
-- כך added_at ו-created_at של פריטי החבילה באים מאותו שעון, ופריט שנוסף לחבילה
-- בזמן ההוספה או מועתק או נספר כפריט חדש (New item) - הוא לא נעלם.

create function public.mark_pack_added(p_pack_id bigint)
returns void
language plpgsql
security invoker
set search_path = ''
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
