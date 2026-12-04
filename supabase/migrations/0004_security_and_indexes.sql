-- ============================================================================
-- 0004_security_and_indexes.sql
-- Anon RPC yetkilerinin kaldırılması ve foreign key indeksleri
-- ============================================================================

revoke execute on function public.join_matchmaking(text, text, boolean) from anon;
revoke execute on function public.mark_research_ready(uuid) from anon;
revoke execute on function public.advance_debate_phase(uuid) from anon;
revoke execute on function public.concede_debate(uuid) from anon;
revoke execute on function public.submit_jury_vote(uuid, text, text) from anon;
revoke execute on function public.log_integrity_event(uuid, text, jsonb) from anon;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create index if not exists idx_integrity_events_user_id on public.debate_integrity_events (user_id);
create index if not exists idx_debate_messages_user_id on public.debate_messages (user_id);
create index if not exists idx_peer_ratings_rated_id on public.debate_peer_ratings (rated_id);
create index if not exists idx_peer_ratings_rater_id on public.debate_peer_ratings (rater_id);
create index if not exists idx_debates_conceded_by on public.debates (conceded_by_user_id);
create index if not exists idx_debates_topic_id on public.debates (topic_id);
create index if not exists idx_jury_votes_voter_id on public.jury_votes (voter_id);
create index if not exists idx_queue_debate_id on public.matchmaking_queue (debate_id);
