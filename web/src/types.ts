export type RarityCode = 'UR' | 'SSR' | 'SR' | 'R' | 'N';
export type PokeballCode = 'master' | 'ultra' | 'great' | 'poke';
export type MarketDomainCode = 'A股' | 'B圈' | '科学家' | 'AB双修' | 'B科双修' | 'A科双修' | 'AB科三修';
export type SpecialRoleCode = 'founder' | 'bigbro' | 'official' | 'moderator';

export interface SpecialRoleMeta {
  code: SpecialRoleCode;
  label: string;
  short_label: string;
  banner: string;
  exclusive_foil: string;
  exclusive_foil_label: string;
  exclusive_foil_en: string;
  color: string;
  accent: string;
  glow: string;
  bg: string;
  tier_floor?: RarityCode;
  power_bonus?: number;
  hp_floor?: number;
  synergy_bonus?: number;
  cohort?: string;
  source?: string;
  emotion_blessing: string;
}

export interface ElementMeta {
  code: string;
  en: string;
  color: string;
  accent?: string;
  desc: string;
}

export interface MarketDomainMeta {
  code: MarketDomainCode;
  en: string;
  color: string;
  bg: string;
  desc: string;
}

export interface PokeballMeta {
  code: PokeballCode;
  label: string;
  color: string;
  accent: string;
}

export interface TierMeta {
  code: RarityCode;
  label: string;
  badge: string;
  stars: number;
  min_power: number;
  color: string;
  finish: string;
  rule: string;
}

export interface RarityDetail {
  code: RarityCode;
  meta: TierMeta;
  power_score: number;
  hp: number;
  votes: number;
  hulus: number;
  gold_hulus?: number;
  silver_hulus?: number;
  hulu_short?: string;
  hulu_display?: string;
  visible_thread_hulus?: number;
  visible_hulu_short?: string;
  is_calibrated?: boolean;
  hulu_source_label?: string;
  hulu_scope_note?: string;
  hulu_weight: number;
  seed_weight?: number;
  formula_text: string;
  next_code: RarityCode | null;
  next_threshold: number | null;
  progress_pct: number;
  base_power_score?: number;
  role_bonus?: {
    role: string;
    label: string;
    power_bonus: number;
    tier_floor: RarityCode;
  } | null;
}

export interface RadarStats {
  strategy: number;
  engineering: number;
  influence: number;
  stamina: number;
  rigor: number;
  charm: number;
}

export interface EvolutionStage {
  stage: string;
  era: string;
  form_name: string;
  highlight: string;
  thread_id?: string;
  thread_title?: string;
}

export interface SignatureMove {
  slot: number;
  is_sovereign_move?: boolean;
  sovereign_badge?: string;
  move_name: string;
  element: string;
  power_label: string;
  votes: number;
  hulus: number;
  is_essence: boolean;
  thread_id: string;
  thread_title: string;
  url: string;
  effect: string;
}

export interface ReadingStep {
  step: number;
  label: string;
  title: string;
  thread_id: string;
  url: string;
  power_label: string;
  reason?: string;
}

export interface SocialGuide {
  overview: string;
  icebreakers: string[];
  ask_tips: string;
  collab_style: string;
  reading_order: ReadingStep[];
  sovereign_spotlight?: {
    badge: string;
    title: string;
    summary: string;
    perks: string[];
  };
}

export interface SampleStats {
  sample_threads: number;
  sample_threads_label: string;
  homework_skipped?: number;
  has_more_sample: boolean;
  essence_count: number;
  total_votes: number;
  total_hulus: number;
  gold_hulus?: number;
  silver_hulus?: number;
  max_single_votes: number;
  scope_note: string;
}

export interface VoteDnaAuthor {
  author_id: string;
  username: string;
  count: number;
}

export interface VoteDnaThread {
  thread_id: string;
  title: string;
  author_id: string;
  author: string;
  category: string;
  votes: number;
  is_essence: boolean;
  created_at: string;
  url: string;
}

export interface VoteDna {
  vote_record_count: number;
  sample_voted_count: number;
  preferred_domain: string;
  preferred_element: string;
  preferred_secondary?: string;
  essence_ratio: number;
  top_voted_authors: VoteDnaAuthor[];
  recent_voted: VoteDnaThread[];
  contrast_insight: string;
  synced_at?: string;
}

export interface GodProfile {
  author_id: string;
  dex_no: string;
  username: string;
  title_epithet: string;
  tier: RarityCode;
  tier_meta?: TierMeta;
  rarity_detail?: RarityDetail;
  market_domain: MarketDomainCode;
  market_domain_meta?: MarketDomainMeta;
  domain_tags?: string[];
  primary_type: string;
  primary_type_meta?: ElementMeta;
  secondary_type?: string;
  secondary_type_meta?: ElementMeta | null;
  analysis_depth: 'ai_deep' | 'auto_fast';
  one_liner: string;
  ability_name: string;
  ability_desc: string;
  quirk_name: string;
  quirk_desc: string;
  signature_quote?: string;
  quote_source?: string;
  habitat_boards: string[];
  active_span: string;
  chrono_label: string;
  peak_hours: string;
  hour_hist: number[];
  sample_stats: SampleStats;
  radar: RadarStats;
  evolution_chain: EvolutionStage[];
  signature_moves: SignatureMove[];
  social_guide?: SocialGuide;
  lore_notes: string[];
  tags: string[];
  avatar_data_url?: string;
  has_avatar?: boolean;
  user_note?: string;
  is_starred?: boolean;
  is_captured?: boolean;
  captured_at?: string;
  pokeball_type?: PokeballCode | '';
  pokeball_meta?: PokeballMeta | null;
  last_maintained_at?: string;
  updated_at?: string;
  special_role?: SpecialRoleCode | '';
  special_role_meta?: SpecialRoleMeta | null;
  manual_role?: string;
  honorary_title?: string;
  platinum_hulus?: number;
  public_user_type?: number;
  vote_dna?: VoteDna | null;
}

export interface EncounterItem {
  author_id: string;
  dex_no: string;
  username: string;
  sample_thread_id: string;
  sample_title: string;
  sample_votes: number;
  sample_hulus: number;
  is_essence: boolean;
  category_name: string;
  inferred_type: string;
  preview_rarity?: RarityCode;
  type_meta?: ElementMeta;
  spotted_topic: string;
  spotted_at: string;
  unlocked: boolean;
}

export interface PackTheme {
  code: string;
  series?: string;
  label: string;
  domain_tag?: string;
  tagline?: string;
  query: string;
  fallback_query?: string;
  order?: string;
  essence: boolean;
  color: string;
  accent?: string;
  ball?: PokeballCode;
}

export interface GrassZone {
  code: string;
  label: string;
  query: string;
  essence: boolean;
  domain: string;
  color: string;
}

export interface WildEncounter {
  author_id: string;
  dex_no: string;
  username: string;
  tier: RarityCode;
  rarity_detail: RarityDetail;
  market_domain: MarketDomainCode;
  domain_tags: string[];
  primary_type: string;
  sample_thread_id: string;
  sample_title: string;
  sample_votes: number;
  sample_hulus: number;
  category_name: string;
  unlocked: boolean;
  is_captured: boolean;
  recommended_ball: PokeballCode;
  recommended_ball_label: string;
  avatar_data_url?: string;
}

export interface SynergyPartnerRank {
  author_id: string;
  dex_no: string;
  username: string;
  tier: RarityCode;
  market_domain: MarketDomainCode;
  primary_type: string;
  title_epithet: string;
  is_captured: boolean;
  bond_title: string;
  synergy_score: number;
}

export interface SynergyDetail {
  bond_title: string;
  synergy_score: number;
  sovereign_bonus?: number;
  sovereign_synergy_note?: string;
  team_types: string[];
  team_domains?: string[];
  combined_radar: RadarStats;
  team_envelope_avg: number;
  complements: string[];
  roadmap: {
    step: number;
    author: string;
    element: string;
    move_name: string;
    thread_title: string;
    thread_id: string;
    url: string;
    power_label: string;
  }[];
}

export interface CapturedFeedItem {
  thread_id: string;
  title: string;
  author_id: string;
  username: string;
  tier: RarityCode;
  pokeball_type: PokeballCode;
  created_at: string;
  votes: number;
  hulus: number;
  is_essence: boolean;
  category: string;
  url: string;
}

export interface DexDashboardState {
  ok: boolean;
  app: string;
  appTitle?: string;
  appSlogan?: string;
  activeTab: 'dex' | 'grass' | 'binder' | 'pack';
  selectedAuthorId: string;
  isSlimSnapshot?: boolean;
  stats: {
    unlockedCount: number;
    capturedCount?: number;
    deepCount: number;
    encounterCount: number;
    filteredCount: number;
    typeCounts: Record<string, number>;
    tierCounts: Record<string, number>;
    scopeNote: string;
  };
  taxonomy: {
    elements: ElementMeta[];
    marketDomains?: MarketDomainMeta[];
    tiers: TierMeta[];
    radarAxes: { key: keyof RadarStats; label: string }[];
    voteMeanings: { amount: number; label: string }[];
    packThemes?: PackTheme[];
    grassZones?: GrassZone[];
    pokeballs?: PokeballMeta[];
    specialRoles?: SpecialRoleMeta[];
  };
  profiles: GodProfile[];
  encounters: EncounterItem[];
}
