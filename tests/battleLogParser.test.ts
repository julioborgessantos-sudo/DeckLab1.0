import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import type { Archetype, Deck } from '../src/types/tcg';
import {
  deriveMatchFieldsFromLog,
  parseBattleLog,
} from '../src/utils/battleLogParser';

const SAMPLE_PT_LOG = readFileSync(
  resolve(process.cwd(), 'public/assets/aistudio/loglucario_7fb82906.txt'),
  'utf8',
);

test('parseBattleLog interpreta log real do TCG Live em PT-BR (Mega Lucario ex vs Zoroark ex do N)', () => {
  const parsed = parseBattleLog(SAMPLE_PT_LOG);

  assert.equal(parsed.valid, true);
  assert.equal(parsed.language, 'pt');
  assert.deepEqual(parsed.players, ['Wh4rff', 'Oddishtuff']);
  assert.equal(parsed.detectedSelfPlayer, 'Oddishtuff');
  assert.equal(parsed.detectedOpponentPlayer, 'Wh4rff');
  assert.equal(parsed.coinFlipWinner, 'Wh4rff');
  assert.equal(parsed.firstPlayer, 'Wh4rff');
  assert.equal(parsed.winner, 'Oddishtuff');
  assert.equal(parsed.winReason, 'Oponente se rendeu');
  assert.equal(parsed.totalTurns, 12);

  const oddish = parsed.playerStats.Oddishtuff;
  const wharff = parsed.playerStats.Wh4rff;

  assert.equal(oddish.mulligans, 1);
  assert.equal(wharff.mulligans, 0);
  assert.equal(oddish.prizesTaken, 5);
  assert.equal(oddish.kosScored, 3);
  assert.equal(wharff.prizesTaken, 4);
  assert.equal(wharff.kosScored, 2);
  assert.equal(oddish.inferredArchetype, 'Mega Lucario ex');
  assert.equal(wharff.inferredArchetype, 'Zoroark ex do N');

  // Garante que "Análise dos danos" não polui cardsSeen de Oddishtuff
  assert.equal(
    oddish.cardsSeen.some((c) => c.toLowerCase().includes('dano base')),
    false,
  );
  // Garante que descarte pós-KO de Zoroark ex do N foi para Wh4rff e não para Oddishtuff
  assert.equal(oddish.cardsSeen.includes('Zorua do N'), false);
  assert.equal(wharff.cardsSeen.includes('Zorua do N'), true);
});

test('deriveMatchFieldsFromLog preenche resultado, ordem, deck e arquétipo e respeita inversão de perspectiva', () => {
  const parsed = parseBattleLog(SAMPLE_PT_LOG);

  const decks: Deck[] = [
    {
      id: 'd1',
      name: 'Mega Lucario ex',
      archetype: 'Mega Lucario ex',
      createdAt: '2026-12-01',
    },
    {
      id: 'd2',
      name: 'Dragapult ex',
      archetype: 'Dragapult ex',
      createdAt: '2026-12-01',
    },
  ];

  const archetypes: Archetype[] = [
    { id: 'a0', name: 'Desconhecido', isUnknown: true },
    { id: 'a1', name: "N's Zoroark ex" },
    { id: 'a2', name: 'Charizard ex' },
  ];

  const selfView = deriveMatchFieldsFromLog(
    parsed,
    'Oddishtuff',
    decks,
    archetypes,
  );
  assert.equal(selfView.result, 'win');
  assert.equal(selfView.turnOrder, 'second');
  assert.equal(selfView.matchedDeckId, 'd1');
  assert.equal(selfView.matchedOpponentArchetypeId, 'a1');

  const flippedView = deriveMatchFieldsFromLog(
    parsed,
    'Wh4rff',
    decks,
    archetypes,
  );
  assert.equal(flippedView.result, 'loss');
  assert.equal(flippedView.turnOrder, 'first');
  assert.equal(flippedView.matchedDeckId, null);
});

test('parseBattleLog interpreta corretamente logs em inglês do TCG Live', () => {
  const sampleEnLog = [
    'Setup',
    'Alice won the coin flip.',
    'Alice decided to go second.',
    'Alice drew 7 cards for the opening hand.',
    '- 7 cards drawn.',
    '   • Dreepy, Buddy-Buddy Poffin, Ultra Ball',
    'Bob drew 7 cards for the opening hand.',
    '- 7 cards drawn.',
    'Alice played Dreepy to the Active Spot.',
    'Bob played Charmander to the Active Spot.',
    '',
    "Bob's Turn",
    'Bob drew a card.',
    'Bob ended their turn.',
    '',
    "Alice's Turn",
    'Alice drew Dragapult ex.',
    'Alice evolved Dreepy to Dragapult ex in the Active Spot.',
    "Alice's Dragapult ex used Phantom Dive on Bob's Charmander for 200 damage.",
    "Bob's Charmander was Knocked Out!",
    'Alice took a Prize card.',
    'All Prize cards taken. Alice wins.',
  ].join('\n');

  const parsed = parseBattleLog(sampleEnLog);

  assert.equal(parsed.valid, true);
  assert.equal(parsed.language, 'en');
  assert.equal(parsed.firstPlayer, 'Bob');
  assert.equal(parsed.winner, 'Alice');
  assert.equal(parsed.detectedSelfPlayer, 'Alice');
  assert.equal(parsed.playerStats.Alice.kosScored, 1);
  assert.equal(parsed.playerStats.Alice.prizesTaken, 1);
  assert.equal(parsed.playerStats.Alice.inferredArchetype, 'Dragapult ex');
});
