import type {
  Archetype,
  Deck,
  MatchRecord,
  MatchupPlan,
} from '../types/tcg';
import { computeSummaryStats } from './stats';

export type TrainingStatus = 'needs_work' | 'low_sample' | 'ready';

export interface TrainingPriorityItem {
  pairKey: string;
  deckId: string;
  deckName: string;
  opponentArchetypeId: string;
  opponentArchetypeName: string;
  total: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
  targetGames: number;
  missingGames: number;
  status: TrainingStatus;
  statusLabel: string;
  hasPlan: boolean;
  plan?: MatchupPlan;
  recentNotesCount: number;
}

export function computeTrainingPriorities(params: {
  decks: Deck[];
  archetypes: Archetype[];
  matches: MatchRecord[];
  plans: MatchupPlan[];
  deckFilterId?: string;
  defaultTargetGames?: number;
}): TrainingPriorityItem[] {
  const {
    decks,
    archetypes,
    matches,
    plans,
    deckFilterId = 'all',
    defaultTargetGames = 10,
  } = params;

  const safeDefaultTarget = Math.max(1, Math.min(200, Math.floor(defaultTargetGames || 10)));
  const deckMap = new Map(decks.map((d) => [d.id, d]));
  const archetypeMap = new Map(archetypes.map((a) => [a.id, a]));
  const planMap = new Map(
    plans.map((p) => [`${p.deckId}::${p.opponentArchetypeId}`, p]),
  );

  const groupedMatches = new Map<string, MatchRecord[]>();

  for (const match of matches) {
    if (deckFilterId !== 'all' && match.deckId !== deckFilterId) {
      continue;
    }
    const deck = deckMap.get(match.deckId);
    const archetype = archetypeMap.get(match.opponentArchetypeId);
    if (!deck || !archetype || archetype.isUnknown) {
      continue;
    }
    const pairKey = `${match.deckId}::${match.opponentArchetypeId}`;
    const list = groupedMatches.get(pairKey) ?? [];
    list.push(match);
    groupedMatches.set(pairKey, list);
  }

  // Inclui também planos criados manualmente mesmo antes de registrar partidas no confronto
  for (const plan of plans) {
    if (deckFilterId !== 'all' && plan.deckId !== deckFilterId) {
      continue;
    }
    const deck = deckMap.get(plan.deckId);
    const archetype = archetypeMap.get(plan.opponentArchetypeId);
    if (!deck || !archetype || archetype.isUnknown) {
      continue;
    }
    const pairKey = `${plan.deckId}::${plan.opponentArchetypeId}`;
    if (!groupedMatches.has(pairKey)) {
      groupedMatches.set(pairKey, []);
    }
  }

  const items: TrainingPriorityItem[] = [];

  for (const [pairKey, pairMatches] of groupedMatches.entries()) {
    const [deckId, opponentArchetypeId] = pairKey.split('::');
    const deck = deckMap.get(deckId);
    const archetype = archetypeMap.get(opponentArchetypeId);
    if (!deck || !archetype) continue;

    const plan = planMap.get(pairKey);
    const targetGames = plan?.targetGames ?? safeDefaultTarget;
    const stats = computeSummaryStats(pairMatches);
    const missingGames = Math.max(0, targetGames - stats.total);
    const recentNotesCount = pairMatches.filter((m) => Boolean(m.notes?.trim())).length;

    let status: TrainingStatus = 'ready';
    let statusLabel = 'Confronto sólido';

    if (stats.total > 0 && stats.winRate < 50) {
      status = 'needs_work';
      statusLabel = 'Abaixo de 50%';
    } else if (stats.total < targetGames) {
      status = 'low_sample';
      statusLabel =
        stats.total === 0
          ? `Faltam ${targetGames} jogos`
          : `Faltam ${missingGames} ${missingGames === 1 ? 'jogo' : 'jogos'}`;
    }

    const hasPlan = Boolean(
      plan &&
        (plan.gameplanFirst?.trim() ||
          plan.gameplanSecond?.trim() ||
          plan.keyCards?.trim()),
    );

    items.push({
      pairKey,
      deckId,
      deckName: deck.name,
      opponentArchetypeId,
      opponentArchetypeName: archetype.name,
      total: stats.total,
      wins: stats.wins,
      losses: stats.losses,
      draws: stats.draws,
      winRate: stats.winRate,
      targetGames,
      missingGames,
      status,
      statusLabel,
      hasPlan,
      plan,
      recentNotesCount,
    });
  }

  const rankWeight: Record<TrainingStatus, number> = {
    needs_work: 0,
    low_sample: 1,
    ready: 2,
  };

  return items.sort((a, b) => {
    if (rankWeight[a.status] !== rankWeight[b.status]) {
      return rankWeight[a.status] - rankWeight[b.status];
    }
    if (a.status === 'needs_work' && a.winRate !== b.winRate) {
      return a.winRate - b.winRate;
    }
    if (a.status === 'low_sample' && b.missingGames !== a.missingGames) {
      return b.missingGames - a.missingGames;
    }
    if (b.total !== a.total) {
      return b.total - a.total;
    }
    return a.opponentArchetypeName.localeCompare(b.opponentArchetypeName, 'pt-BR');
  });
}
