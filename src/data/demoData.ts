import type { Archetype, Deck, DeckVersion, MatchRecord } from '../types/tcg';

export const DEMO_ARCHETYPES: Archetype[] = [
  { id: 'arch-unknown', name: 'Desconhecido', isUnknown: true },
  { id: 'arch-gardevoir', name: 'Gardevoir ex' },
  { id: 'arch-raging-bolt', name: 'Raging Bolt ex' },
  { id: 'arch-regidrago', name: 'Regidrago VSTAR' },
  { id: 'arch-lugia', name: 'Lugia VSTAR' },
  { id: 'arch-charizard', name: 'Charizard ex' },
  { id: 'arch-dragapult', name: 'Dragapult ex' },
];

export const DEMO_DECKS: Deck[] = [
  {
    id: 'deck-charizard',
    name: 'Charizard ex / Pidgeot ex',
    archetype: 'Charizard ex',
    createdAt: '2026-11-02',
  },
  {
    id: 'deck-gardevoir',
    name: 'Gardevoir ex — Liga Local',
    archetype: 'Gardevoir ex',
    createdAt: '2026-11-18',
  },
];

export const DEMO_VERSIONS: DeckVersion[] = [
  {
    id: 'ver-char-1',
    deckId: 'deck-charizard',
    name: 'v1.0 Lista base',
    changeReason: 'Lista inicial pós-rotação para treinos no TCG Live',
    cardList: `Pokémon (19)\n3 Charmander MEW 4\n1 Charmeleon PAF 8\n2 Charizard ex OBF 125\n2 Pidgey OBF 162\n2 Pidgeot ex OBF 164\n2 Duskull SFA 18\n1 Dusclops SFA 19\n1 Dusknoir SFA 20\n1 Rotom V LOR 58\n1 Lumineon V BRS 40\n1 Radiant Charizard CRZ 20\n1 Fezandipiti ex SFA 38\n1 Cleffa OBF 80\n\nTreinadores (34)\n4 Arven OBF 186\n2 Iono PAL 185\n2 Boss's Orders PAL 172\n4 Buddy-Buddy Poffin TEF 144\n4 Ultra Ball SVI 196\n4 Rare Candy SVI 191\n1 Prime Catcher TEF 157\n\nEnergias (7)\n6 Basic Fire Energy\n1 Mist Energy TEF 161`,
    createdAt: '2026-11-02',
  },
  {
    id: 'ver-char-2',
    deckId: 'deck-charizard',
    name: 'v1.1 + Canceling Cologne',
    changeReason: 'Resposta contra Mimikyu e Cornerstone Mask Ogerpon ex',
    cardList: `Alterações em relação à v1.0:\n+1 Canceling Cologne ASR 136\n+1 Thorton LOR 167\n-1 Professor Turo's Scenario PAR 171\n-1 Super Rod PAL 188`,
    createdAt: '2026-12-01',
  },
  {
    id: 'ver-gard-1',
    deckId: 'deck-gardevoir',
    name: 'v1.0 Drifloon + Scream Tail',
    changeReason: 'Configuração padrão para torneio presencial de sábado',
    cardList: `Pokémon (17)\n4 Ralts ASR 60\n4 Kirlia SIT 68\n2 Gardevoir ex SVI 86\n2 Munkidori TWM 95\n1 Drifloon SVI 89\n1 Scream Tail PAR 86\n1 Radiant Greninja ASR 46\n1 Flutter Mane TEF 78\n1 Manaphy BRS 41`,
    createdAt: '2026-11-18',
  },
];

// Conjunto de demonstração com 30 partidas (18 vitórias = 60%, 10 derrotas = 33,3%, 2 empates = 6,7%),
// incluindo 2 matchups elegíveis (>=10 jogos), amostra pequena (<10), arquétipo Desconhecido e jogos sem ordem inicial.
export const DEMO_MATCHES: MatchRecord[] = [
  // Raging Bolt ex: 12 partidas (9V - 3D - 0E -> 75%)
  { id: 'm-demo-01', playedAt: '2026-12-16', deckId: 'deck-charizard', deckVersionId: 'ver-char-2', opponentArchetypeId: 'arch-raging-bolt', result: 'win', environment: 'live', turnOrder: 'second', notes: 'Fechou o jogo com Dusknoir + Briar no último turno.', isDemo: true },
  { id: 'm-demo-02', playedAt: '2026-12-16', deckId: 'deck-charizard', deckVersionId: 'ver-char-2', opponentArchetypeId: 'arch-raging-bolt', result: 'win', environment: 'live', turnOrder: 'first', isDemo: true },
  { id: 'm-demo-03', playedAt: '2026-12-15', deckId: 'deck-charizard', deckVersionId: 'ver-char-2', opponentArchetypeId: 'arch-raging-bolt', result: 'loss', environment: 'in_person', turnOrder: 'second', notes: 'Oponente abriu com 2 Ogerpon + Sada no turno 1.', isDemo: true },
  { id: 'm-demo-04', playedAt: '2026-12-14', deckId: 'deck-charizard', deckVersionId: 'ver-char-2', opponentArchetypeId: 'arch-raging-bolt', result: 'win', environment: 'live', turnOrder: 'second', isDemo: true },
  { id: 'm-demo-05', playedAt: '2026-12-13', deckId: 'deck-charizard', deckVersionId: 'ver-char-2', opponentArchetypeId: 'arch-raging-bolt', result: 'win', environment: 'live', turnOrder: 'first', isDemo: true },
  { id: 'm-demo-06', playedAt: '2026-12-12', deckId: 'deck-charizard', deckVersionId: 'ver-char-1', opponentArchetypeId: 'arch-raging-bolt', result: 'win', environment: 'live', turnOrder: 'second', isDemo: true },
  { id: 'm-demo-07', playedAt: '2026-12-11', deckId: 'deck-charizard', deckVersionId: 'ver-char-1', opponentArchetypeId: 'arch-raging-bolt', result: 'loss', environment: 'live', turnOrder: 'first', isDemo: true },
  { id: 'm-demo-08', playedAt: '2026-12-10', deckId: 'deck-charizard', deckVersionId: 'ver-char-1', opponentArchetypeId: 'arch-raging-bolt', result: 'win', environment: 'in_person', turnOrder: 'second', isDemo: true },
  { id: 'm-demo-09', playedAt: '2026-12-08', deckId: 'deck-charizard', deckVersionId: 'ver-char-2', opponentArchetypeId: 'arch-raging-bolt', result: 'win', environment: 'live', turnOrder: 'first', isDemo: true },
  { id: 'm-demo-10', playedAt: '2026-12-06', deckId: 'deck-gardevoir', deckVersionId: 'ver-gard-1', opponentArchetypeId: 'arch-raging-bolt', result: 'win', environment: 'in_person', turnOrder: 'second', isDemo: true },
  { id: 'm-demo-11', playedAt: '2026-12-04', deckId: 'deck-charizard', deckVersionId: 'ver-char-1', opponentArchetypeId: 'arch-raging-bolt', result: 'loss', environment: 'live', turnOrder: null, isDemo: true },
  { id: 'm-demo-12', playedAt: '2026-12-02', deckId: 'deck-charizard', deckVersionId: 'ver-char-1', opponentArchetypeId: 'arch-raging-bolt', result: 'win', environment: 'live', turnOrder: 'second', isDemo: true },

  // Regidrago VSTAR: 10 partidas (4V - 5D - 1E -> 40%)
  { id: 'm-demo-13', playedAt: '2026-12-16', deckId: 'deck-charizard', deckVersionId: 'ver-char-2', opponentArchetypeId: 'arch-regidrago', result: 'loss', environment: 'live', turnOrder: 'first', notes: 'Kyurem no turno 2 tirou dois Charmander antes da evolução.', isDemo: true },
  { id: 'm-demo-14', playedAt: '2026-12-15', deckId: 'deck-charizard', deckVersionId: 'ver-char-2', opponentArchetypeId: 'arch-regidrago', result: 'win', environment: 'live', turnOrder: 'second', isDemo: true },
  { id: 'm-demo-15', playedAt: '2026-12-14', deckId: 'deck-charizard', deckVersionId: 'ver-char-2', opponentArchetypeId: 'arch-regidrago', result: 'loss', environment: 'in_person', turnOrder: 'second', isDemo: true },
  { id: 'm-demo-16', playedAt: '2026-12-12', deckId: 'deck-charizard', deckVersionId: 'ver-char-2', opponentArchetypeId: 'arch-regidrago', result: 'draw', environment: 'in_person', turnOrder: 'first', notes: 'Empate por tempo na rodada 3 do torneio.', isDemo: true },
  { id: 'm-demo-17', playedAt: '2026-12-10', deckId: 'deck-charizard', deckVersionId: 'ver-char-1', opponentArchetypeId: 'arch-regidrago', result: 'loss', environment: 'live', turnOrder: 'second', isDemo: true },
  { id: 'm-demo-18', playedAt: '2026-12-09', deckId: 'deck-charizard', deckVersionId: 'ver-char-1', opponentArchetypeId: 'arch-regidrago', result: 'win', environment: 'live', turnOrder: 'first', isDemo: true },
  { id: 'm-demo-19', playedAt: '2026-12-07', deckId: 'deck-charizard', deckVersionId: 'ver-char-1', opponentArchetypeId: 'arch-regidrago', result: 'loss', environment: 'live', turnOrder: 'second', isDemo: true },
  { id: 'm-demo-20', playedAt: '2026-12-05', deckId: 'deck-gardevoir', deckVersionId: 'ver-gard-1', opponentArchetypeId: 'arch-regidrago', result: 'win', environment: 'in_person', turnOrder: 'first', isDemo: true },
  { id: 'm-demo-21', playedAt: '2026-11-28', deckId: 'deck-charizard', deckVersionId: 'ver-char-1', opponentArchetypeId: 'arch-regidrago', result: 'loss', environment: 'live', turnOrder: 'second', isDemo: true },
  { id: 'm-demo-22', playedAt: '2026-11-20', deckId: 'deck-charizard', deckVersionId: 'ver-char-1', opponentArchetypeId: 'arch-regidrago', result: 'win', environment: 'live', turnOrder: 'first', isDemo: true },

  // Gardevoir ex: 4 partidas (3V - 1D - 0E -> amostra pequena)
  { id: 'm-demo-23', playedAt: '2026-12-15', deckId: 'deck-charizard', deckVersionId: 'ver-char-2', opponentArchetypeId: 'arch-gardevoir', result: 'win', environment: 'in_person', turnOrder: 'second', notes: 'Rodada 2 da liga semanal. Pidgeot ex garantiu busca constante.', isDemo: true },
  { id: 'm-demo-24', playedAt: '2026-12-11', deckId: 'deck-charizard', deckVersionId: 'ver-char-2', opponentArchetypeId: 'arch-gardevoir', result: 'win', environment: 'live', turnOrder: 'first', isDemo: true },
  { id: 'm-demo-25', playedAt: '2026-12-03', deckId: 'deck-charizard', deckVersionId: 'ver-char-1', opponentArchetypeId: 'arch-gardevoir', result: 'loss', environment: 'live', turnOrder: 'second', isDemo: true },
  { id: 'm-demo-26', playedAt: '2026-11-25', deckId: 'deck-charizard', deckVersionId: 'ver-char-1', opponentArchetypeId: 'arch-gardevoir', result: 'win', environment: 'live', turnOrder: 'first', isDemo: true },

  // Dragapult ex: 2 partidas (1V - 0D - 1E -> amostra pequena)
  { id: 'm-demo-27', playedAt: '2026-12-14', deckId: 'deck-charizard', deckVersionId: 'ver-char-2', opponentArchetypeId: 'arch-dragapult', result: 'draw', environment: 'in_person', turnOrder: 'first', notes: 'Tempo acabou no turno extra com empate em prêmios.', isDemo: true },
  { id: 'm-demo-28', playedAt: '2026-12-01', deckId: 'deck-gardevoir', deckVersionId: 'ver-gard-1', opponentArchetypeId: 'arch-dragapult', result: 'win', environment: 'in_person', turnOrder: 'second', notes: 'Munkidori devolveu dano decisivo para fechar com Scream Tail.', isDemo: true },

  // Lugia VSTAR: 1 partida (1V - 0D - 0E -> amostra pequena)
  { id: 'm-demo-29', playedAt: '2026-11-15', deckId: 'deck-charizard', deckVersionId: 'ver-char-1', opponentArchetypeId: 'arch-lugia', result: 'win', environment: 'live', turnOrder: null, isDemo: true },

  // Desconhecido: 1 partida (0V - 1D - 0E -> excluído do ranking)
  { id: 'm-demo-30', playedAt: '2026-12-09', deckId: 'deck-gardevoir', deckVersionId: 'ver-gard-1', opponentArchetypeId: 'arch-unknown', result: 'loss', environment: 'live', turnOrder: null, notes: 'Oponente concedeu tarde; lista rogue sem identificação.', isDemo: true },
];
