-- ============================================================================
-- 0006_abandon_debate_rpc.sql
-- Aktif münazaradan onaylı çıkış (terk etme) RPC'si
-- ============================================================================

create or replace function public.abandon_debate(p_debate_id uuid)
returns public.debates
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_debate public.debates;
  v_winner_side text;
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

  if v_debate.status not in ('researching', 'debating') then
    return v_debate;
  end if;

  v_winner_side := case when v_uid = v_debate.pro_user_id then 'con' else 'pro' end;

  update public.debates
  set status = 'abandoned',
      resolution_type = 'abandoned',
      winner_side = v_winner_side,
      conceded_by_user_id = v_uid,
      ended_at = now()
  where id = p_debate_id
  returning * into v_debate;

  update public.profiles
  set reliability_score = greatest(0, reliability_score - 10)
  where id = v_uid;

  return v_debate;
end;
$$;

revoke execute on function public.abandon_debate(uuid) from public, anon;
grant execute on function public.abandon_debate(uuid) to authenticated;
