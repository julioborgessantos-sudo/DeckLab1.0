import { RotateCcw } from 'lucide-react';
import { useMemo } from 'react';
import type {
  Archetype,
  Deck,
  DeckVersion,
  MatchEnvironment,
  MatchFilters,
  PeriodFilter,
  TurnOrderFilter,
} from '../../types/tcg';
import { DeckSprites } from '../ui/DeckSprites';
import { FormField, Input, Select } from '../ui/FormField';
import { SegmentedControl } from '../ui/SegmentedControl';

interface MatchFiltersBarProps {
  filters: MatchFilters;
  onChange: (next: MatchFilters) => void;
  onReset: () => void;
  decks: Deck[];
  versions: DeckVersion[];
  archetypes?: Archetype[];
  showOpponentFilter?: boolean;
  resultCount?: number;
}

export function MatchFiltersBar({
  filters,
  onChange,
  onReset,
  decks,
  versions,
  archetypes = [],
  showOpponentFilter = false,
  resultCount,
}: MatchFiltersBarProps) {
  const availableVersions = useMemo(() => {
    const filtered =
      filters.deckId === 'all'
        ? versions
        : versions.filter((v) => v.deckId === filters.deckId);
    return [...filtered].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [versions, filters.deckId]);

  const deckNameMap = useMemo(
    () => new Map(decks.map((d) => [d.id, d.name])),
    [decks],
  );

  const hasActiveFilters =
    filters.deckId !== 'all' ||
    filters.deckVersionId !== 'all' ||
    filters.period !== 'all' ||
    filters.environment !== 'all' ||
    filters.turnOrder !== 'all' ||
    filters.opponentArchetypeId !== 'all';

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <FormField id="filter-deck" label="Deck" required>
          <div className="flex items-center gap-2">
            {filters.deckId !== 'all' &&
              (() => {
                const selected = decks.find((d) => d.id === filters.deckId);
                return selected ? (
                  <DeckSprites
                    name={selected.name}
                    archetype={selected.archetype}
                    size="sm"
                  />
                ) : null;
              })()}
            <div className="flex-1 min-w-0">
              <Select
                id="filter-deck"
                value={filters.deckId}
                onChange={(e) =>
                  onChange({
                    ...filters,
                    deckId: e.target.value,
                    deckVersionId: 'all',
                  })
                }
              >
                <option value="all">Todos os decks</option>
                {decks.map((deck) => (
                  <option key={deck.id} value={deck.id}>
                    {deck.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </FormField>

        <FormField id="filter-version" label="Versão" required>
          <Select
            id="filter-version"
            value={filters.deckVersionId}
            onChange={(e) =>
              onChange({
                ...filters,
                deckVersionId: e.target.value,
              })
            }
          >
            <option value="all">Todas as versões</option>
            {availableVersions.map((ver) => (
              <option key={ver.id} value={ver.id}>
                {filters.deckId === 'all'
                  ? `${deckNameMap.get(ver.deckId) ?? 'Deck'} — ${ver.name}`
                  : ver.name}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField id="filter-period" label="Período" required>
          <Select
            id="filter-period"
            value={filters.period}
            onChange={(e) =>
              onChange({
                ...filters,
                period: e.target.value as PeriodFilter,
              })
            }
          >
            <option value="all">Todo o período</option>
            <option value="7d">Últimos 7 dias</option>
            <option value="30d">Últimos 30 dias</option>
            <option value="90d">Últimos 90 dias</option>
            <option value="custom">Personalizado</option>
          </Select>
        </FormField>

        <FormField id="filter-turn-order" label="Posição inicial" required>
          <Select
            id="filter-turn-order"
            value={filters.turnOrder}
            onChange={(e) =>
              onChange({
                ...filters,
                turnOrder: e.target.value as TurnOrderFilter,
              })
            }
          >
            <option value="all">Todas as posições</option>
            <option value="first">1º a jogar</option>
            <option value="second">2º a jogar</option>
            <option value="uninformed">Não informada</option>
          </Select>
        </FormField>
      </div>

      {filters.period === 'custom' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
          <FormField id="filter-date-from" label="Data inicial">
            <Input
              id="filter-date-from"
              type="date"
              value={filters.dateFrom}
              onChange={(e) =>
                onChange({ ...filters, dateFrom: e.target.value })
              }
            />
          </FormField>
          <FormField id="filter-date-to" label="Data final">
            <Input
              id="filter-date-to"
              type="date"
              value={filters.dateTo}
              onChange={(e) =>
                onChange({ ...filters, dateTo: e.target.value })
              }
            />
          </FormField>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3.5 pt-1">
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
            Ambiente
          </span>
          <SegmentedControl
            ariaLabel="Filtrar por ambiente"
            value={filters.environment}
            onChange={(value: 'all' | MatchEnvironment) =>
              onChange({ ...filters, environment: value })
            }
            options={[
              { value: 'all', label: 'Todos' },
              { value: 'live', label: 'TCG Live' },
              { value: 'in_person', label: 'Presencial' },
            ]}
          />
        </div>

        {showOpponentFilter && (
          <div className="w-full sm:w-64">
            <FormField
              id="filter-opponent-archetype"
              label="Arquétipo adversário"
              required
            >
              <Select
                id="filter-opponent-archetype"
                value={filters.opponentArchetypeId}
                onChange={(e) =>
                  onChange({ ...filters, opponentArchetypeId: e.target.value })
                }
              >
                <option value="all">Todos os arquétipos</option>
                {archetypes.map((arch) => (
                  <option key={arch.id} value={arch.id}>
                    {arch.name}
                  </option>
                ))}
              </Select>
            </FormField>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
        {typeof resultCount === 'number' ? (
          <span className="font-mono tabular-nums">
            {resultCount}{' '}
            {resultCount === 1 ? 'partida na seleção' : 'partidas na seleção'}
          </span>
        ) : (
          <span>Os indicadores abaixo refletem os filtros aplicados.</span>
        )}

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700 dark:focus-visible:outline-blue-400"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Limpar filtros</span>
          </button>
        )}
      </div>
    </div>
  );
}
