import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEMO_ARCHETYPES,
  DEMO_DECKS,
  DEMO_MATCHES,
  DEMO_VERSIONS,
} from '../src/data/demoData.ts';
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

test('conjunto de 30 partidas (18V, 10D, 2E) retorna 60%, 33,3% e 6,7%', () => {
  const stats = computeSummaryStats(DEMO_MATCHES);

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
  const ranking = computeMatchupRanking([], DEMO_ARCHETYPES, 10);
  const bestWorst = getBestAndWorstEligibleMatchups(ranking);

  assert.equal(stats.total, 0);
  assert.equal(formatPercentBR(stats.winRate), '0%');
  assert.equal(ranking.length, 0);
  assert.equal(bestWorst.eligibleCount, 0);
  assert.equal(bestWorst.best, null);
  assert.equal(bestWorst.worst, null);
});

test('ranking exclui arquétipo Desconhecido, identifica amostra pequena e elege melhor/pior elegíveis', () => {
  const ranking = computeMatchupRanking(DEMO_MATCHES, DEMO_ARCHETYPES, 10);

  // Desconhecido não pode aparecer no ranking
  assert.equal(
    ranking.some((item) => item.archetypeId === 'arch-unknown'),
    false,
  );

  // Raging Bolt ex (12 jogos) e Regidrago VSTAR (10 jogos) são elegíveis
  const ragingBolt = ranking.find((r) => r.archetypeId === 'arch-raging-bolt');
  const regidrago = ranking.find((r) => r.archetypeId === 'arch-regidrago');
  const gardevoir = ranking.find((r) => r.archetypeId === 'arch-gardevoir');

  assert.ok(ragingBolt);
  assert.equal(ragingBolt.isSmallSample, false);
  assert.equal(formatPercentBR(ragingBolt.winRate), '75%');

  assert.ok(regidrago);
  assert.equal(regidrago.isSmallSample, false);
  assert.equal(formatPercentBR(regidrago.winRate), '40%');

  // Gardevoir ex (4 jogos) é amostra pequena com mínimo 10
  assert.ok(gardevoir);
  assert.equal(gardevoir.isSmallSample, true);

  const bestWorst = getBestAndWorstEligibleMatchups(ranking);
  assert.equal(bestWorst.eligibleCount, 2);
  assert.equal(bestWorst.best?.archetypeId, 'arch-raging-bolt');
  assert.equal(bestWorst.worst?.archetypeId, 'arch-regidrago');

  // Ajustando mínimo para 4 jogos, Gardevoir passa a ser elegível
  const rankingMin4 = computeMatchupRanking(DEMO_MATCHES, DEMO_ARCHETYPES, 4);
  const gardevoirMin4 = rankingMin4.find(
    (r) => r.archetypeId === 'arch-gardevoir',
  );
  assert.equal(gardevoirMin4?.isSmallSample, false);
});

test('comparativo indo primeiro e segundo ignora partidas sem posição inicial', () => {
  const turnOrder = computeTurnOrderStats(DEMO_MATCHES);

  assert.equal(turnOrder.uninformedCount, 3);
  assert.equal(
    turnOrder.first.total + turnOrder.second.total + turnOrder.uninformedCount,
    DEMO_MATCHES.length,
  );
});

test('filtros por deck, versão, ambiente, período e matchup refletem com exatidão no histórico', () => {
  const filters = {
    ...createDefaultFilters(),
    deckId: 'deck-charizard',
    deckVersionId: 'ver-char-2',
    environment: 'live' as const,
  };

  const filtered = filterMatches(DEMO_MATCHES, filters);
  const ranking = computeMatchupRanking(filtered, DEMO_ARCHETYPES, 10);
  const boltInPanel = ranking.find((r) => r.archetypeId === 'arch-raging-bolt');

  const historyMatches = filterMatches(DEMO_MATCHES, {
    ...filters,
    opponentArchetypeId: 'arch-raging-bolt',
  });

  assert.ok(boltInPanel);
  assert.equal(historyMatches.length, boltInPanel.total);

  const versionStats = computeVersionStats(
    filtered,
    DEMO_DECKS,
    DEMO_VERSIONS,
  );
  assert.equal(versionStats.length, 1);
  assert.equal(versionStats[0].versionId, 'ver-char-2');
  assert.equal(versionStats[0].total, filtered.length);
});
