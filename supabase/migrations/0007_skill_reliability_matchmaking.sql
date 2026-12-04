-- ============================================================================
-- 0007_skill_reliability_matchmaking.sql
-- 5 metriğe dayalı puan yakınlığı ve güvenilirlik öncelikli eşleşme algoritması
-- ============================================================================

create or replace function public.compute_debater_rating(
  p_persuasion int,
  p_open_mindedness int,
  p_jury int,
  p_debates int
)
returns numeric
language sql
immutable
as $$
  select
    (coalesce(p_persuasion, 0) * 1.0)
    + (coalesce(p_open_mindedness, 0) * 0.8)
    + (coalesce(p_jury, 0) * 0.4)
    + (coalesce(p_debates, 0) * 8.0);
$$;

create or replace function public.join_matchmaking(
  p_mode text default 'classic_15_20',
  p_category text default 'rastgele',
  p_extension_verified boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_me public.profiles;
  v_my_rating numeric;
  v_my_wait_sec numeric := 0;
  v_opponent record;
  v_topic_id bigint;
  v_debate_id uuid;
  v_pro_user uuid;
  v_con_user uuid;
  v_research_minutes int;
begin
  if v_uid is null then
    raise exception 'Oturum açmanız gerekiyor.';
  end if;

  if p_mode not in ('classic_15_20', 'blitz_5_10') then
    raise exception 'Geçersiz münazara modu.';
  end if;

  select * into v_me from public.profiles where id = v_uid;
  if not found then
    raise exception 'Profil bulunamadı.';
  end if;

  v_my_rating := public.compute_debater_rating(
    v_me.persuasion_score,
    v_me.open_mindedness_score,
    v_me.jury_score,
    v_me.debates_completed
  );

  select coalesce(extract(epoch from (now() - created_at)), 0)
  into v_my_wait_sec
  from public.matchmaking_queue
  where user_id = v_uid and status = 'waiting' and mode = p_mode;

  v_my_wait_sec := coalesce(v_my_wait_sec, 0);
  v_research_minutes := case when p_mode = 'classic_15_20' then 15 else 5 end;

  with candidates as (
    select
      q.id as queue_id,
      q.user_id,
      q.category_preference,
      q.created_at,
      p.reliability_score as opp_reliability,
      public.compute_debater_rating(
        p.persuasion_score,
        p.open_mindedness_score,
        p.jury_score,
        p.debates_completed
      ) as opp_rating,
      greatest(
        v_my_wait_sec,
        extract(epoch from (now() - q.created_at))
      ) as effective_wait_sec
    from public.matchmaking_queue q
    join public.profiles p on p.id = q.user_id
    where q.status = 'waiting'
      and q.mode = p_mode
      and q.user_id <> v_uid
      and (
        p_category = 'rastgele'
        or q.category_preference = 'rastgele'
        or q.category_preference = p_category
      )
  ),
  scored as (
    select
      c.*,
      abs(v_my_rating - c.opp_rating) as rating_diff,
      abs(v_me.reliability_score - c.opp_reliability) as reliability_diff,
      (
        abs(v_my_rating - c.opp_rating) * 1.2
        + abs(v_me.reliability_score - c.opp_reliability) * 2.5
        + (100 - c.opp_reliability) * 4.0
        + case when c.opp_reliability < 60 then 180 else 0 end
        + case when c.opp_reliability < 40 then 300 else 0 end
        - least(c.effective_wait_sec * 1.5, 120)
      ) as match_cost
    from candidates c
    where
      (
        (c.effective_wait_sec < 20 and abs(v_my_rating - c.opp_rating) <= 150)
        or (c.effective_wait_sec >= 20 and c.effective_wait_sec < 60 and abs(v_my_rating - c.opp_rating) <= 350)
        or (c.effective_wait_sec >= 60)
      )
      and (
        v_me.reliability_score < 80
        or c.opp_reliability >= 60
        or (c.effective_wait_sec >= 30 and c.opp_reliability >= 45)
        or (c.effective_wait_sec >= 60)
      )
      and (
        c.opp_reliability < 80
        or v_me.reliability_score >= 60
        or (c.effective_wait_sec >= 30 and v_me.reliability_score >= 45)
        or (c.effective_wait_sec >= 60)
      )
  )
  select q.*
  into v_opponent
  from public.matchmaking_queue q
  join scored s on s.queue_id = q.id
  order by
    s.match_cost asc,
    s.opp_reliability desc,
    q.created_at asc
  for update of q skip locked
  limit 1;

  if found then
    select id
    into v_topic_id
    from public.topics
    where is_active = true
      and (
        (p_category <> 'rastgele' and category = p_category)
        or (v_opponent.category_preference <> 'rastgele' and category = v_opponent.category_preference)
        or (p_category = 'rastgele' and v_opponent.category_preference = 'rastgele')
      )
    order by random()
    limit 1;

    if v_topic_id is null then
      select id into v_topic_id from public.topics where is_active = true order by random() limit 1;
    end if;

    if v_topic_id is null then
      raise exception 'Aktif münazara konusu bulunamadı.';
    end if;

    if random() < 0.5 then
      v_pro_user := v_uid;
      v_con_user := v_opponent.user_id;
    else
      v_pro_user := v_opponent.user_id;
      v_con_user := v_uid;
    end if;

    insert into public.debates (
      topic_id, mode, pro_user_id, con_user_id, status, research_ends_at
    )
    values (
      v_topic_id, p_mode, v_pro_user, v_con_user, 'researching',
      now() + make_interval(mins => v_research_minutes)
    )
    returning id into v_debate_id;

    update public.matchmaking_queue
    set status = 'matched', debate_id = v_debate_id, updated_at = now()
    where id = v_opponent.id;

    insert into public.matchmaking_queue (user_id, mode, category_preference, extension_verified, status, debate_id, updated_at)
    values (v_uid, p_mode, p_category, p_extension_verified, 'matched', v_debate_id, now())
    on conflict (user_id) do update
      set mode = excluded.mode,
          category_preference = excluded.category_preference,
          extension_verified = excluded.extension_verified,
          status = 'matched',
          debate_id = v_debate_id,
          updated_at = now();

    return jsonb_build_object('status', 'matched', 'debate_id', v_debate_id);
  else
    insert into public.matchmaking_queue (user_id, mode, category_preference, extension_verified, status, debate_id, created_at, updated_at)
    values (v_uid, p_mode, p_category, p_extension_verified, 'waiting', null, now(), now())
    on conflict (user_id) do update
      set mode = excluded.mode,
          category_preference = excluded.category_preference,
          extension_verified = excluded.extension_verified,
          status = 'waiting',
          debate_id = null,
          created_at = case
            when matchmaking_queue.status = 'waiting' and matchmaking_queue.mode = excluded.mode
            then matchmaking_queue.created_at
            else now()
          end,
          updated_at = now();

    return jsonb_build_object('status', 'waiting', 'debate_id', null);
  end if;
end;
$$;

create or replace function public.advance_debate_phase(p_debate_id uuid)
returns public.debates
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_debate public.debates;
  v_debate_minutes int;
begin
  if v_uid is null then raise exception 'Oturum açmanız gerekiyor.'; end if;
  select * into v_debate from public.debates where id = p_debate_id for update;
  if not found then raise exception 'Münazara bulunamadı.'; end if;
  if v_uid not in (v_debate.pro_user_id, v_debate.con_user_id) then raise exception 'Yetkisiz işlem.'; end if;

  v_debate_minutes := case when v_debate.mode = 'classic_15_20' then 20 else 10 end;

  if v_debate.status = 'researching' and now() >= v_debate.research_ends_at then
    update public.debates
    set status = 'debating', debate_ends_at = now() + make_interval(mins => v_debate_minutes)
    where id = p_debate_id
    returning * into v_debate;
  elsif v_debate.status = 'debating' and v_debate.debate_ends_at is not null and now() >= v_debate.debate_ends_at then
    update public.debates
    set status = 'jury_voting', ended_at = now()
    where id = p_debate_id
    returning * into v_debate;

    update public.profiles
    set debates_completed = debates_completed + 1,
        reliability_score = least(100, reliability_score + 2)
    where id in (v_debate.pro_user_id, v_debate.con_user_id);
  end if;

  return v_debate;
end;
$$;

create or replace function public.concede_debate(p_debate_id uuid)
returns public.debates
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_debate public.debates;
  v_winner_side text;
  v_winner_id uuid;
begin
  if v_uid is null then raise exception 'Oturum açmanız gerekiyor.'; end if;
  select * into v_debate from public.debates where id = p_debate_id for update;
  if not found then raise exception 'Münazara bulunamadı.'; end if;
  if v_uid not in (v_debate.pro_user_id, v_debate.con_user_id) then raise exception 'Yetkisiz işlem.'; end if;
  if v_debate.status <> 'debating' then raise exception 'Yalnızca aktif tartışmada geçerlidir.'; end if;

  if v_uid = v_debate.pro_user_id then
    v_winner_side := 'con'; v_winner_id := v_debate.con_user_id;
  else
    v_winner_side := 'pro'; v_winner_id := v_debate.pro_user_id;
  end if;

  update public.debates
  set status = 'conceded', resolution_type = 'concession', winner_side = v_winner_side,
      conceded_by_user_id = v_uid, ended_at = now()
  where id = p_debate_id
  returning * into v_debate;

  update public.profiles
  set persuasion_score = persuasion_score + 25,
      debates_completed = debates_completed + 1,
      reliability_score = least(100, reliability_score + 2)
  where id = v_winner_id;

  update public.profiles
  set open_mindedness_score = open_mindedness_score + 15,
      debates_completed = debates_completed + 1,
      reliability_score = least(100, reliability_score + 2)
  where id = v_uid;

  return v_debate;
end;
$$;

revoke execute on function public.join_matchmaking(text, text, boolean) from public, anon;
grant execute on function public.join_matchmaking(text, text, boolean) to authenticated;

revoke execute on function public.advance_debate_phase(uuid) from public, anon;
grant execute on function public.advance_debate_phase(uuid) to authenticated;

revoke execute on function public.concede_debate(uuid) from public, anon;
grant execute on function public.concede_debate(uuid) to authenticated;
