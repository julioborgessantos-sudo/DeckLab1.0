const LIMITLESS_GEN9_BASE = 'https://r2.limitlesstcg.net/pokemon/gen9';

const SPECIAL_MULTI_WORD_SLUGS: Array<[RegExp, string]> = [
  [/\bwellspring\s+(?:mask\s+)?ogerpon\b/i, 'ogerpon-wellspring'],
  [/\bhearthflame\s+(?:mask\s+)?ogerpon\b/i, 'ogerpon-hearthflame'],
  [/\bcornerstone\s+(?:mask\s+)?ogerpon\b/i, 'ogerpon-cornerstone'],
  [/\bteal\s+(?:mask\s+)?ogerpon\b/i, 'ogerpon'],
  [/\bbloodmoon\s+ursaluna\b/i, 'ursaluna-bloodmoon'],
  [/\bhisuian\s+zoroark\b/i, 'zoroark-hisui'],
  [/\bhisuian\s+goodra\b/i, 'goodra-hisui'],
  [/\bhisuian\s+samurott\b/i, 'samurott-hisui'],
  [/\balolan\s+vulpix\b/i, 'vulpix-alola'],
  [/\bgalarian\s+slowking\b/i, 'slowking-galar'],
  [/\borigin\s+(?:forme\s+)?palkia\b/i, 'palkia-origin'],
  [/\borigin\s+(?:forme\s+)?dialga\b/i, 'dialga-origin'],
  [/\borigin\s+(?:forme\s+)?giratina\b/i, 'giratina-origin'],
  [/\bmega\s+rayquaza\b|\bm\s+rayquaza\b|\brayquaza\s+mega\b/i, 'rayquaza-mega'],
  [/\bmega\s+lucario\b|\bm\s+lucario\b|\blucario\s+mega\b/i, 'lucario-mega'],
  [/\braging\s+bolt\b/i, 'raging-bolt'],
  [/\broaring\s+moon\b/i, 'roaring-moon'],
  [/\biron\s+hands\b/i, 'iron-hands'],
  [/\biron\s+thorns\b/i, 'iron-thorns'],
  [/\biron\s+valiant\b/i, 'iron-valiant'],
  [/\biron\s+crown\b/i, 'iron-crown'],
  [/\biron\s+bundle\b/i, 'iron-bundle'],
  [/\biron\s+leaves\b/i, 'iron-leaves'],
  [/\biron\s+boulder\b/i, 'iron-boulder'],
  [/\biron\s+treads\b/i, 'iron-treads'],
  [/\biron\s+jugulis\b/i, 'iron-jugulis'],
  [/\biron\s+moth\b/i, 'iron-moth'],
  [/\bwalking\s+wake\b/i, 'walking-wake'],
  [/\bgouging\s+fire\b/i, 'gouging-fire'],
  [/\bsandy\s+shocks\b/i, 'sandy-shocks'],
  [/\bflutter\s+mane\b/i, 'flutter-mane'],
  [/\bscream\s+tail\b/i, 'scream-tail'],
  [/\bgreat\s+tusk\b/i, 'great-tusk'],
  [/\bbrute\s+bonnet\b/i, 'brute-bonnet'],
  [/\bslither\s+wing\b/i, 'slither-wing'],
  [/\bchien[-\s]pao\b/i, 'chien-pao'],
  [/\bchi[-\s]yu\b/i, 'chi-yu'],
  [/\bting[-\s]lu\b/i, 'ting-lu'],
  [/\bwo[-\s]chien\b/i, 'wo-chien'],
  [/\bmr\.?\s*mime\b/i, 'mr-mime'],
  [/\bmime\s+jr\.?\b/i, 'mime-jr'],
];

const ARCHETYPE_PRESET_SLUGS: Array<[RegExp, string[]]> = [
  [/\blost\s+(?:box|zone)\b/i, ['comfey', 'sableye']],
  [/\bancient\s+box\b/i, ['roaring-moon', 'flutter-mane']],
  [/\bfuture\s+box\b/i, ['iron-hands', 'iron-crown']],
  [/\btina\b/i, ['giratina-origin']],
];

const NON_POKEMON_FILLER_WORDS = new Set([
  'meu',
  'minha',
  'meus',
  'minhas',
  'deck',
  'baralho',
  'lista',
  'versao',
  'versoes',
  'torneio',
  'regional',
  'liga',
  'cup',
  'challenge',
  'campeonato',
  'teste',
  'treino',
  'principal',
  'oficial',
  'novo',
  'nova',
  'atual',
  'standard',
  'expandido',
  'padrao',
  'local',
  'online',
  'live',
  'presencial',
  'irl',
  'semana',
  'secreto',
  'secreta',
  'copia',
  'build',
  'meta',
  'tier',
  'rogue',
  'do',
  'da',
  'dos',
  'das',
  'de',
  'com',
  'para',
  'por',
  'sem',
  'the',
  'and',
  'with',
  'list',
  'main',
]);

function cleanPartToSlug(rawPart: string): string | null {
  const withoutParens = rawPart
    .replace(/\([^)]*\)/g, ' ')
    .replace(
      /\b(?:team\s+rocket'?s|n'?s|lillie'?s|hop'?s|marnie'?s|cynthia'?s|ethan'?s|steven'?s|misty'?s|iono'?s|arven'?s)\b/gi,
      ' ',
    )
    .replace(
      /\b(?:da\s+equipe\s+rocket|do\s+rocket|do\s+n|da\s+l[ií]lian|do\s+hop|da\s+marine|da\s+marnie|da\s+c[ií]ntia|do\s+ethan|do\s+steven|da\s+misty|da\s+kissera|da\s+iono|do\s+arven)\b/gi,
      ' ',
    )
    .replace(
      /\b(?:v-union|vstar|vmax|radiant|ex|gx|lv\.?x|break|prime|tag\s*team|stall|control|turbo|mill|aggro|box)\b/gi,
      ' ',
    )
    .replace(/\bv\b/gi, ' ')
    .replace(/\bv\d+(?:\.\d+)?\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!withoutParens || withoutParens.toLowerCase() === 'desconhecido') {
    return null;
  }

  for (const [pattern, slug] of SPECIAL_MULTI_WORD_SLUGS) {
    if (pattern.test(withoutParens)) {
      return slug;
    }
  }

  const isMega =
    /\bmega\b/i.test(withoutParens) || /^m\s+[a-z]/i.test(withoutParens);

  const normalizedNoMega = withoutParens
    .replace(/\bmega\b/gi, ' ')
    .replace(/^m\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim();

  const tokens = normalizedNoMega
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9-]+/)
    .filter((t) => t.length >= 2 && !NON_POKEMON_FILLER_WORDS.has(t));

  if (tokens.length === 0) return null;
  const baseSlug = tokens[0];
  return isMega ? `${baseSlug}-mega` : baseSlug;
}

function extractSlugsFromCardList(cardList: string): string[] {
  const candidates: Array<{ slug: string; priority: number }> = [];
  const lines = cardList.split(/\r?\n/);

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    // Ignora cabeçalhos de seção (Pokémon:, Treinador:, Energia:)
    if (/^(?:pok[eé]mon|treinador|trainer|energia|energy|total)\b/i.test(trimmed)) {
      continue;
    }
    // Linha padrão TCG Live: "3 Mega Lucario ex MEG 113" ou "4 Riolu SVI 112"
    const match = trimmed.match(/^\d+\s+(.+?)(?:\s+[A-Z0-9]{2,5}\s+\d+.*)?$/);
    if (!match) continue;
    const cardName = match[1].trim();
    if (
      /\b(?:energia|energy|poffin|bola|ball|ordem|boss|l[ií]lian|lillie|hilda|tablet|gongo|suplemento|torre|montanha|bal[aã]o|carimbo|juiz|judge|ultra|nest|professor|iono|arven|research|switch|rod|catcher|candy)\b/i.test(
        cardName,
      )
    ) {
      continue;
    }
    const slug = cleanPartToSlug(cardName);
    if (!slug) continue;

    let priority = 1;
    if (/\bmega\b/i.test(cardName)) priority += 4;
    if (/\b(?:ex|vstar|vmax|gx)\b/i.test(cardName)) priority += 3;
    candidates.push({ slug, priority });
  }

  candidates.sort((a, b) => b.priority - a.priority);
  const unique: string[] = [];
  for (const item of candidates) {
    if (!unique.includes(item.slug)) {
      unique.push(item.slug);
    }
    if (unique.length >= 2) break;
  }
  return unique;
}

/**
 * Extrai até 2 slugs de Pokémon estilo Limitless TCG a partir do nome do deck, arquétipo ou lista de cartas.
 */
export function resolveDeckSpriteSlugs(
  primaryLabel: string,
  secondaryLabel?: string,
  cardList?: string,
): string[] {
  const combined = [primaryLabel, secondaryLabel].filter(Boolean).join(' / ');
  if (!combined.trim() && !cardList?.trim()) return [];

  if (/\bdesconhecido\b/i.test(primaryLabel.trim())) {
    return [];
  }

  const results: string[] = [];

  const pushUnique = (slug: string | null) => {
    if (!slug) return;
    if (!results.includes(slug) && results.length < 2) {
      results.push(slug);
    }
  };

  for (const [pattern, slugs] of ARCHETYPE_PRESET_SLUGS) {
    if (pattern.test(combined)) {
      for (const s of slugs) pushUnique(s);
    }
  }

  // Se o arquétipo (secondaryLabel) foi informado, prioriza ele antes de eventuais apelidos personalizados no nome
  const orderedLabels = secondaryLabel
    ? [secondaryLabel, primaryLabel]
    : [primaryLabel];

  for (const label of orderedLabels) {
    if (!label?.trim()) continue;
    const segments = label.split(/[\/+&,]+|\s+(?:e|with)\s+/i);
    for (const segment of segments) {
      if (results.length >= 2) break;
      pushUnique(cleanPartToSlug(segment));
    }
  }

  if (results.length === 0 && cardList?.trim()) {
    for (const slug of extractSlugsFromCardList(cardList)) {
      pushUnique(slug);
    }
  }

  return results;
}

export function getLimitlessSpriteUrl(slug: string): string {
  return `${LIMITLESS_GEN9_BASE}/${encodeURIComponent(slug)}.png`;
}
