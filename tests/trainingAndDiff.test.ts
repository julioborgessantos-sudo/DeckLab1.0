import assert from 'node:assert/strict';
import test from 'node:test';
import type {
  Archetype,
  Deck,
  MatchRecord,
  MatchupPlan,
} from '../src/types/tcg';
import { buildMatchesCsv } from '../src/utils/csvExport';
import { computeDeckListDiff, parseDeckList } from '../src/utils/deckDiff';
import { computeTrainingPriorities } from '../src/utils/training';

test('parseDeckList ignora cabeçalhos de seção e soma quantidades corretamente', () => {
  const raw = `
    Pokémon: 6
    4 Dreepy TWM 128
    2 Drakloak TWM 129

    Trainer: 6
    4 Buddy-Buddy Poffin TEF 144
    2x Boss's Orders PAL 172

    Total Cards: 12
  `;
  const parsed = parseDeckList(raw);
  assert.equal(parsed.length, 4);
  assert.equal(
    parsed.reduce((acc, c) => acc + c.quantity, 0),
    12,
  );
});

test('computeDeckListDiff identifica cartas adicionadas, removidas e mantidas', () => {
  const v1 = `
    4 Dreepy TWM 128
    4 Nest Ball SVI 181
    2 Rare Candy PAF 89
  `;
  const v2 = `
    4 Dreepy TWM 128
    2 Nest Ball SVI 181
    3 Rare Candy PAF 89
    1 Iron Bundle PAR 56
  `;

  const diff = computeDeckListDiff(v1, v2);
  assert.equal(diff.baseTotalCards, 10);
  assert.equal(diff.targetTotalCards, 10);
  assert.equal(diff.unchangedCount, 4);

  assert.deepEqual(
    diff.added.map((i) => ({ label: i.label, delta: i.delta })),
    [
      { label: 'Iron Bundle PAR 56', delta: 1 },
      { label: 'Rare Candy PAF 89', delta: 1 },
    ],
  );
  assert.deepEqual(
    diff.removed.map((i) => ({ label: i.label, delta: i.delta })),
    [{ label: 'Nest Ball SVI 181', delta: -2 }],
  );
});

test('computeTrainingPriorities prioriza confrontos abaixo de 50%, depois amostra insuficiente e exclui Desconhecido', () => {
  const decks: Deck[] = [
    {
      id: 'd1',
      name: 'Dragapult ex',
      archetype: 'Dragapult ex',
      createdAt: '2026-12-01',
    },
  ];
  const archetypes: Archetype[] = [
    { id: 'a-unk', name: 'Desconhecido', isUnknown: true },
    { id: 'a-zard', name: 'Charizard ex', isUnknown: false },
    { id: 'a-bolt', name: 'Raging Bolt ex', isUnknown: false },
    { id: 'a-garde', name: 'Gardevoir ex', isUnknown: false },
  ];

  const matches: MatchRecord[] = [
    // Charizard: 1V 2D -> 33,3% (needs_work)
    {
      id: 'm1',
      playedAt: '2026-12-10',
      deckId: 'd1',
      deckVersionId: 'v1',
      opponentArchetypeId: 'a-zard',
      result: 'win',
      environment: 'live',
      turnOrder: 'first',
      notes: 'Venci quando abri com Poffin',
    },
    {
      id: 'm2',
      playedAt: '2026-12-11',
      deckId: 'd1',
      deckVersionId: 'v1',
      opponentArchetypeId: 'a-zard',
      result: 'loss',
      environment: 'live',
      turnOrder: 'second',
    },
    {
      id: 'm3',
      playedAt: '2026-12-12',
      deckId: 'd1',
      deckVersionId: 'v1',
      opponentArchetypeId: 'a-zard',
      result: 'loss',
      environment: 'in_person',
      turnOrder: 'first',
    },
    // Raging Bolt: 2V 0D -> 100%, porém só 2/10 (low_sample)
    {
      id: 'm4',
      playedAt: '2026-12-13',
      deckId: 'd1',
      deckVersionId: 'v1',
      opponentArchetypeId: 'a-bolt',
      result: 'win',
      environment: 'live',
      turnOrder: 'first',
    },
    {
      id: 'm5',
      playedAt: '2026-12-14',
      deckId: 'd1',
      deckVersionId: 'v1',
      opponentArchetypeId: 'a-bolt',
      result: 'win',
      environment: 'live',
      turnOrder: 'second',
    },
    // Desconhecido deve ficar fora da fila
    {
      id: 'm6',
      playedAt: '2026-12-15',
      deckId: 'd1',
      deckVersionId: 'v1',
      opponentArchetypeId: 'a-unk',
      result: 'loss',
      environment: 'live',
      turnOrder: null,
    },
  ];

  const plans: MatchupPlan[] = [
    {
      id: 'p1',
      deckId: 'd1',
      opponentArchetypeId: 'a-garde',
      targetGames: 5,
      gameplanFirst: 'Controlar Ralts cedo',
      updatedAt: '2026-12-15',
    },
  ];

  const priorities = computeTrainingPriorities({
    decks,
    archetypes,
    matches,
    plans,
    defaultTargetGames: 10,
  });

  assert.equal(priorities.length, 3);
  assert.equal(priorities[0].opponentArchetypeName, 'Charizard ex');
  assert.equal(priorities[0].status, 'needs_work');
  assert.equal(priorities[0].recentNotesCount, 1);

  assert.equal(priorities[1].opponentArchetypeName, 'Raging Bolt ex');
  assert.equal(priorities[1].status, 'low_sample');
  assert.equal(priorities[1].missingGames, 8);

  assert.equal(priorities[2].opponentArchetypeName, 'Gardevoir ex');
  assert.equal(priorities[2].hasPlan, true);
  assert.equal(priorities[2].missingGames, 5);
});

test('buildMatchesCsv formata em UTF-8 com BOM e neutraliza fórmulas', () => {
  const csv = buildMatchesCsv({
    decks: [
      {
        id: 'd1',
        name: 'Dragapult ex',
        archetype: 'Dragapult ex',
        createdAt: '2026-12-01',
      },
    ],
    versions: [
      {
        id: 'v1',
        deckId: 'd1',
        name: 'v1.0',
        createdAt: '2026-12-01',
      },
    ],
    archetypes: [{ id: 'a1', name: 'Charizard ex' }],
    matches: [
      {
        id: 'm1',
        playedAt: '2026-12-18',
        deckId: 'd1',
        deckVersionId: 'v1',
        opponentArchetypeId: 'a1',
        result: 'win',
        environment: 'live',
        turnOrder: 'first',
        notes: '=CMD|Teste',
      },
    ],
  });

  assert.ok(csv.startsWith('\uFEFF"Data";"Deck"'));
  assert.ok(csv.includes('"18/12/2026";"Dragapult ex";"v1.0";"Charizard ex";"Vitória";"TCG Live";"1º a jogar";"\'=CMD|Teste"'));
});
