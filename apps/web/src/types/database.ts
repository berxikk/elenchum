export type AppLanguage = 'en' | 'tr' | 'de';
export type DebateMode = 'blitz_5_10' | 'classic_15_20' | 'deep_20_40';
export type TopicCategory = 'rastgele' | 'teknoloji' | 'felsefe' | 'toplum' | 'ekonomi' | 'bilim';
export type DebateStatus =
  | 'researching'
  | 'debating'
  | 'conceded'
  | 'jury_voting'
  | 'completed'
  | 'abandoned';
export type DebateSide = 'pro' | 'con';

export interface Profile {
  id: string;
  username: string;
  display_name: string;
  bio: string;
  preferred_language: AppLanguage;
  is_admin: boolean;
  pinned_badges?: string[];
  persuasion_score: number;
  open_mindedness_score: number;
  jury_score: number;
  reliability_score: number;
  debates_completed: number;
  created_at: string;
}

export interface Topic {
  id: number;
  language: AppLanguage;
  category: Exclude<TopicCategory, 'rastgele'>;
  title: string;
  pro_position: string;
  con_position: string;
  description: string;
}

export interface TopicProposal {
  id: string;
  user_id: string;
  language: AppLanguage;
  category: Exclude<TopicCategory, 'rastgele'>;
  title: string;
  pro_position: string;
  con_position: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface Debate {
  id: string;
  topic_id: number;
  mode: DebateMode;
  language: AppLanguage;
  pro_user_id: string;
  con_user_id: string;
  status: DebateStatus;
  research_ends_at: string;
  sources_ends_at: string | null;
  debate_ends_at: string | null;
  pro_ready: boolean;
  con_ready: boolean;
  pro_sources_ready: boolean;
  con_sources_ready: boolean;
  pro_ext_requested: boolean;
  con_ext_requested: boolean;
  extensions_used: number;
  winner_side: DebateSide | 'draw' | null;
  resolution_type: 'concession' | 'jury' | 'abandoned' | null;
  conceded_by_user_id: string | null;
  pro_integrity_warnings: number;
  con_integrity_warnings: number;
  created_at: string;
  ended_at: string | null;
  topics?: Topic;
}

export interface DebateSource {
  id: string;
  debate_id: string;
  user_id: string;
  side: DebateSide;
  title: string;
  url: string;
  created_at: string;
}

export interface ArchiveFeedItem {
  id: string;
  topic_title: string;
  topic_category: Exclude<TopicCategory, 'rastgele'>;
  pro_position: string;
  con_position: string;
  language: AppLanguage;
  status: DebateStatus;
  winner_side: DebateSide | 'draw' | null;
  resolution_type: 'concession' | 'jury' | 'abandoned' | null;
  created_at: string;
  ended_at: string;
  upvotes: number;
  message_count: number;
  source_count: number;
  avg_quality: number;
  pro_excerpt: string | null;
  con_excerpt: string | null;
  algo_score: number;
}

export interface DebateMessage {
  id: number;
  debate_id: string;
  user_id: string;
  side: DebateSide;
  body: string;
  created_at: string;
}
