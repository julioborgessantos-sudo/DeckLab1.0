import assert from 'node:assert/strict';
import test from 'node:test';
import type { Archetype, Deck, DeckVersion, MatchRecord } from '../src/types/tcg.ts';
import { formatPercentBR } from '../src/utils/formatters.ts';
import {
  computeMatchupRanking,
  computeSummaryStats,
  computeTurnOrderStats,
  computeVersionStats,
  createDefaultFilters,
  filterMatches,
  getBestAndWorstEligibleMatchups,
} from '../src/utils/stats.ts';

const TEST_ARCHETYPES: Archetype[] = [
  { id: 'arch-unknown', name: 'Desconhecido', isUnknown: true },
  { id: 'arch-gardevoir', name: 'Gardevoir ex' },
  { id: 'arch-raging-bolt', name: 'Raging Bolt ex' },
  { id: 'arch-regidrago', name: 'Regidrago VSTAR' },
  { id: 'arch-lugia', name: 'Lugia VSTAR' },
  { id: 'arch-dragapult', name: 'Dragapult ex' },
];

const TEST_DECKS: Deck[] = [
  { id: 'deck-charizard', name: 'Charizard ex', archetype: 'Charizard ex', createdAt: '2026-11-02' },
  { id: 'deck-gardevoir', name: 'Gardevoir ex', archetype: 'Gardevoir ex', createdAt: '2026-11-18' },
];

const TEST_VERSIONS: DeckVersion[] = [
  { id: 'ver-char-1', deckId: 'deck-charizard', name: 'v1.0', createdAt: '2026-11-02' },
  { id: 'ver-char-2', deckId: 'deck-charizard', name: 'v1.1', createdAt: '2026-12-01' },
  { id: 'ver-gard-1', deckId: 'deck-gardevoir', name: 'v1.0', createdAt: '2026-11-18' },
];

// Conjunto de 30 partidas (18 vitórias, 10 derrotas, 2 empates)
const TEST_MATCHES: MatchRecord[] = [
  // Raging Bolt ex: 12 partidas (9V - 3D - 0E -> 75%)
  ...Array.from({ length: 9 }, (_, i) => ({
    id: `bolt-w-${i}`,
    playedAt: '2026-12-15',
    deckId: 'deck-charizard',
    deckVersionId: i < 5 ? 'ver-char-2' : 'ver-char-1',
    opponentArchetypeId: 'arch-raging-bolt',
    result: 'win' as const,
    environment: 'live' as const,
    turnOrder: i % 2 === 0 ? ('first' as const) : ('second' as const),
  })),
  ...Array.from({ length: 3 }, (_, i) => ({
    id: `bolt-l-${i}`,
    playedAt: '2026-12-14',
    deckId: 'deck-charizard',
    deckVersionId: 'ver-char-2',
    opponentArchetypeId: 'arch-raging-bolt',
    result: 'loss' as const,
    environment: 'live' as const,
    turnOrder: i === 2 ? null : ('second' as const),
  })),
  // Regidrago VSTAR: 10 partidas (4V - 5D - 1E -> 40%)
  ...Array.from({ length: 4 }, (_, i) => ({
    id: `regi-w-${i}`,
    playedAt: '2026-12-12',
    deckId: 'deck-charizard',
    deckVersionId: 'ver-char-1',
    opponentArchetypeId: 'arch-regidrago',
    result: 'win' as const,
    environment: 'live' as const,
    turnOrder: 'first' as const,
  })),
  ...Array.from({ length: 5 }, (_, i) => ({
    id: `regi-l-${i}`,
    playedAt: '2026-12-11',
    deckId: 'deck-charizard',
    deckVersionId: 'ver-char-2',
    opponentArchetypeId: 'arch-regidrago',
    result: 'loss' as const,
    environment: 'in_person' as const,
    turnOrder: 'second' as const,
  })),
  {
    id: 'regi-d-0',
    playedAt: '2026-12-10',
    deckId: 'deck-charizard',
    deckVersionId: 'ver-char-2',
    opponentArchetypeId: 'arch-regidrago',
    result: 'draw',
    environment: 'in_person',
    turnOrder: 'first',
  },
  // Gardevoir ex: 4 partidas (3V - 1D - 0E -> amostra pequena)
  ...Array.from({ length: 3 }, (_, i) => ({
    id: `gard-w-${i}`,
    playedAt: '2026-12-09',
    deckId: 'deck-charizard',
    deckVersionId: 'ver-char-2',
    opponentArchetypeId: 'arch-gardevoir',
    result: 'win' as const,
    environment: 'live' as const,
    turnOrder: 'first' as const,
  })),
  {
    id: 'gard-l-0',
    playedAt: '2026-12-08',
    deckId: 'deck-charizard',
    deckVersionId: 'ver-char-1',
    opponentArchetypeId: 'arch-gardevoir',
    result: 'loss',
    environment: 'live',
    turnOrder: 'second',
  },
  // Dragapult ex: 2 partidas (1V - 0D - 1E -> amostra pequena)
  {
    id: 'draga-w-0',
    playedAt: '2026-12-07',
    deckId: 'deck-gardevoir',
    deckVersionId: 'ver-gard-1',
    opponentArchetypeId: 'arch-dragapult',
    result: 'win',
    environment: 'in_person',
    turnOrder: 'second',
  },
  {
    id: 'draga-d-0',
    playedAt: '2026-12-06',
    deckId: 'deck-charizard',
    deckVersionId: 'ver-char-2',
    opponentArchetypeId: 'arch-dragapult',
    result: 'draw',
    environment: 'in_person',
    turnOrder: 'first',
  },
  // Lugia VSTAR: 1 partida (1V -> amostra pequena)
  {
    id: 'lugia-w-0',
    playedAt: '2026-12-05',
    deckId: 'deck-charizard',
    deckVersionId: 'ver-char-1',
    opponentArchetypeId: 'arch-lugia',
    result: 'win',
    environment: 'live',
    turnOrder: null,
  },
  // Desconhecido: 1 partida (1D -> excluído do ranking)
  {
    id: 'unk-l-0',
    playedAt: '2026-12-04',
    deckId: 'deck-gardevoir',
    deckVersionId: 'ver-gard-1',
    opponentArchetypeId: 'arch-unknown',
    result: 'loss',
    environment: 'live',
    turnOrder: null,
  },
];

test('conjunto de 30 partidas (18V, 10D, 2E) retorna 60%, 33,3% e 6,7%', () => {
  const stats = computeSummaryStats(TEST_MATCHES);

  assert.equal(stats.total, 30);
  assert.equal(stats.wins, 18);
  assert.equal(stats.losses, 10);
  assert.equal(stats.draws, 2);

  assert.equal(formatPercentBR(stats.winRate), '60%');
  assert.equal(formatPercentBR(stats.lossRate), '33,3%');
  assert.equal(formatPercentBR(stats.drawRate), '6,7%');
});

test('seleção vazia retorna totais zerados e ranking vazio', () => {
  const stats = computeSummaryStats([]);
  const ranking = computeMatchupRanking([], TEST_ARCHETYPES, 10);
  const bestWorst = getBestAndWorstEligibleMatchups(ranking);

  assert.equal(stats.total, 0);
  assert.equal(formatPercentBR(stats.winRate), '0%');
  assert.equal(ranking.length, 0);
  assert.equal(bestWorst.eligibleCount, 0);
  assert.equal(bestWorst.best, null);
  assert.equal(bestWorst.worst, null);
});

test('ranking exclui arquétipo Desconhecido, identifica amostra pequena e elege melhor/pior elegíveis', () => {
  const ranking = computeMatchupRanking(TEST_MATCHES, TEST_ARCHETYPES, 10);

  assert.equal(
    ranking.some((item) => item.archetypeId === 'arch-unknown'),
    false,
  );

  const ragingBolt = ranking.find((r) => r.archetypeId === 'arch-raging-bolt');
  const regidrago = ranking.find((r) => r.archetypeId === 'arch-regidrago');
  const gardevoir = ranking.find((r) => r.archetypeId === 'arch-gardevoir');

  assert.ok(ragingBolt);
  assert.equal(ragingBolt.isSmallSample, false);
  assert.equal(formatPercentBR(ragingBolt.winRate), '75%');

  assert.ok(regidrago);
  assert.equal(regidrago.isSmallSample, false);
  assert.equal(formatPercentBR(regidrago.winRate), '40%');

  assert.ok(gardevoir);
  assert.equal(gardevoir.isSmallSample, true);

  const bestWorst = getBestAndWorstEligibleMatchups(ranking);
  assert.equal(bestWorst.eligibleCount, 2);
  assert.equal(bestWorst.best?.archetypeId, 'arch-raging-bolt');
  assert.equal(bestWorst.worst?.archetypeId, 'arch-regidrago');

  const rankingMin4 = computeMatchupRanking(TEST_MATCHES, TEST_ARCHETYPES, 4);
  const gardevoirMin4 = rankingMin4.find(
    (r) => r.archetypeId === 'arch-gardevoir',
  );
  assert.equal(gardevoirMin4?.isSmallSample, false);
});

test('comparativo indo primeiro e segundo ignora partidas sem posição inicial', () => {
  const turnOrder = computeTurnOrderStats(TEST_MATCHES);

  assert.equal(turnOrder.uninformedCount, 3);
  assert.equal(
    turnOrder.first.total + turnOrder.second.total + turnOrder.uninformedCount,
    TEST_MATCHES.length,
  );
});

test('filtros por deck, versão, ambiente, período e matchup refletem com exatidão no histórico', () => {
  const filters = {
    ...createDefaultFilters(),
    deckId: 'deck-charizard',
    deckVersionId: 'ver-char-2',
    environment: 'live' as const,
  };

  const filtered = filterMatches(TEST_MATCHES, filters);
  const ranking = computeMatchupRanking(filtered, TEST_ARCHETYPES, 10);
  const boltInPanel = ranking.find((r) => r.archetypeId === 'arch-raging-bolt');

  const historyMatches = filterMatches(TEST_MATCHES, {
    ...filters,
    opponentArchetypeId: 'arch-raging-bolt',
  });

  assert.ok(boltInPanel);
  assert.equal(historyMatches.length, boltInPanel.total);

  const versionStats = computeVersionStats(
    filtered,
    TEST_DECKS,
    TEST_VERSIONS,
  );
  assert.equal(versionStats.length, 1);
  assert.equal(versionStats[0].versionId, 'ver-char-2');
  assert.equal(versionStats[0].total, filtered.length);
});
