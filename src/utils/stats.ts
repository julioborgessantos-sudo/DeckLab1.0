import type {
  Archetype,
  Deck,
  DeckVersion,
  MatchFilters,
  MatchRecord,
  MatchupSummary,
  SummaryStats,
  VersionSummary,
} from '../types/tcg';

export function createDefaultFilters(): MatchFilters {
  return {
    deckId: 'all',
    deckVersionId: 'all',
    period: 'all',
    dateFrom: '',
    dateTo: '',
    environment: 'all',
    turnOrder: 'all',
    opponentArchetypeId: 'all',
  };
}

function getCutoffIsoDate(days: number, referenceDate = new Date()): string {
  const date = new Date(
    Date.UTC(
      referenceDate.getUTCFullYear(),
      referenceDate.getUTCMonth(),
      referenceDate.getUTCDate(),
    ),
  );
  date.setUTCDate(date.getUTCDate() - (days - 1));
  return date.toISOString().slice(0, 10);
}

export function filterMatches(
  matches: MatchRecord[],
  filters: MatchFilters,
  referenceDate = new Date(),
): MatchRecord[] {
  let cutoffDate = '';
  if (filters.period === '7d') {
    cutoffDate = getCutoffIsoDate(7, referenceDate);
  } else if (filters.period === '30d') {
    cutoffDate = getCutoffIsoDate(30, referenceDate);
  } else if (filters.period === '90d') {
    cutoffDate = getCutoffIsoDate(90, referenceDate);
  }

  return matches.filter((match) => {
    if (filters.deckId !== 'all' && match.deckId !== filters.deckId) {
      return false;
    }
    if (
      filters.deckVersionId !== 'all' &&
      match.deckVersionId !== filters.deckVersionId
    ) {
      return false;
    }
    if (
      filters.environment !== 'all' &&
      match.environment !== filters.environment
    ) {
      return false;
    }
    if (filters.turnOrder === 'first' && match.turnOrder !== 'first') {
      return false;
    }
    if (filters.turnOrder === 'second' && match.turnOrder !== 'second') {
      return false;
    }
    if (filters.turnOrder === 'uninformed' && match.turnOrder !== null) {
      return false;
    }
    if (
      filters.opponentArchetypeId !== 'all' &&
      match.opponentArchetypeId !== filters.opponentArchetypeId
    ) {
      return false;
    }

    if (cutoffDate && match.playedAt < cutoffDate) {
      return false;
    }

    if (filters.period === 'custom') {
      if (filters.dateFrom && match.playedAt < filters.dateFrom) {
        return false;
      }
      if (filters.dateTo && match.playedAt > filters.dateTo) {
        return false;
      }
    }

    return true;
  });
}

export function computeSummaryStats(matches: MatchRecord[]): SummaryStats {
  const total = matches.length;
  if (total === 0) {
    return {
      total: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      winRate: 0,
      lossRate: 0,
      drawRate: 0,
    };
  }

  let wins = 0;
  let losses = 0;
  let draws = 0;

  for (const match of matches) {
    if (match.result === 'win') wins += 1;
    else if (match.result === 'loss') losses += 1;
    else draws += 1;
  }

  return {
    total,
    wins,
    losses,
    draws,
    winRate: (wins / total) * 100,
    lossRate: (losses / total) * 100,
    drawRate: (draws / total) * 100,
  };
}

export function computeMatchupRanking(
  matches: MatchRecord[],
  archetypes: Archetype[],
  minSampleSize = 10,
): MatchupSummary[] {
  const safeMin = Math.max(1, Math.floor(minSampleSize || 1));
  const archetypeMap = new Map(archetypes.map((item) => [item.id, item]));
  const grouped = new Map<string, MatchRecord[]>();

  for (const match of matches) {
    const archetype = archetypeMap.get(match.opponentArchetypeId);
    if (!archetype || archetype.isUnknown) {
      continue;
    }
    const existing = grouped.get(archetype.id) ?? [];
    existing.push(match);
    grouped.set(archetype.id, existing);
  }

  const summaries: MatchupSummary[] = [];

  for (const [archetypeId, groupMatches] of grouped.entries()) {
    const archetype = archetypeMap.get(archetypeId);
    if (!archetype) continue;
    const stats = computeSummaryStats(groupMatches);
    summaries.push({
      archetypeId,
      archetypeName: archetype.name,
      total: stats.total,
      wins: stats.wins,
      losses: stats.losses,
      draws: stats.draws,
      winRate: stats.winRate,
      isSmallSample: stats.total < safeMin,
    });
  }

  return summaries.sort((a, b) => {
    if (a.isSmallSample !== b.isSmallSample) {
      return a.isSmallSample ? 1 : -1;
    }
    if (b.winRate !== a.winRate) {
      return b.winRate - a.winRate;
    }
    return b.total - a.total;
  });
}

export function getBestAndWorstEligibleMatchups(matchups: MatchupSummary[]): {
  eligibleCount: number;
  best: MatchupSummary | null;
  worst: MatchupSummary | null;
} {
  const eligible = matchups.filter((m) => !m.isSmallSample);
  if (eligible.length === 0) {
    return { eligibleCount: 0, best: null, worst: null };
  }

  const sortedBest = [...eligible].sort((a, b) => {
    if (b.winRate !== a.winRate) return b.winRate - a.winRate;
    return b.total - a.total;
  });

  const sortedWorst = [...eligible].sort((a, b) => {
    if (a.winRate !== b.winRate) return a.winRate - b.winRate;
    return b.total - a.total;
  });

  return {
    eligibleCount: eligible.length,
    best: sortedBest[0],
    worst: eligible.length > 1 ? sortedWorst[0] : null,
  };
}

export function computeTurnOrderStats(matches: MatchRecord[]) {
  const goingFirst = matches.filter((m) => m.turnOrder === 'first');
  const goingSecond = matches.filter((m) => m.turnOrder === 'second');
  const uninformedCount = matches.filter((m) => m.turnOrder === null).length;

  return {
    first: computeSummaryStats(goingFirst),
    second: computeSummaryStats(goingSecond),
    uninformedCount,
  };
}

export function computeVersionStats(
  matches: MatchRecord[],
  decks: Deck[],
  versions: DeckVersion[],
): VersionSummary[] {
  const deckMap = new Map(decks.map((d) => [d.id, d]));
  const grouped = new Map<string, MatchRecord[]>();

  for (const match of matches) {
    const arr = grouped.get(match.deckVersionId) ?? [];
    arr.push(match);
    grouped.set(match.deckVersionId, arr);
  }

  const summaries: VersionSummary[] = [];

  for (const version of versions) {
    const versionMatches = grouped.get(version.id);
    if (!versionMatches || versionMatches.length === 0) continue;
    const stats = computeSummaryStats(versionMatches);
    const deck = deckMap.get(version.deckId);

    summaries.push({
      versionId: version.id,
      versionName: version.name,
      deckId: version.deckId,
      deckName: deck?.name ?? 'Deck',
      createdAt: version.createdAt,
      total: stats.total,
      wins: stats.wins,
      losses: stats.losses,
      draws: stats.draws,
      winRate: stats.winRate,
    });
  }

  return summaries.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
