import { supabase } from '../lib/supabase';
import type {
  Archetype,
  CreateDeckInput,
  CreateVersionInput,
  Deck,
  DeckVersion,
  MatchEnvironment,
  MatchInput,
  MatchRecord,
  MatchResult,
  PrototypeImportData,
  TurnOrder,
  UpdateDeckInput,
  UpdateVersionInput,
} from '../types/tcg';

interface DbArchetypeRow {
  id: string;
  user_id: string | null;
  name: string;
  is_unknown: boolean;
}

interface DbDeckRow {
  id: string;
  user_id: string;
  name: string;
  archetype: string;
  created_at: string;
}

interface DbVersionRow {
  id: string;
  user_id: string;
  deck_id: string;
  name: string;
  card_list: string | null;
  change_reason: string | null;
  created_at: string;
}

interface DbMatchRow {
  id: string;
  user_id: string;
  deck_id: string;
  deck_version_id: string;
  opponent_archetype_id: string;
  played_at: string;
  result: MatchResult;
  environment: MatchEnvironment;
  turn_order: TurnOrder;
  notes: string | null;
  created_at: string;
}

function mapDeck(row: DbDeckRow): Deck {
  return {
    id: row.id,
    name: row.name,
    archetype: row.archetype,
    createdAt: row.created_at.slice(0, 10),
  };
}

function mapVersion(row: DbVersionRow): DeckVersion {
  return {
    id: row.id,
    deckId: row.deck_id,
    name: row.name,
    cardList: row.card_list ?? undefined,
    changeReason: row.change_reason ?? undefined,
    createdAt: row.created_at.slice(0, 10),
  };
}

function mapMatch(row: DbMatchRow): MatchRecord {
  return {
    id: row.id,
    playedAt: row.played_at,
    deckId: row.deck_id,
    deckVersionId: row.deck_version_id,
    opponentArchetypeId: row.opponent_archetype_id,
    result: row.result,
    environment: row.environment,
    turnOrder: row.turn_order ?? null,
    notes: row.notes ?? undefined,
    isDemo: false,
  };
}

function mapArchetype(row: DbArchetypeRow): Archetype {
  return {
    id: row.id,
    name: row.name,
    isUnknown: row.is_unknown,
  };
}

function translateDbError(error: { code?: string; message?: string }): string {
  if (error.code === '23505') {
    return 'Já existe um registro com esse mesmo nome.';
  }
  if (error.code === '23503') {
    return 'Vínculo inválido entre deck, versão ou arquétipo.';
  }
  if (error.code === '42501') {
    return 'Você não tem permissão para alterar este registro.';
  }
  return error.message || 'Erro ao se comunicar com o banco de dados.';
}

function requireClient() {
  if (!supabase) {
    throw new Error('Cliente Supabase não configurado neste ambiente.');
  }
  return supabase;
}

export async function fetchUserWorkspaceData(userId: string): Promise<{
  archetypes: Archetype[];
  decks: Deck[];
  versions: DeckVersion[];
  matches: MatchRecord[];
}> {
  const client = requireClient();

  const [archRes, decksRes, versionsRes, matchesRes] = await Promise.all([
    client
      .from('archetypes')
      .select('id, user_id, name, is_unknown')
      .order('is_unknown', { ascending: false })
      .order('name', { ascending: true }),
    client
      .from('decks')
      .select('id, user_id, name, archetype, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
    client
      .from('deck_versions')
      .select('id, user_id, deck_id, name, card_list, change_reason, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
    client
      .from('matches')
      .select(
        'id, user_id, deck_id, deck_version_id, opponent_archetype_id, played_at, result, environment, turn_order, notes, created_at',
      )
      .eq('user_id', userId)
      .order('played_at', { ascending: false })
      .order('created_at', { ascending: false }),
  ]);

  if (archRes.error) throw new Error(translateDbError(archRes.error));
  if (decksRes.error) throw new Error(translateDbError(decksRes.error));
  if (versionsRes.error) throw new Error(translateDbError(versionsRes.error));
  if (matchesRes.error) throw new Error(translateDbError(matchesRes.error));

  return {
    archetypes: ((archRes.data ?? []) as DbArchetypeRow[]).map(mapArchetype),
    decks: ((decksRes.data ?? []) as DbDeckRow[]).map(mapDeck),
    versions: ((versionsRes.data ?? []) as DbVersionRow[]).map(mapVersion),
    matches: ((matchesRes.data ?? []) as DbMatchRow[]).map(mapMatch),
  };
}

export async function createDeckWithVersion(
  userId: string,
  input: CreateDeckInput,
): Promise<{ deck: Deck; version: DeckVersion }> {
  const client = requireClient();

  const { data: deckData, error: deckError } = await client
    .from('decks')
    .insert({
      user_id: userId,
      name: input.name.trim(),
      archetype: input.archetype.trim(),
    })
    .select('id, user_id, name, archetype, created_at')
    .single();

  if (deckError || !deckData) {
    throw new Error(translateDbError(deckError ?? {}));
  }

  const { data: versionData, error: versionError } = await client
    .from('deck_versions')
    .insert({
      user_id: userId,
      deck_id: deckData.id,
      name: input.initialVersionName.trim(),
      card_list: input.cardList?.trim() || null,
      change_reason: input.changeReason?.trim() || null,
    })
    .select('id, user_id, deck_id, name, card_list, change_reason, created_at')
    .single();

  if (versionError || !versionData) {
    await client.from('decks').delete().eq('id', deckData.id).eq('user_id', userId);
    throw new Error(translateDbError(versionError ?? {}));
  }

  return {
    deck: mapDeck(deckData as DbDeckRow),
    version: mapVersion(versionData as DbVersionRow),
  };
}

export async function createDeckVersion(
  userId: string,
  input: CreateVersionInput,
): Promise<DeckVersion> {
  const client = requireClient();

  const { data, error } = await client
    .from('deck_versions')
    .insert({
      user_id: userId,
      deck_id: input.deckId,
      name: input.name.trim(),
      card_list: input.cardList?.trim() || null,
      change_reason: input.changeReason?.trim() || null,
    })
    .select('id, user_id, deck_id, name, card_list, change_reason, created_at')
    .single();

  if (error || !data) {
    throw new Error(translateDbError(error ?? {}));
  }

  return mapVersion(data as DbVersionRow);
}

export async function updateDeck(
  userId: string,
  deckId: string,
  input: UpdateDeckInput,
): Promise<Deck> {
  const client = requireClient();

  const { data, error } = await client
    .from('decks')
    .update({
      name: input.name.trim(),
      archetype: input.archetype.trim(),
    })
    .eq('id', deckId)
    .eq('user_id', userId)
    .select('id, user_id, name, archetype, created_at')
    .single();

  if (error || !data) {
    throw new Error(translateDbError(error ?? {}));
  }

  return mapDeck(data as DbDeckRow);
}

export async function deleteDeck(
  userId: string,
  deckId: string,
  deleteLinkedMatches = false,
): Promise<void> {
  const client = requireClient();

  if (deleteLinkedMatches) {
    const { error: matchError } = await client
      .from('matches')
      .delete()
      .eq('deck_id', deckId)
      .eq('user_id', userId);

    if (matchError) {
      throw new Error(translateDbError(matchError));
    }
  }

  const { error } = await client
    .from('decks')
    .delete()
    .eq('id', deckId)
    .eq('user_id', userId);

  if (error) {
    if (error.code === '23503') {
      throw new Error(
        'Este deck possui partidas vinculadas no histórico. Marque a opção para remover as partidas junto ou exclua-as antes.',
      );
    }
    throw new Error(translateDbError(error));
  }
}

export async function updateDeckVersion(
  userId: string,
  versionId: string,
  input: UpdateVersionInput,
): Promise<DeckVersion> {
  const client = requireClient();

  const { data, error } = await client
    .from('deck_versions')
    .update({
      name: input.name.trim(),
      card_list: input.cardList?.trim() || null,
      change_reason: input.changeReason?.trim() || null,
    })
    .eq('id', versionId)
    .eq('user_id', userId)
    .select('id, user_id, deck_id, name, card_list, change_reason, created_at')
    .single();

  if (error || !data) {
    throw new Error(translateDbError(error ?? {}));
  }

  return mapVersion(data as DbVersionRow);
}

export async function deleteDeckVersion(
  userId: string,
  versionId: string,
): Promise<void> {
  const client = requireClient();

  const { error } = await client
    .from('deck_versions')
    .delete()
    .eq('id', versionId)
    .eq('user_id', userId);

  if (error) {
    if (error.code === '23503') {
      throw new Error(
        'Esta versão possui partidas vinculadas no histórico e não pode ser excluída.',
      );
    }
    throw new Error(translateDbError(error));
  }
}

export async function createArchetype(
  userId: string,
  name: string,
): Promise<Archetype> {
  const client = requireClient();
  const normalized = name.trim();

  if (!normalized) {
    throw new Error('Informe o nome do arquétipo.');
  }

  const { data, error } = await client
    .from('archetypes')
    .insert({
      user_id: userId,
      name: normalized,
      is_unknown: false,
    })
    .select('id, user_id, name, is_unknown')
    .single();

  if (error || !data) {
    throw new Error(translateDbError(error ?? {}));
  }

  return mapArchetype(data as DbArchetypeRow);
}

export async function createMatch(
  userId: string,
  input: MatchInput,
): Promise<MatchRecord> {
  const client = requireClient();

  const { data, error } = await client
    .from('matches')
    .insert({
      user_id: userId,
      deck_id: input.deckId,
      deck_version_id: input.deckVersionId,
      opponent_archetype_id: input.opponentArchetypeId,
      played_at: input.playedAt,
      result: input.result,
      environment: input.environment,
      turn_order: input.turnOrder,
      notes: input.notes?.trim() || null,
    })
    .select(
      'id, user_id, deck_id, deck_version_id, opponent_archetype_id, played_at, result, environment, turn_order, notes, created_at',
    )
    .single();

  if (error || !data) {
    throw new Error(translateDbError(error ?? {}));
  }

  return mapMatch(data as DbMatchRow);
}

export async function updateMatch(
  userId: string,
  matchId: string,
  input: MatchInput,
): Promise<MatchRecord> {
  const client = requireClient();

  const { data, error } = await client
    .from('matches')
    .update({
      deck_id: input.deckId,
      deck_version_id: input.deckVersionId,
      opponent_archetype_id: input.opponentArchetypeId,
      played_at: input.playedAt,
      result: input.result,
      environment: input.environment,
      turn_order: input.turnOrder,
      notes: input.notes?.trim() || null,
    })
    .eq('id', matchId)
    .eq('user_id', userId)
    .select(
      'id, user_id, deck_id, deck_version_id, opponent_archetype_id, played_at, result, environment, turn_order, notes, created_at',
    )
    .single();

  if (error || !data) {
    throw new Error(translateDbError(error ?? {}));
  }

  return mapMatch(data as DbMatchRow);
}

export async function deleteMatch(
  userId: string,
  matchId: string,
): Promise<void> {
  const client = requireClient();

  const { error } = await client
    .from('matches')
    .delete()
    .eq('id', matchId)
    .eq('user_id', userId);

  if (error) {
    throw new Error(translateDbError(error));
  }
}

export async function importPrototypeToAccount(
  userId: string,
  data: PrototypeImportData,
  existingArchetypes: Archetype[],
): Promise<{ importedDecks: number; importedVersions: number; importedMatches: number }> {
  const archetypeByName = new Map(
    existingArchetypes.map((a) => [a.name.trim().toLowerCase(), a]),
  );
  const unknownArchetype =
    existingArchetypes.find((a) => a.isUnknown) ?? existingArchetypes[0];

  const legacyDeckIdToReal = new Map<string, string>();
  const legacyVersionIdToReal = new Map<string, { deckId: string; versionId: string }>();

  let importedDecks = 0;
  let importedVersions = 0;
  let importedMatches = 0;

  for (const protoDeck of data.decks) {
    const versions =
      protoDeck.versions.length > 0
        ? protoDeck.versions
        : [{ legacyId: `${protoDeck.legacyId}-v1`, name: 'v1.0 Importada' }];

    const [firstVersion, ...otherVersions] = versions;
    const created = await createDeckWithVersion(userId, {
      name: protoDeck.name,
      archetype: protoDeck.archetype || protoDeck.name,
      initialVersionName: firstVersion.name,
      cardList: firstVersion.cardList,
      changeReason: firstVersion.changeReason,
    });

    importedDecks += 1;
    importedVersions += 1;
    legacyDeckIdToReal.set(protoDeck.legacyId, created.deck.id);
    legacyVersionIdToReal.set(firstVersion.legacyId, {
      deckId: created.deck.id,
      versionId: created.version.id,
    });

    for (const extraVer of otherVersions) {
      const savedVer = await createDeckVersion(userId, {
        deckId: created.deck.id,
        name: extraVer.name,
        cardList: extraVer.cardList,
        changeReason: extraVer.changeReason,
      });
      importedVersions += 1;
      legacyVersionIdToReal.set(extraVer.legacyId, {
        deckId: created.deck.id,
        versionId: savedVer.id,
      });
    }
  }

  for (const protoMatch of data.matches) {
    let target = protoMatch.versionLegacyId
      ? legacyVersionIdToReal.get(protoMatch.versionLegacyId)
      : undefined;

    if (!target && protoMatch.deckLegacyId) {
      const mappedDeckId = legacyDeckIdToReal.get(protoMatch.deckLegacyId);
      if (mappedDeckId) {
        const firstForDeck = Array.from(legacyVersionIdToReal.values()).find(
          (v) => v.deckId === mappedDeckId,
        );
        target = firstForDeck;
      }
    }

    if (!target) {
      continue;
    }

    const archKey = protoMatch.opponentArchetypeName.trim().toLowerCase();
    let archetype = archetypeByName.get(archKey);
    if (!archetype && archKey && archKey !== 'desconhecido') {
      try {
        archetype = await createArchetype(
          userId,
          protoMatch.opponentArchetypeName.trim(),
        );
        archetypeByName.set(archKey, archetype);
      } catch {
        archetype = unknownArchetype;
      }
    }
    if (!archetype) {
      archetype = unknownArchetype;
    }
    if (!archetype) {
      continue;
    }

    await createMatch(userId, {
      playedAt: protoMatch.playedAt,
      deckId: target.deckId,
      deckVersionId: target.versionId,
      opponentArchetypeId: archetype.id,
      result: protoMatch.result,
      environment: protoMatch.environment,
      turnOrder: protoMatch.turnOrder,
      notes: protoMatch.notes,
    });
    importedMatches += 1;
  }

  return { importedDecks, importedVersions, importedMatches };
}
