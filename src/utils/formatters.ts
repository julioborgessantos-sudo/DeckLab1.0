import type { MatchEnvironment, MatchResult, TurnOrder } from '../types/tcg';

const dateFormatterBR = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'UTC',
});

const percentFormatterBR = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

export function formatDateBR(isoDate: string): string {
  const parsed = new Date(isoDate.length === 10 ? `${isoDate}T00:00:00Z` : isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  return dateFormatterBR.format(parsed);
}

export function formatPercentBR(value: number): string {
  if (!Number.isFinite(value)) {
    return '0%';
  }
  return `${percentFormatterBR.format(value)}%`;
}

export function formatResultLabel(result: MatchResult): string {
  switch (result) {
    case 'win':
      return 'Vitória';
    case 'loss':
      return 'Derrota';
    case 'draw':
      return 'Empate';
  }
}

export function formatEnvironmentLabel(environment: MatchEnvironment): string {
  return environment === 'live' ? 'TCG Live' : 'Presencial';
}

export function formatTurnOrderLabel(turnOrder: TurnOrder): string {
  if (turnOrder === 'first') return '1º a jogar';
  if (turnOrder === 'second') return '2º a jogar';
  return 'Não informado';
}
