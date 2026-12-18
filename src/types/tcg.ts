export type AppPage = 'dashboard' | 'decks' | 'training' | 'history' | 'account';

export type MatchResult = 'win' | 'loss' | 'draw';

export type MatchEnvironment = 'live' | 'in_person';

export type TurnOrder = 'first' | 'second' | null;

export interface Archetype {
  id: string;
  name: string;
  isUnknown?: boolean;
  isCustom?: boolean;
}

export interface Deck {
  id: string;
  name: string;
  archetype: string;
  createdAt: string;
}

export interface DeckVersion {
  id: string;
  deckId: string;
  name: string;
  cardList?: string;
  changeReason?: string;
  createdAt: string;
}

export interface MatchRecord {
  id: string;
  playedAt: string;
  deckId: string;
  deckVersionId: string;
  opponentArchetypeId: string;
  result: MatchResult;
  environment: MatchEnvironment;
  turnOrder: TurnOrder;
  notes?: string;
}

export interface MatchupPlan {
  id: string;
  deckId: string;
  opponentArchetypeId: string;
  targetGames: number;
  gameplanFirst?: string;
  gameplanSecond?: string;
  keyCards?: string;
  updatedAt: string;
}

export interface UpsertMatchupPlanInput {
  deckId: string;
  opponentArchetypeId: string;
  targetGames: number;
  gameplanFirst?: string;
  gameplanSecond?: string;
  keyCards?: string;
}

export interface SummaryStats {
  total: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
  lossRate: number;
  drawRate: number;
}

export interface MatchupSummary {
  archetypeId: string;
  archetypeName: string;
  total: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
  isSmallSample: boolean;
}

export type PeriodFilter = 'all' | '7d' | '30d' | '90d' | 'custom';

export type TurnOrderFilter = 'all' | 'first' | 'second' | 'uninformed';

export interface MatchFilters {
  deckId: string;
  deckVersionId: string;
  period: PeriodFilter;
  dateFrom: string;
  dateTo: string;
  environment: 'all' | MatchEnvironment;
  turnOrder: TurnOrderFilter;
  opponentArchetypeId: string;
}

export interface VersionSummary {
  versionId: string;
  versionName: string;
  deckId: string;
  deckName: string;
  createdAt: string;
  total: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
}

export interface CreateDeckInput {
  name: string;
  archetype: string;
  initialVersionName: string;
  cardList?: string;
  changeReason?: string;
}

export interface UpdateDeckInput {
  name: string;
  archetype: string;
}

export interface CreateVersionInput {
  deckId: string;
  name: string;
  cardList?: string;
  changeReason?: string;
}

export interface UpdateVersionInput {
  name: string;
  cardList?: string;
  changeReason?: string;
}

export interface MatchInput {
  playedAt: string;
  deckId: string;
  deckVersionId: string;
  opponentArchetypeId: string;
  result: MatchResult;
  environment: MatchEnvironment;
  turnOrder: TurnOrder;
  notes?: string;
}

export interface PrototypeImportData {
  sourceLabel: string;
  decks: Array<{
    legacyId: string;
    name: string;
    archetype: string;
    versions: Array<{
      legacyId: string;
      name: string;
      cardList?: string;
      changeReason?: string;
    }>;
  }>;
  matches: Array<{
    legacyId: string;
    playedAt: string;
    deckLegacyId?: string;
    versionLegacyId?: string;
    deckName?: string;
    versionName?: string;
    opponentArchetypeName: string;
    result: MatchResult;
    environment: MatchEnvironment;
    turnOrder: TurnOrder;
    notes?: string;
  }>;
}

