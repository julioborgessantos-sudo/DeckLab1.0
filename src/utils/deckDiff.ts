export interface ParsedDeckCard {
  key: string;
  label: string;
  quantity: number;
}

export interface DeckDiffItem {
  key: string;
  label: string;
  baseQuantity: number;
  targetQuantity: number;
  delta: number;
}

export interface DeckListDiffResult {
  added: DeckDiffItem[];
  removed: DeckDiffItem[];
  unchangedCount: number;
  baseTotalCards: number;
  targetTotalCards: number;
}

const SECTION_HEADER_REGEX =
  /^(pok[eé]mon|trainer|trainers|treinador|energy|energias?|total cards|cartas)\s*[:(]/i;

export function parseDeckList(cardList?: string): ParsedDeckCard[] {
  if (!cardList || !cardList.trim()) {
    return [];
  }

  const map = new Map<string, ParsedDeckCard>();
  const lines = cardList.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('//') || line.startsWith('#')) {
      continue;
    }
    if (SECTION_HEADER_REGEX.test(line)) {
      continue;
    }

    // Aceita formatos como: "4 Dreepy TWM 128", "4x Nest Ball SVI 181", "2 Boss's Orders"
    const match = line.match(/^(\d{1,2})\s*x?\s+(.+)$/i);
    if (!match) {
      continue;
    }

    const quantity = Number.parseInt(match[1], 10);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      continue;
    }

    const label = match[2].replace(/\s+/g, ' ').trim();
    const key = label.toLowerCase();
    const existing = map.get(key);

    if (existing) {
      existing.quantity += quantity;
    } else {
      map.set(key, { key, label, quantity });
    }
  }

  return Array.from(map.values());
}

export function computeDeckListDiff(
  baseList?: string,
  targetList?: string,
): DeckListDiffResult {
  const baseCards = parseDeckList(baseList);
  const targetCards = parseDeckList(targetList);

  const baseMap = new Map(baseCards.map((c) => [c.key, c]));
  const targetMap = new Map(targetCards.map((c) => [c.key, c]));

  const allKeys = new Set([...baseMap.keys(), ...targetMap.keys()]);

  const added: DeckDiffItem[] = [];
  const removed: DeckDiffItem[] = [];
  let unchangedCount = 0;

  for (const key of allKeys) {
    const baseItem = baseMap.get(key);
    const targetItem = targetMap.get(key);
    const baseQty = baseItem?.quantity ?? 0;
    const targetQty = targetItem?.quantity ?? 0;
    const delta = targetQty - baseQty;
    const label = targetItem?.label ?? baseItem?.label ?? key;

    if (delta > 0) {
      added.push({
        key,
        label,
        baseQuantity: baseQty,
        targetQuantity: targetQty,
        delta,
      });
    } else if (delta < 0) {
      removed.push({
        key,
        label,
        baseQuantity: baseQty,
        targetQuantity: targetQty,
        delta,
      });
    } else {
      unchangedCount += targetQty;
    }
  }

  added.sort((a, b) => b.delta - a.delta || a.label.localeCompare(b.label, 'pt-BR'));
  removed.sort((a, b) => a.delta - b.delta || a.label.localeCompare(b.label, 'pt-BR'));

  return {
    added,
    removed,
    unchangedCount,
    baseTotalCards: baseCards.reduce((sum, item) => sum + item.quantity, 0),
    targetTotalCards: targetCards.reduce((sum, item) => sum + item.quantity, 0),
  };
}
