-- ============================================================================
-- 0001_initial_schema.sql
-- Anti-Brain-Rot Sanal Münazara Platformu — Temel Şema & İndeksler
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Kullanıcı Profilleri
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-zA-Z0-9_]{3,24}$'),
  display_name text not null check (char_length(display_name) between 2 and 48),
  bio text not null default '' check (char_length(bio) <= 280),
  persuasion_score integer not null default 0 check (persuasion_score >= 0),
  open_mindedness_score integer not null default 0 check (open_mindedness_score >= 0),
  jury_score integer not null default 0 check (jury_score >= 0),
  reliability_score integer not null default 100 check (reliability_score between 0 and 100),
  debates_completed integer not null default 0 check (debates_completed >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Yeni kullanıcı kaydolduğunda otomatik profil oluştur
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  base_username text;
  final_username text;
begin
  base_username := regexp_replace(
    coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1)),
    '[^a-zA-Z0-9_]',
    '',
    'g'
  );
  if char_length(base_username) < 3 then
    base_username := 'munazir_' || substr(replace(new.id::text, '-', ''), 1, 6);
  end if;
  final_username := left(base_username, 18) || '_' || substr(replace(new.id::text, '-', ''), 1, 4);

  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    lower(final_username),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), left(base_username, 24))
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. Zıt Kutuplu Münazara Konuları
create table if not exists public.topics (
  id bigint generated always as identity primary key,
  category text not null check (category in ('teknoloji', 'felsefe', 'toplum', 'ekonomi', 'bilim')),
  title text not null,
  pro_position text not null,
  con_position text not null,
  description text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_topics_active_category
  on public.topics (category)
  where is_active = true;

-- 3. Münazara Odaları
create table if not exists public.debates (
  id uuid primary key default gen_random_uuid(),
  topic_id bigint not null references public.topics (id),
  mode text not null check (mode in ('classic_15_20', 'blitz_5_10')),
  pro_user_id uuid not null references public.profiles (id),
  con_user_id uuid not null references public.profiles (id),
  status text not null default 'researching'
    check (status in ('researching', 'debating', 'conceded', 'jury_voting', 'completed', 'abandoned')),
  research_ends_at timestamptz not null,
  debate_ends_at timestamptz,
  pro_ready boolean not null default false,
  con_ready boolean not null default false,
  winner_side text check (winner_side in ('pro', 'con', 'draw')),
  resolution_type text check (resolution_type in ('concession', 'jury', 'abandoned')),
  conceded_by_user_id uuid references public.profiles (id),
  pro_integrity_warnings integer not null default 0 check (pro_integrity_warnings >= 0),
  con_integrity_warnings integer not null default 0 check (con_integrity_warnings >= 0),
  created_at timestamptz not null default now(),
  ended_at timestamptz,
  check (pro_user_id <> con_user_id)
);

create index if not exists idx_debates_pro_user on public.debates (pro_user_id, created_at desc);
create index if not exists idx_debates_con_user on public.debates (con_user_id, created_at desc);
create index if not exists idx_debates_jury_voting
  on public.debates (ended_at desc)
  where status = 'jury_voting';

-- 4. Eşleşme Kuyruğu
create table if not exists public.matchmaking_queue (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  mode text not null check (mode in ('classic_15_20', 'blitz_5_10')),
  category_preference text not null default 'rastgele'
    check (category_preference in ('rastgele', 'teknoloji', 'felsefe', 'toplum', 'ekonomi', 'bilim')),
  extension_verified boolean not null default false,
  status text not null default 'waiting' check (status in ('waiting', 'matched', 'cancelled')),
  debate_id uuid references public.debates (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_queue_waiting
  on public.matchmaking_queue (mode, created_at asc)
  where status = 'waiting';

-- 5. Kişisel Araştırma Notları (Yalnızca sahibine görünür)
create table if not exists public.debate_notes (
  id uuid primary key default gen_random_uuid(),
  debate_id uuid not null references public.debates (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  content text not null default '' check (char_length(content) <= 20000),
  updated_at timestamptz not null default now(),
  unique (debate_id, user_id)
);

create index if not exists idx_debate_notes_user on public.debate_notes (user_id, debate_id);

-- 6. Münazara Mesajları
create table if not exists public.debate_messages (
  id bigint generated always as identity primary key,
  debate_id uuid not null references public.debates (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  side text not null check (side in ('pro', 'con')),
  body text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists idx_debate_messages_debate_created
  on public.debate_messages (debate_id, created_at asc);

-- 7. Tartışma Sonu Karşılıklı Puanlama
create table if not exists public.debate_peer_ratings (
  id uuid primary key default gen_random_uuid(),
  debate_id uuid not null references public.debates (id) on delete cascade,
  rater_id uuid not null references public.profiles (id) on delete cascade,
  rated_id uuid not null references public.profiles (id) on delete cascade,
  argument_quality smallint not null check (argument_quality between 1 and 5),
  respectfulness smallint not null check (respectfulness between 1 and 5),
  evidence_use smallint not null check (evidence_use between 1 and 5),
  created_at timestamptz not null default now(),
  unique (debate_id, rater_id),
  check (rater_id <> rated_id)
);

-- 8. Topluluk Jürisi Oyları
create table if not exists public.jury_votes (
  id uuid primary key default gen_random_uuid(),
  debate_id uuid not null references public.debates (id) on delete cascade,
  voter_id uuid not null references public.profiles (id) on delete cascade,
  voted_side text not null check (voted_side in ('pro', 'con')),
  reasoning text not null default '' check (char_length(reasoning) <= 500),
  created_at timestamptz not null default now(),
  unique (debate_id, voter_id)
);

create index if not exists idx_jury_votes_debate on public.jury_votes (debate_id);

-- 9. Uzantı & Bütünlük Olayları (AI sitesi engelleme, uzantı kopması, paste engeli)
create table if not exists public.debate_integrity_events (
  id bigint generated always as identity primary key,
  debate_id uuid not null references public.debates (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  event_type text not null
    check (event_type in ('ai_site_blocked', 'extension_disconnected', 'extension_reconnected', 'paste_blocked')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_integrity_events_debate
  on public.debate_integrity_events (debate_id, created_at desc);

-- Supabase Realtime yayınlarına ekle
alter publication supabase_realtime add table public.matchmaking_queue;
alter publication supabase_realtime add table public.debates;
alter publication supabase_realtime add table public.debate_messages;
alter publication supabase_realtime add table public.debate_integrity_events;
