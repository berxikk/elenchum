-- ============================================================================
-- 0002_rls_policies.sql
-- Tüm public tablolar için Row Level Security (RLS) politikaları
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.topics enable row level security;
alter table public.debates enable row level security;
alter table public.matchmaking_queue enable row level security;
alter table public.debate_notes enable row level security;
alter table public.debate_messages enable row level security;
alter table public.debate_peer_ratings enable row level security;
alter table public.jury_votes enable row level security;
alter table public.debate_integrity_events enable row level security;

-- ----------------------------------------------------------------------------
-- PROFILES
-- ----------------------------------------------------------------------------
create policy "profiles_select_authenticated"
  on public.profiles for select
  to authenticated
  using (true);

create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- ----------------------------------------------------------------------------
-- TOPICS
-- ----------------------------------------------------------------------------
create policy "topics_select_active"
  on public.topics for select
  to authenticated
  using (is_active = true);

-- ----------------------------------------------------------------------------
-- MATCHMAKING QUEUE
-- ----------------------------------------------------------------------------
create policy "queue_select_own"
  on public.matchmaking_queue for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "queue_delete_own"
  on public.matchmaking_queue for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- DEBATES
-- Katılımcılar her zaman okuyabilir; jüri oylamasındaki veya bitmiş münazaralar
-- tüm giriş yapmış kullanıcılara açıktır.
-- ----------------------------------------------------------------------------
create policy "debates_select_participant_or_public_jury"
  on public.debates for select
  to authenticated
  using (
    (select auth.uid()) in (pro_user_id, con_user_id)
    or status in ('jury_voting', 'completed')
  );

-- ----------------------------------------------------------------------------
-- DEBATE NOTES (Kesinlikle özel — rakip göremez)
-- ----------------------------------------------------------------------------
create policy "notes_select_own"
  on public.debate_notes for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "notes_insert_own"
  on public.debate_notes for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.debates d
      where d.id = debate_id
        and (select auth.uid()) in (d.pro_user_id, d.con_user_id)
    )
  );

create policy "notes_update_own"
  on public.debate_notes for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- DEBATE MESSAGES
-- ----------------------------------------------------------------------------
create policy "messages_select_participant_or_jury"
  on public.debate_messages for select
  to authenticated
  using (
    exists (
      select 1 from public.debates d
      where d.id = debate_id
        and (
          (select auth.uid()) in (d.pro_user_id, d.con_user_id)
          or d.status in ('jury_voting', 'completed')
        )
    )
  );

create policy "messages_insert_active_debater"
  on public.debate_messages for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.debates d
      where d.id = debate_id
        and d.status = 'debating'
        and (d.debate_ends_at is null or now() <= d.debate_ends_at + interval '10 seconds')
        and (
          (d.pro_user_id = (select auth.uid()) and side = 'pro')
          or (d.con_user_id = (select auth.uid()) and side = 'con')
        )
    )
  );

-- ----------------------------------------------------------------------------
-- DEBATE PEER RATINGS
-- ----------------------------------------------------------------------------
create policy "peer_ratings_select_participant"
  on public.debate_peer_ratings for select
  to authenticated
  using ((select auth.uid()) in (rater_id, rated_id));

create policy "peer_ratings_insert_participant"
  on public.debate_peer_ratings for insert
  to authenticated
  with check (
    (select auth.uid()) = rater_id
    and exists (
      select 1 from public.debates d
      where d.id = debate_id
        and d.status in ('conceded', 'jury_voting', 'completed')
        and (
          (d.pro_user_id = rater_id and d.con_user_id = rated_id)
          or (d.con_user_id = rater_id and d.pro_user_id = rated_id)
        )
    )
  );

-- ----------------------------------------------------------------------------
-- JURY VOTES
-- ----------------------------------------------------------------------------
create policy "jury_votes_select_authenticated"
  on public.jury_votes for select
  to authenticated
  using (true);

create policy "jury_votes_insert_non_participant"
  on public.jury_votes for insert
  to authenticated
  with check (
    (select auth.uid()) = voter_id
    and exists (
      select 1 from public.debates d
      where d.id = debate_id
        and d.status = 'jury_voting'
        and (select auth.uid()) not in (d.pro_user_id, d.con_user_id)
    )
  );

-- ----------------------------------------------------------------------------
-- INTEGRITY EVENTS
-- ----------------------------------------------------------------------------
create policy "integrity_events_select_participant"
  on public.debate_integrity_events for select
  to authenticated
  using (
    exists (
      select 1 from public.debates d
      where d.id = debate_id
        and (select auth.uid()) in (d.pro_user_id, d.con_user_id)
    )
  );

create policy "integrity_events_insert_own"
  on public.debate_integrity_events for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.debates d
      where d.id = debate_id
        and (select auth.uid()) in (d.pro_user_id, d.con_user_id)
    )
  );
