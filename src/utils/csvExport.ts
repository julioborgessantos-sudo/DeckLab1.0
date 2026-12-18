import type {
  Archetype,
  Deck,
  DeckVersion,
  MatchRecord,
} from '../types/tcg';
import {
  formatDateBR,
  formatEnvironmentLabel,
  formatResultLabel,
  formatTurnOrderLabel,
} from './formatters';

function escapeCsvCell(raw: string): string {
  const normalized = raw.replace(/\r?\n/g, ' ').trim();
  const formulaSafe = /^[=+\-@\t\r]/.test(normalized)
    ? `'${normalized}`
    : normalized;
  return `"${formulaSafe.replace(/"/g, '""')}"`;
}

export function buildMatchesCsv(params: {
  matches: MatchRecord[];
  decks: Deck[];
  versions: DeckVersion[];
  archetypes: Archetype[];
}): string {
  const { matches, decks, versions, archetypes } = params;
  const deckMap = new Map(decks.map((d) => [d.id, d.name]));
  const versionMap = new Map(versions.map((v) => [v.id, v.name]));
  const archetypeMap = new Map(archetypes.map((a) => [a.id, a.name]));

  const headers = [
    'Data',
    'Deck',
    'Versão',
    'Adversário',
    'Resultado',
    'Ambiente',
    'Posição inicial',
    'Anotações',
  ];

  const rows = matches.map((m) => [
    formatDateBR(m.playedAt),
    deckMap.get(m.deckId) ?? 'Deck removido',
    versionMap.get(m.deckVersionId) ?? 'Versão padrão',
    archetypeMap.get(m.opponentArchetypeId) ?? 'Desconhecido',
    formatResultLabel(m.result),
    formatEnvironmentLabel(m.environment),
    formatTurnOrderLabel(m.turnOrder),
    m.notes ?? '',
  ]);

  const lines = [headers, ...rows].map((row) =>
    row.map((cell) => escapeCsvCell(cell)).join(';'),
  );

  // BOM UTF-8 para abrir com acentuação correta no Excel em português
  return `\uFEFF${lines.join('\r\n')}`;
}
