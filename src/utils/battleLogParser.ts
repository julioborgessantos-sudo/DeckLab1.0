import type {
  Archetype,
  BattleLogAction,
  BattleLogActionType,
  BattleLogPlayerStats,
  BattleLogTurn,
  Deck,
  MatchResult,
  ParsedBattleLog,
  TurnOrder,
} from '../types/tcg';

interface InternalPlayerAcc {
  name: string;
  pokemonScores: Map<string, number>;
  cardsSeen: Set<string>;
  prizesTaken: number;
  kosScored: number;
  mulligans: number;
  turnsPlayed: number;
  wentFirst: boolean;
  wonCoinFlip: boolean;
  revealedHandDraws: number;
}

function getOrCreatePlayer(
  map: Map<string, InternalPlayerAcc>,
  name: string,
): InternalPlayerAcc {
  const trimmed = name.trim();
  const existing = map.get(trimmed);
  if (existing) return existing;
  const created: InternalPlayerAcc = {
    name: trimmed,
    pokemonScores: new Map(),
    cardsSeen: new Set(),
    prizesTaken: 0,
    kosScored: 0,
    mulligans: 0,
    turnsPlayed: 0,
    wentFirst: false,
    wonCoinFlip: false,
    revealedHandDraws: 0,
  };
  map.set(trimmed, created);
  return created;
}

function bumpPokemon(
  acc: InternalPlayerAcc,
  pokemonName: string,
  weight: number,
) {
  const clean = pokemonName.trim();
  if (!clean || clean.length < 2) return;
  if (/^(uma carta|a card|cartas?|\d+)/i.test(clean)) return;

  let bonus = 0;
  if (/\b(?:Mega|ex|VSTAR|VMAX|GX|V)\b/.test(clean)) {
    bonus += 3;
  }
  acc.pokemonScores.set(
    clean,
    (acc.pokemonScores.get(clean) ?? 0) + weight + bonus,
  );
  acc.cardsSeen.add(clean);
}

function addCardSeen(acc: InternalPlayerAcc, cardName: string) {
  const clean = cardName.trim();
  if (!clean || clean.length < 2) return;
  if (
    /^(uma carta|a card|\d+\s+cartas?|\d+\s+cards?)$/i.test(clean) ||
    clean.includes('pontos de dano') ||
    clean.includes('damage')
  ) {
    return;
  }
  acc.cardsSeen.add(clean);
}

function inferPrimaryArchetype(acc: InternalPlayerAcc): {
  inferredArchetype: string;
  mainPokemon: string[];
} {
  const ranked = Array.from(acc.pokemonScores.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([name]) => name);

  const mainPokemon = ranked.slice(0, 4);
  if (ranked.length === 0) {
    return { inferredArchetype: 'Desconhecido', mainPokemon: [] };
  }

  // Prefere Pokémon com "Mega", "ex", "VSTAR" ou "VMAX" quando houver empate próximo
  const featured =
    ranked.find((p) => /\b(?:Mega|ex|VSTAR|VMAX|GX)\b/.test(p)) ?? ranked[0];

  return {
    inferredArchetype: featured,
    mainPokemon,
  };
}

function classifyActionType(line: string): BattleLogActionType {
  const lower = line.toLowerCase();
  if (lower.includes('venceu.') || lower.includes('wins.')) return 'win';
  if (lower.includes('nocauteado') || lower.includes('knocked out')) {
    return 'knockout';
  }
  if (
    lower.includes('carta de prêmio') ||
    lower.includes('cartas de prêmio') ||
    lower.includes('prize card')
  ) {
    return 'prize';
  }
  if (
    lower.includes('pontos de dano') ||
    lower.includes('damage to') ||
    lower.includes('for ') && lower.includes(' damage')
  ) {
    return 'attack';
  }
  if (lower.includes('evoluiu') || lower.includes('evolved')) return 'evolve';
  if (lower.includes('ligou') || lower.includes('attached')) return 'energy';
  if (lower.includes('como estádio') || lower.includes('to the stadium')) {
    return 'stadium';
  }
  if (lower.includes('recuou') || lower.includes('retreated')) return 'retreat';
  if (lower.includes('foi trocado por') || lower.includes('was switched')) {
    return 'switch';
  }
  if (lower.includes('usou')) return 'ability';
  if (lower.includes('used')) return 'ability';
  if (lower.includes('comprou') || lower.includes('drew')) return 'draw';
  if (lower.includes('jogou') || lower.includes('played')) return 'play';
  return 'other';
}

export function parseBattleLog(rawText: string): ParsedBattleLog {
  const lines = rawText
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/\t/g, '  '));

  const isEnglish = lines.some(
    (l) =>
      /^Setup$/i.test(l.trim()) ||
      /^[A-Za-z0-9_.-]+(?:'s|s') Turn$/i.test(l.trim()) ||
      /\bwins\.$/i.test(l.trim()),
  );

  const playersMap = new Map<string, InternalPlayerAcc>();
  const turns: BattleLogTurn[] = [];

  let currentTurn: BattleLogTurn | null = null;
  let lastAction: BattleLogAction | null = null;
  let turnCounter = 0;
  let coinFlipWinner: string | null = null;
  let firstPlayer: string | null = null;
  let winner: string | null = null;
  let winReason: string | null = null;
  let insideDamageBreakdown = false;
  let lastDeckActionPlayer: string | null = null;

  const ensureTurn = (
    label: string,
    player: string | null,
    opts: { isSetup?: boolean; isCheckup?: boolean } = {},
  ) => {
    const t: BattleLogTurn = {
      index: turns.length,
      label,
      player,
      isSetup: Boolean(opts.isSetup),
      isCheckup: Boolean(opts.isCheckup),
      actions: [],
      koCount: 0,
      prizesTaken: 0,
    };
    turns.push(t);
    currentTurn = t;
    lastAction = null;
    insideDamageBreakdown = false;
    return t;
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      insideDamageBreakdown = false;
      continue;
    }

    // Cabeçalhos de seção
    if (/^(?:Preparação|Setup)$/i.test(trimmed)) {
      currentTurn = ensureTurn(trimmed, null, { isSetup: true });
      continue;
    }

    if (/^(?:Checape Pokémon|Pokémon Checkup)$/i.test(trimmed)) {
      currentTurn = ensureTurn(trimmed, null, { isCheckup: true });
      continue;
    }

    const ptTurnMatch = trimmed.match(/^Turno de (.+)$/i);
    if (ptTurnMatch) {
      const playerName = ptTurnMatch[1].trim();
      const acc = getOrCreatePlayer(playersMap, playerName);
      acc.turnsPlayed += 1;
      turnCounter += 1;
      currentTurn = ensureTurn(`Turno ${turnCounter} · ${playerName}`, playerName);
      continue;
    }

    const enTurnMatch = trimmed.match(/^(.+?)(?:'s|s') Turn$/i);
    if (enTurnMatch) {
      const playerName = enTurnMatch[1].trim();
      const acc = getOrCreatePlayer(playersMap, playerName);
      acc.turnsPlayed += 1;
      turnCounter += 1;
      currentTurn = ensureTurn(`Turno ${turnCounter} · ${playerName}`, playerName);
      continue;
    }

    // Sub-itens detalhados (- ... ou • ...)
    const isSubBullet =
      trimmed.startsWith('- ') ||
      trimmed.startsWith('•') ||
      rawLine.startsWith('   •');

    if (isSubBullet) {
      const cleanSub = trimmed.replace(/^[-•]\s*/, '').trim();
      const activeTurn: BattleLogTurn =
        currentTurn ?? ensureTurn('Preparação', null, { isSetup: true });
      currentTurn = activeTurn;

      if (!lastAction) {
        lastAction = {
          text: cleanSub,
          details: [],
          type: 'other',
          actor: activeTurn.player ?? undefined,
        };
        activeTurn.actions.push(lastAction);
      } else {
        lastAction.details.push(cleanSub);
      }

      if (/^(?:Análise dos danos|Damage Breakdown):/i.test(cleanSub)) {
        insideDamageBreakdown = true;
        continue;
      }

      if (insideDamageBreakdown && trimmed.startsWith('•')) {
        // Ex.: "• Suplemento Premium Pro (Item): 30 pontos de dano"
        const itemMatch = cleanSub.match(/^(.+?)\s*\([^)]+\):/);
        if (itemMatch && currentTurn?.player) {
          addCardSeen(getOrCreatePlayer(playersMap, currentTurn.player), itemMatch[1]);
        }
        continue;
      }

      // Lista de cartas reveladas ("• Carta A, Carta B, ...")
      if (
        (trimmed.startsWith('•') || rawLine.startsWith('   •')) &&
        !cleanSub.includes(':')
      ) {
        const targetPlayer = lastDeckActionPlayer ?? currentTurn?.player;
        if (targetPlayer) {
          const acc = getOrCreatePlayer(playersMap, targetPlayer);
          acc.revealedHandDraws += 1;
          for (const card of cleanSub.split(',')) {
            addCardSeen(acc, card);
          }
        }
        continue;
      }

      // Sub-ações de compra/descarte/ligação com "- Nome"
      const subPlayerDraw = cleanSub.match(/^(.+?)\s+(?:comprou|drew)\s+(.+)\.$/i);
      if (subPlayerDraw) {
        const pName = subPlayerDraw[1].trim();
        const card = subPlayerDraw[2].trim();
        lastDeckActionPlayer = pName;
        const acc = getOrCreatePlayer(playersMap, pName);
        if (!/^(?:uma carta|a card|\d+\s+cartas?|\d+\s+cards?)/i.test(card)) {
          addCardSeen(acc, card);
          acc.revealedHandDraws += 1;
        }
      }

      const subDiscard = cleanSub.match(
        /^(.+?)\s+(?:descartou|discarded)\s+(.+)\.$/i,
      );
      if (subDiscard) {
        const prefix = subDiscard[1].trim();
        const card = subDiscard[2].trim();
        if (!/^\d+\s+(?:cartas?|cards?)\s+foram/i.test(prefix)) {
          lastDeckActionPlayer = prefix;
          const acc = getOrCreatePlayer(playersMap, prefix);
          if (!/^\d+\s+cartas?/i.test(card) && !/^\d+\s+cards?/i.test(card)) {
            addCardSeen(acc, card);
          }
        }
      }

      const subPokemonDiscardPt = cleanSub.match(
        /^\d+\s+cartas?\s+foram descartadas de\s+.+?\s+de\s+(.+)\.$/i,
      );
      if (subPokemonDiscardPt) {
        lastDeckActionPlayer = subPokemonDiscardPt[1].trim();
      }

      const subPokemonDiscardEn = cleanSub.match(
        /^\d+\s+cards?\s+(?:were|was) discarded from\s+(.+?)'s\s+/i,
      );
      if (subPokemonDiscardEn) {
        lastDeckActionPlayer = subPokemonDiscardEn[1].trim();
      }

      const subShuffle = cleanSub.match(
        /^(.+?)\s+(?:embaralhou|shuffled)\s+/i,
      );
      if (subShuffle) {
        lastDeckActionPlayer = subShuffle[1].trim();
      }

      const subAttach = cleanSub.match(
        /^(.+?)\s+(?:ligou|attached)\s+(.+?)\s+(?:a|to)\s+(.+?)\s+(?:no|na|to|on)\s+/i,
      );
      if (subAttach) {
        const acc = getOrCreatePlayer(playersMap, subAttach[1]);
        addCardSeen(acc, subAttach[2]);
        bumpPokemon(acc, subAttach[3], 1);
      }

      const subDrawnCount = cleanSub.match(
        /^Cartas reveladas de compras de nova mão inicial:\s*\d+/i,
      );
      if (subDrawnCount && lastDeckActionPlayer) {
        getOrCreatePlayer(playersMap, lastDeckActionPlayer).revealedHandDraws += 1;
      }

      continue;
    }

    // Linha principal de ação
    insideDamageBreakdown = false;
    const activeTurn: BattleLogTurn =
      currentTurn ?? ensureTurn('Preparação', null, { isSetup: true });
    currentTurn = activeTurn;

    const actionType = classifyActionType(trimmed);
    const action: BattleLogAction = {
      text: trimmed,
      details: [],
      type: actionType,
      actor: activeTurn.player ?? undefined,
    };

    // Vitória
    const winMatchPt = trimmed.match(
      /^(?:O oponente se rendeu\.\s+|Todas as cartas de Prêmio foram compradas\.\s+)?(.+?)\s+venceu\.$/i,
    );
    const winMatchEn = trimmed.match(
      /^(?:Opponent conceded\.\s+|All Prize cards taken\.\s+)?(.+?)\s+wins\.$/i,
    );
    const winMatch = winMatchPt ?? winMatchEn;
    if (winMatch) {
      winner = winMatch[1].trim();
      getOrCreatePlayer(playersMap, winner);
      if (/rendeu|conceded/i.test(trimmed)) {
        winReason = 'Oponente se rendeu';
      } else if (/Prêmio|Prize/i.test(trimmed)) {
        winReason = 'Todas as cartas de Prêmio foram compradas';
      } else {
        winReason = trimmed;
      }
      action.type = 'win';
      action.actor = winner;
      currentTurn!.actions.push(action);
      lastAction = action;
      continue;
    }

    // Moeda e escolha de ordem
    const coinMatch = trimmed.match(
      /^(.+?)\s+(?:venceu a jogada de moeda|won the coin flip)\./i,
    );
    if (coinMatch) {
      const acc = getOrCreatePlayer(playersMap, coinMatch[1]);
      acc.wonCoinFlip = true;
      coinFlipWinner = acc.name;
      action.actor = acc.name;
    }

    const firstMatch = trimmed.match(
      /^(.+?)\s+(?:decidiu jogar primeiro|decided to go first)\./i,
    );
    if (firstMatch) {
      const acc = getOrCreatePlayer(playersMap, firstMatch[1]);
      acc.wentFirst = true;
      firstPlayer = acc.name;
      action.actor = acc.name;
    }

    const secondMatch = trimmed.match(
      /^(.+?)\s+(?:decidiu jogar segundo|decided to go second)\./i,
    );
    if (secondMatch) {
      const chooser = getOrCreatePlayer(playersMap, secondMatch[1]);
      action.actor = chooser.name;
      // Quem não escolheu ir segundo vai primeiro (resolvido depois se necessário)
    }

    // Mulligan
    const mulliganMatch = trimmed.match(
      /^(.+?)\s+(?:comprou uma nova mão|took a mulligan)\./i,
    );
    if (mulliganMatch) {
      const acc = getOrCreatePlayer(playersMap, mulliganMatch[1]);
      acc.mulligans += 1;
      lastDeckActionPlayer = acc.name;
      action.actor = acc.name;
    }

    // Compra direta ("Oddishtuff comprou Dunsparce." ou "Oddishtuff comprou 7 cartas...")
    const drawMatch = trimmed.match(/^(.+?)\s+(?:comprou|drew)\s+(.+)\.$/i);
    if (drawMatch && !trimmed.includes('nova mão') && !trimmed.includes('mulligan')) {
      const pName = drawMatch[1].trim();
      const card = drawMatch[2].trim();
      lastDeckActionPlayer = pName;
      const acc = getOrCreatePlayer(playersMap, pName);
      action.actor = acc.name;
      if (
        !/^(?:uma carta|a card|\d+\s+cartas?|\d+\s+cards?|mais\s+\d+)/i.test(
          card,
        )
      ) {
        addCardSeen(acc, card);
        acc.revealedHandDraws += 1;
      }
    }

    // Carta de Prêmio adicionada com nome revelado ("Determinação da Lílian foi adicionada à mão de Oddishtuff.")
    const prizeAddedMatch = trimmed.match(
      /^(.+?)\s+foi adicionada à mão de\s+(.+)\.$/i,
    );
    if (prizeAddedMatch) {
      const card = prizeAddedMatch[1].trim();
      const pName = prizeAddedMatch[2].trim();
      const acc = getOrCreatePlayer(playersMap, pName);
      if (!/^(?:Uma carta|A card)$/i.test(card)) {
        addCardSeen(acc, card);
        acc.revealedHandDraws += 1;
      }
      action.actor = acc.name;
    }

    // Pegou prêmio
    const prizeTakenMatch = trimmed.match(
      /^(.+?)\s+(?:pegou|took)\s+(uma|\d+|a)\s+(?:carta de Prêmio|cartas de Prêmio|Prize cards?)\./i,
    );
    if (prizeTakenMatch) {
      const acc = getOrCreatePlayer(playersMap, prizeTakenMatch[1]);
      const qtyRaw = prizeTakenMatch[2].toLowerCase();
      const qty =
        qtyRaw === 'uma' || qtyRaw === 'a' ? 1 : Number.parseInt(qtyRaw, 10) || 1;
      acc.prizesTaken += qty;
      currentTurn!.prizesTaken += qty;
      action.prizesTaken = qty;
      action.actor = acc.name;
    }

    // Nocaute
    const koMatchPt = trimmed.match(
      /^(.+?)\s+de\s+(.+?)\s+foi Nocauteado!/i,
    );
    const koMatchEn = trimmed.match(
      /^(.+?)'s\s+(.+?)\s+was Knocked Out!/i,
    );
    const koVictim = koMatchPt
      ? koMatchPt[2].trim()
      : koMatchEn
        ? koMatchEn[1].trim()
        : null;
    if (koVictim) {
      getOrCreatePlayer(playersMap, koVictim);
      lastDeckActionPlayer = koVictim;
      activeTurn.koCount += 1;
      // Quem pontuou o nocaute é o jogador do turno ou o outro jogador
      const scorerName =
        activeTurn.player && activeTurn.player !== koVictim
          ? activeTurn.player
          : Array.from(playersMap.keys()).find((p) => p !== koVictim);
      if (scorerName) {
        getOrCreatePlayer(playersMap, scorerName).kosScored += 1;
      }
    }

    // Ataque com dano
    const attackPt = trimmed.match(
      /^(.+?)\s+de\s+(.+?)\s+usou\s+(.+?)\s+em\s+(.+?)\s+de\s+(.+?)\s+para causar\s+(\d+)\s+pontos de dano\.$/i,
    );
    const attackEn = trimmed.match(
      /^(.+?)'s\s+(.+?)\s+used\s+(.+?)\s+on\s+(.+?)'s\s+(.+?)\s+for\s+(\d+)\s+damage\.$/i,
    );
    if (attackPt) {
      const attackerPokemon = attackPt[1].trim();
      const attackerPlayer = attackPt[2].trim();
      const defenderPokemon = attackPt[4].trim();
      const defenderPlayer = attackPt[5].trim();
      const dmg = Number.parseInt(attackPt[6], 10);
      bumpPokemon(getOrCreatePlayer(playersMap, attackerPlayer), attackerPokemon, 5);
      bumpPokemon(getOrCreatePlayer(playersMap, defenderPlayer), defenderPokemon, 2);
      action.damage = Number.isNaN(dmg) ? undefined : dmg;
      action.actor = attackerPlayer;
    } else if (attackEn) {
      const attackerPlayer = attackEn[1].trim();
      const attackerPokemon = attackEn[2].trim();
      const defenderPlayer = attackEn[4].trim();
      const defenderPokemon = attackEn[5].trim();
      const dmg = Number.parseInt(attackEn[6], 10);
      bumpPokemon(getOrCreatePlayer(playersMap, attackerPlayer), attackerPokemon, 5);
      bumpPokemon(getOrCreatePlayer(playersMap, defenderPlayer), defenderPokemon, 2);
      action.damage = Number.isNaN(dmg) ? undefined : dmg;
      action.actor = attackerPlayer;
    } else {
      // Habilidade / ataque sem alvo
      const abilityPt = trimmed.match(/^(.+?)\s+de\s+(.+?)\s+usou\s+(.+)\.$/i);
      const abilityEn = trimmed.match(/^(.+?)'s\s+(.+?)\s+used\s+(.+)\.$/i);
      if (abilityPt) {
        const poke = abilityPt[1].trim();
        const player = abilityPt[2].trim();
        bumpPokemon(getOrCreatePlayer(playersMap, player), poke, 2);
        action.actor = player;
      } else if (abilityEn) {
        const player = abilityEn[1].trim();
        const poke = abilityEn[2].trim();
        bumpPokemon(getOrCreatePlayer(playersMap, player), poke, 2);
        action.actor = player;
      }
    }

    // Evolução
    const evolveMatch = trimmed.match(
      /^(.+?)\s+(?:evoluiu|evolved)\s+(.+?)\s+(?:para|to)\s+(.+?)\s+(?:no|na|to|in|on)\s+/i,
    );
    if (evolveMatch) {
      const acc = getOrCreatePlayer(playersMap, evolveMatch[1]);
      bumpPokemon(acc, evolveMatch[2], 1);
      bumpPokemon(acc, evolveMatch[3], 4);
      action.actor = acc.name;
    }

    // Ligou energia ou ferramenta
    const attachMatch = trimmed.match(
      /^(.+?)\s+(?:ligou|attached)\s+(.+?)\s+(?:a|to)\s+(.+?)\s+(?:no|na|in|on)\s+/i,
    );
    if (attachMatch) {
      const acc = getOrCreatePlayer(playersMap, attachMatch[1]);
      addCardSeen(acc, attachMatch[2]);
      bumpPokemon(acc, attachMatch[3], 1);
      action.actor = acc.name;
    }

    // Jogou Pokémon / Treinador / Estádio
    const playTargetMatch = trimmed.match(
      /^(.+?)\s+(?:jogou|played)\s+(.+?)\s+(?:no Campo Ativo|no Banco|como Estádio|to the Active Spot|to the Bench|to the Stadium)\.?$/i,
    );
    if (playTargetMatch) {
      const pName = playTargetMatch[1].trim();
      const card = playTargetMatch[2].trim();
      const acc = getOrCreatePlayer(playersMap, pName);
      lastDeckActionPlayer = acc.name;
      action.actor = acc.name;
      if (/Estádio|Stadium/i.test(trimmed)) {
        addCardSeen(acc, card);
      } else {
        bumpPokemon(acc, card, 2);
      }
    } else {
      const playTrainerMatch = trimmed.match(/^(.+?)\s+(?:jogou|played)\s+(.+)\.$/i);
      if (playTrainerMatch) {
        const pName = playTrainerMatch[1].trim();
        const card = playTrainerMatch[2].trim();
        const acc = getOrCreatePlayer(playersMap, pName);
        lastDeckActionPlayer = acc.name;
        action.actor = acc.name;
        addCardSeen(acc, card);
      }
    }

    currentTurn!.actions.push(action);
    lastAction = action;
  }

  const players = Array.from(playersMap.keys());
  if (!firstPlayer && players.length === 2) {
    // Se alguém escolheu ir segundo, o outro jogador foi primeiro
    const secondChooserLine = lines.find((l) =>
      /(?:decidiu jogar segundo|decided to go second)\./i.test(l),
    );
    if (secondChooserLine) {
      const m = secondChooserLine
        .trim()
        .match(/^(.+?)\s+(?:decidiu jogar segundo|decided to go second)\./i);
      const secondChooser = m?.[1]?.trim();
      const other = players.find((p) => p !== secondChooser) ?? null;
      if (other) {
        firstPlayer = other;
        getOrCreatePlayer(playersMap, other).wentFirst = true;
      }
    }
  }

  const playerStats: Record<string, BattleLogPlayerStats> = {};
  for (const [name, acc] of playersMap.entries()) {
    const { inferredArchetype, mainPokemon } = inferPrimaryArchetype(acc);
    playerStats[name] = {
      name,
      inferredArchetype,
      mainPokemon,
      cardsSeen: Array.from(acc.cardsSeen),
      prizesTaken: acc.prizesTaken,
      kosScored: acc.kosScored,
      mulligans: acc.mulligans,
      turnsPlayed: acc.turnsPlayed,
      wentFirst: acc.wentFirst,
      wonCoinFlip: acc.wonCoinFlip,
      revealedHandDraws: acc.revealedHandDraws,
    };
  }

  // O jogador dono do log no TCG Live é quem tem a mão/compras reveladas
  let detectedSelfPlayer: string | null = null;
  if (players.length > 0) {
    const sortedByRevealed = [...players].sort(
      (a, b) =>
        (playerStats[b]?.revealedHandDraws ?? 0) -
        (playerStats[a]?.revealedHandDraws ?? 0),
    );
    if ((playerStats[sortedByRevealed[0]]?.revealedHandDraws ?? 0) > 0) {
      detectedSelfPlayer = sortedByRevealed[0];
    } else {
      detectedSelfPlayer = players[0];
    }
  }

  const detectedOpponentPlayer =
    players.find((p) => p !== detectedSelfPlayer) ?? null;

  return {
    valid: players.length >= 2 && turns.length > 0,
    language: isEnglish ? 'en' : 'pt',
    players,
    detectedSelfPlayer,
    detectedOpponentPlayer,
    coinFlipWinner,
    firstPlayer,
    winner,
    winReason,
    totalTurns: turnCounter,
    turns,
    playerStats,
  };
}

export function deriveMatchFieldsFromLog(
  parsed: ParsedBattleLog,
  selfPlayerName: string | null,
  decks: Deck[],
  archetypes: Archetype[],
): {
  result: MatchResult | null;
  turnOrder: TurnOrder;
  selfArchetypeName: string | null;
  opponentArchetypeName: string | null;
  matchedDeckId: string | null;
  matchedOpponentArchetypeId: string | null;
} {
  if (!parsed.valid || !selfPlayerName) {
    return {
      result: null,
      turnOrder: null,
      selfArchetypeName: null,
      opponentArchetypeName: null,
      matchedDeckId: null,
      matchedOpponentArchetypeId: null,
    };
  }

  const opponentPlayerName =
    parsed.players.find((p) => p !== selfPlayerName) ?? null;
  const selfStats = parsed.playerStats[selfPlayerName];
  const oppStats = opponentPlayerName
    ? parsed.playerStats[opponentPlayerName]
    : undefined;

  let result: MatchResult | null = null;
  if (parsed.winner) {
    result = parsed.winner === selfPlayerName ? 'win' : 'loss';
  }

  let turnOrder: TurnOrder = null;
  if (parsed.firstPlayer) {
    turnOrder = parsed.firstPlayer === selfPlayerName ? 'first' : 'second';
  }

  const selfArchetypeName = selfStats?.inferredArchetype ?? null;
  const opponentArchetypeName = oppStats?.inferredArchetype ?? null;

  // Tenta encontrar deck do jogador compatível com o arquétipo inferido
  let matchedDeckId: string | null = null;
  if (selfArchetypeName) {
    const cleanSelf = normalizeArchetypeForMatch(selfArchetypeName);
    const foundDeck = decks.find((d) => {
      const nDeck = normalizeArchetypeForMatch(d.name);
      const nArch = normalizeArchetypeForMatch(d.archetype);
      return (
        nDeck.includes(cleanSelf) ||
        cleanSelf.includes(nDeck) ||
        nArch.includes(cleanSelf) ||
        cleanSelf.includes(nArch)
      );
    });
    if (foundDeck) {
      matchedDeckId = foundDeck.id;
    }
  }

  // Tenta encontrar arquétipo adversário no catálogo
  let matchedOpponentArchetypeId: string | null = null;
  if (opponentArchetypeName && opponentArchetypeName !== 'Desconhecido') {
    const cleanOpp = normalizeArchetypeForMatch(opponentArchetypeName);
    const foundArch = archetypes.find((a) => {
      if (a.isUnknown) return false;
      const n = normalizeArchetypeForMatch(a.name);
      return n === cleanOpp || n.includes(cleanOpp) || cleanOpp.includes(n);
    });
    if (foundArch) {
      matchedOpponentArchetypeId = foundArch.id;
    }
  }

  return {
    result,
    turnOrder,
    selfArchetypeName,
    opponentArchetypeName,
    matchedDeckId,
    matchedOpponentArchetypeId,
  };
}

function normalizeArchetypeForMatch(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(?:do\s+n|n's|da\s+lilian|lillie's|do\s+hop|hop's|ex|vstar|vmax)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
