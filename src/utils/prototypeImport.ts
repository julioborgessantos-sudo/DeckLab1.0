import type {
  MatchEnvironment,
  MatchResult,
  PrototypeImportData,
  TurnOrder,
} from '../types/tcg';

const KNOWN_STORAGE_KEYS = [
  'deck_lab_data',
  'decklab_data',
  'deck_lab_state',
  'decklab_state',
  'deck_lab_decks',
  'deck_lab_matches',
];

function normalizeResult(raw: unknown): MatchResult {
  const val = String(raw ?? '').toLowerCase();
  if (val === 'win' || val === 'vitória' || val === 'vitoria' || val === 'w') {
    return 'win';
  }
  if (val === 'draw' || val === 'empate' || val === 'd' || val === 't') {
    return 'draw';
  }
  return 'loss';
}

function normalizeEnvironment(raw: unknown): MatchEnvironment {
  const val = String(raw ?? '').toLowerCase();
  if (
    val === 'in_person' ||
    val === 'presencial' ||
    val === 'irl' ||
    val === 'local'
  ) {
    return 'in_person';
  }
  return 'live';
}

function normalizeTurnOrder(raw: unknown): TurnOrder {
  const val = String(raw ?? '').toLowerCase();
  if (val === 'first' || val === '1' || val === '1º' || val === 'primeiro') {
    return 'first';
  }
  if (val === 'second' || val === '2' || val === '2º' || val === 'segundo') {
    return 'second';
  }
  return null;
}

export function parsePrototypeJson(
  rawText: string,
  sourceLabel = 'JSON colado',
): PrototypeImportData | null {
  try {
    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return null;

    const rawDecks = Array.isArray(parsed.decks) ? parsed.decks : [];
    const rawVersions = Array.isArray(parsed.versions) ? parsed.versions : [];
    const rawMatches = Array.isArray(parsed.matches) ? parsed.matches : [];

    if (rawDecks.length === 0 && rawMatches.length === 0) {
      return null;
    }

    const decks = rawDecks.map((item, idx) => {
      const obj = item as Record<string, unknown>;
      const legacyId = String(obj.id ?? `deck-${idx}`);
      const nestedVersions = Array.isArray(obj.versions)
        ? obj.versions
        : rawVersions.filter(
            (v) => String((v as Record<string, unknown>).deckId ?? '') === legacyId,
          );

      return {
        legacyId,
        name: String(obj.name ?? `Deck importado ${idx + 1}`),
        archetype: String(obj.archetype ?? obj.name ?? 'Sem arquétipo'),
        versions: nestedVersions.map((ver, vIdx) => {
          const vObj = ver as Record<string, unknown>;
          return {
            legacyId: String(vObj.id ?? `${legacyId}-v${vIdx}`),
            name: String(vObj.name ?? `v1.${vIdx}`),
            cardList:
              typeof vObj.cardList === 'string' ? vObj.cardList : undefined,
            changeReason:
              typeof vObj.changeReason === 'string'
                ? vObj.changeReason
                : undefined,
          };
        }),
      };
    });

    const matches = rawMatches.map((item, idx) => {
      const obj = item as Record<string, unknown>;
      const playedAtRaw = String(
        obj.playedAt ?? obj.date ?? new Date().toISOString().slice(0, 10),
      );
      return {
        legacyId: String(obj.id ?? `match-${idx}`),
        playedAt: playedAtRaw.slice(0, 10),
        deckLegacyId:
          typeof obj.deckId === 'string' ? obj.deckId : undefined,
        versionLegacyId:
          typeof obj.deckVersionId === 'string'
            ? obj.deckVersionId
            : typeof obj.versionId === 'string'
              ? obj.versionId
              : undefined,
        opponentArchetypeName: String(
          obj.opponentArchetype ?? obj.opponent ?? 'Desconhecido',
        ),
        result: normalizeResult(obj.result),
        environment: normalizeEnvironment(obj.environment),
        turnOrder: normalizeTurnOrder(obj.turnOrder),
        notes: typeof obj.notes === 'string' ? obj.notes : undefined,
      };
    });

    return {
      sourceLabel,
      decks,
      matches,
    };
  } catch {
    return null;
  }
}

export function detectBrowserPrototypeData(): PrototypeImportData | null {
  if (typeof window === 'undefined' || !window.localStorage) {
    return null;
  }

  for (const key of KNOWN_STORAGE_KEYS) {
    const raw = window.localStorage.getItem(key);
    if (!raw) continue;
    const parsed = parsePrototypeJson(raw, `Navegador (${key})`);
    if (parsed) {
      return parsed;
    }
  }

  return null;
}
