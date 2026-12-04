-- ============================================================================
-- 0003_rpc_functions.sql
-- Atomik eşleşme, faz geçişi, erken ikna olma ve jüri oylama fonksiyonları
-- ============================================================================

-- 1. Atomik Eşleşme veya Kuyruğa Giriş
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

  v_research_minutes := case when p_mode = 'classic_15_20' then 15 else 5 end;

  -- Aynı modda bekleyen en eski rakibi kilitle (yarış koşulunu önler)
  select *
  into v_opponent
  from public.matchmaking_queue
  where status = 'waiting'
    and mode = p_mode
    and user_id <> v_uid
    and (
      p_category = 'rastgele'
      or category_preference = 'rastgele'
      or category_preference = p_category
    )
  order by created_at asc
  for update skip locked
  limit 1;

  if found then
    -- Rastgele aktif bir konu seç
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

    -- Tez / Antitez taraflarını rastgele dağıt
    if random() < 0.5 then
      v_pro_user := v_uid;
      v_con_user := v_opponent.user_id;
    else
      v_pro_user := v_opponent.user_id;
      v_con_user := v_uid;
    end if;

    insert into public.debates (
      topic_id,
      mode,
      pro_user_id,
      con_user_id,
      status,
      research_ends_at
    )
    values (
      v_topic_id,
      p_mode,
      v_pro_user,
      v_con_user,
      'researching',
      now() + make_interval(mins => v_research_minutes)
    )
    returning id into v_debate_id;

    -- Rakibin kuyruk kaydını eşleşti olarak güncelle (Realtime ile rakibi yönlendirir)
    update public.matchmaking_queue
    set status = 'matched',
        debate_id = v_debate_id,
        updated_at = now()
    where id = v_opponent.id;

    -- Kendi kuyruk kaydını da matched yap
    insert into public.matchmaking_queue (user_id, mode, category_preference, extension_verified, status, debate_id, updated_at)
    values (v_uid, p_mode, p_category, p_extension_verified, 'matched', v_debate_id, now())
    on conflict (user_id) do update
      set mode = excluded.mode,
          category_preference = excluded.category_preference,
          extension_verified = excluded.extension_verified,
          status = 'matched',
          debate_id = v_debate_id,
          updated_at = now();

    return jsonb_build_object(
      'status', 'matched',
      'debate_id', v_debate_id
    );
  else
    -- Kuyruğa ekle / güncelle
    insert into public.matchmaking_queue (user_id, mode, category_preference, extension_verified, status, debate_id, created_at, updated_at)
    values (v_uid, p_mode, p_category, p_extension_verified, 'waiting', null, now(), now())
    on conflict (user_id) do update
      set mode = excluded.mode,
          category_preference = excluded.category_preference,
          extension_verified = excluded.extension_verified,
          status = 'waiting',
          debate_id = null,
          created_at = now(),
          updated_at = now();

    return jsonb_build_object(
      'status', 'waiting',
      'debate_id', null
    );
  end if;
end;
$$;

-- 2. Araştırma Fazında "Hazırım" İşaretleme (İki taraf da hazırsa tartışmayı erken başlatır)
create or replace function public.mark_research_ready(p_debate_id uuid)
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
  if v_uid is null then
    raise exception 'Oturum açmanız gerekiyor.';
  end if;

  select * into v_debate from public.debates where id = p_debate_id for update;
  if not found then
    raise exception 'Münazara bulunamadı.';
  end if;

  if v_uid not in (v_debate.pro_user_id, v_debate.con_user_id) then
    raise exception 'Bu münazaranın katılımcısı değilsiniz.';
  end if;

  if v_debate.status <> 'researching' then
    return v_debate;
  end if;

  if v_uid = v_debate.pro_user_id then
    v_debate.pro_ready := true;
  else
    v_debate.con_ready := true;
  end if;

  v_debate_minutes := case when v_debate.mode = 'classic_15_20' then 20 else 10 end;

  if v_debate.pro_ready and v_debate.con_ready then
    update public.debates
    set pro_ready = true,
        con_ready = true,
        status = 'debating',
        debate_ends_at = now() + make_interval(mins => v_debate_minutes)
    where id = p_debate_id
    returning * into v_debate;
  else
    update public.debates
    set pro_ready = v_debate.pro_ready,
        con_ready = v_debate.con_ready
    where id = p_debate_id
    returning * into v_debate;
  end if;

  return v_debate;
end;
$$;

-- 3. Sunucu Saatine Göre Faz İlerletme (15dk -> 20dk -> Jüri)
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
  if v_uid is null then
    raise exception 'Oturum açmanız gerekiyor.';
  end if;

  select * into v_debate from public.debates where id = p_debate_id for update;
  if not found then
    raise exception 'Münazara bulunamadı.';
  end if;

  if v_uid not in (v_debate.pro_user_id, v_debate.con_user_id) then
    raise exception 'Yetkisiz işlem.';
  end if;

  v_debate_minutes := case when v_debate.mode = 'classic_15_20' then 20 else 10 end;

  if v_debate.status = 'researching' and now() >= v_debate.research_ends_at then
    update public.debates
    set status = 'debating',
        debate_ends_at = now() + make_interval(mins => v_debate_minutes)
    where id = p_debate_id
    returning * into v_debate;
  elsif v_debate.status = 'debating' and v_debate.debate_ends_at is not null and now() >= v_debate.debate_ends_at then
    update public.debates
    set status = 'jury_voting',
        ended_at = now()
    where id = p_debate_id
    returning * into v_debate;

    update public.profiles
    set debates_completed = debates_completed + 1
    where id in (v_debate.pro_user_id, v_debate.con_user_id);
  end if;

  return v_debate;
end;
$$;

-- 4. "İkna Oldum — Sen Kazandın" (Erken Bitirme)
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
  if v_uid is null then
    raise exception 'Oturum açmanız gerekiyor.';
  end if;

  select * into v_debate from public.debates where id = p_debate_id for update;
  if not found then
    raise exception 'Münazara bulunamadı.';
  end if;

  if v_uid not in (v_debate.pro_user_id, v_debate.con_user_id) then
    raise exception 'Bu münazaranın katılımcısı değilsiniz.';
  end if;

  if v_debate.status <> 'debating' then
    raise exception 'Yalnızca aktif tartışma aşamasında ikna olma kararı verilebilir.';
  end if;

  if v_uid = v_debate.pro_user_id then
    v_winner_side := 'con';
    v_winner_id := v_debate.con_user_id;
  else
    v_winner_side := 'pro';
    v_winner_id := v_debate.pro_user_id;
  end if;

  update public.debates
  set status = 'conceded',
      resolution_type = 'concession',
      winner_side = v_winner_side,
      conceded_by_user_id = v_uid,
      ended_at = now()
  where id = p_debate_id
  returning * into v_debate;

  -- Kazanan: +25 İkna Puanı
  update public.profiles
  set persuasion_score = persuasion_score + 25,
      debates_completed = debates_completed + 1
  where id = v_winner_id;

  -- İkna Olan: +15 Açık Fikirlilik Puanı (Entelektüel Dürüstlük Ödülü)
  update public.profiles
  set open_mindedness_score = open_mindedness_score + 15,
      debates_completed = debates_completed + 1
  where id = v_uid;

  return v_debate;
end;
$$;

-- 5. Topluluk Jürisi Oylama (5 oya ulaşıldığında otomatik sonuçlanır)
create or replace function public.submit_jury_vote(
  p_debate_id uuid,
  p_voted_side text,
  p_reasoning text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_debate public.debates;
  v_pro_votes int;
  v_con_votes int;
  v_total_votes int;
  v_winner_side text;
  v_winner_id uuid;
begin
  if v_uid is null then
    raise exception 'Oturum açmanız gerekiyor.';
  end if;

  if p_voted_side not in ('pro', 'con') then
    raise exception 'Geçersiz taraf seçimi.';
  end if;

  select * into v_debate from public.debates where id = p_debate_id for update;
  if not found then
    raise exception 'Münazara bulunamadı.';
  end if;

  if v_debate.status <> 'jury_voting' then
    raise exception 'Bu münazara jüri oylamasına açık değil.';
  end if;

  if v_uid in (v_debate.pro_user_id, v_debate.con_user_id) then
    raise exception 'Kendi münazaranıza jüri oyu veremezsiniz.';
  end if;

  insert into public.jury_votes (debate_id, voter_id, voted_side, reasoning)
  values (p_debate_id, v_uid, p_voted_side, coalesce(trim(p_reasoning), ''));

  -- Jüri üyesine +5 Jüri Puanı
  update public.profiles
  set jury_score = jury_score + 5
  where id = v_uid;

  select
    count(*) filter (where voted_side = 'pro'),
    count(*) filter (where voted_side = 'con'),
    count(*)
  into v_pro_votes, v_con_votes, v_total_votes
  from public.jury_votes
  where debate_id = p_debate_id;

  -- 5 oya ulaşıldığında münazarayı kapat ve kazananı ilan et
  if v_total_votes >= 5 then
    if v_pro_votes > v_con_votes then
      v_winner_side := 'pro';
      v_winner_id := v_debate.pro_user_id;
    elsif v_con_votes > v_pro_votes then
      v_winner_side := 'con';
      v_winner_id := v_debate.con_user_id;
    else
      v_winner_side := 'draw';
      v_winner_id := null;
    end if;

    update public.debates
    set status = 'completed',
        resolution_type = 'jury',
        winner_side = v_winner_side
    where id = p_debate_id;

    if v_winner_id is not null then
      update public.profiles
      set persuasion_score = persuasion_score + 20
      where id = v_winner_id;
    end if;
  end if;

  return jsonb_build_object(
    'pro_votes', v_pro_votes,
    'con_votes', v_con_votes,
    'total_votes', v_total_votes,
    'completed', v_total_votes >= 5
  );
end;
$$;

-- 6. Bütünlük Uyarısı Kaydetme (Uzantı kopması / AI site denemesi)
create or replace function public.log_integrity_event(
  p_debate_id uuid,
  p_event_type text,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_debate public.debates;
begin
  if v_uid is null then
    return;
  end if;

  select * into v_debate from public.debates where id = p_debate_id;
  if not found or v_uid not in (v_debate.pro_user_id, v_debate.con_user_id) then
    return;
  end if;

  insert into public.debate_integrity_events (debate_id, user_id, event_type, metadata)
  values (p_debate_id, v_uid, p_event_type, coalesce(p_metadata, '{}'::jsonb));

  if p_event_type in ('ai_site_blocked', 'extension_disconnected') then
    if v_uid = v_debate.pro_user_id then
      update public.debates set pro_integrity_warnings = pro_integrity_warnings + 1 where id = p_debate_id;
    else
      update public.debates set con_integrity_warnings = con_integrity_warnings + 1 where id = p_debate_id;
    end if;
  end if;
end;
$$;

-- Fonksiyon çalıştırma izinlerini yalnızca authenticated role ver
revoke all on function public.join_matchmaking(text, text, boolean) from public;
grant execute on function public.join_matchmaking(text, text, boolean) to authenticated;

revoke all on function public.mark_research_ready(uuid) from public;
grant execute on function public.mark_research_ready(uuid) to authenticated;

revoke all on function public.advance_debate_phase(uuid) from public;
grant execute on function public.advance_debate_phase(uuid) to authenticated;

revoke all on function public.concede_debate(uuid) from public;
grant execute on function public.concede_debate(uuid) to authenticated;

revoke all on function public.submit_jury_vote(uuid, text, text) from public;
grant execute on function public.submit_jury_vote(uuid, text, text) to authenticated;

revoke all on function public.log_integrity_event(uuid, text, jsonb) from public;
grant execute on function public.log_integrity_event(uuid, text, jsonb) to authenticated;
