import { History, Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { MatchFiltersBar } from '../components/filters/MatchFiltersBar';
import { DeleteMatchModal } from '../components/matches/DeleteMatchModal';
import { Button } from '../components/ui/Button';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { EmptyState } from '../components/ui/EmptyState';
import type {
  Archetype,
  Deck,
  DeckVersion,
  MatchFilters,
  MatchRecord,
  MatchResult,
} from '../types/tcg';
import {
  formatDateBR,
  formatEnvironmentLabel,
  formatResultLabel,
  formatTurnOrderLabel,
} from '../utils/formatters';
import { filterMatches } from '../utils/stats';

interface HistoryPageProps {
  decks: Deck[];
  versions: DeckVersion[];
  archetypes: Archetype[];
  matches: MatchRecord[];
  filters: MatchFilters;
  onChangeFilters: (next: MatchFilters) => void;
  onResetFilters: () => void;
  onOpenNewMatch: () => void;
  onEditMatch: (match: MatchRecord) => void;
  onDeleteMatch: (matchId: string) => Promise<void>;
}

const resultTextClass: Record<MatchResult, string> = {
  win: 'text-emerald-700 font-semibold',
  loss: 'text-red-700 font-semibold',
  draw: 'text-amber-700 font-semibold',
};

export function HistoryPage({
  decks,
  versions,
  archetypes,
  matches,
  filters,
  onChangeFilters,
  onResetFilters,
  onOpenNewMatch,
  onEditMatch,
  onDeleteMatch,
}: HistoryPageProps) {
  const [matchToDelete, setMatchToDelete] = useState<MatchRecord | null>(null);

  const deckMap = useMemo(
    () => new Map(decks.map((d) => [d.id, d.name])),
    [decks],
  );
  const versionMap = useMemo(
    () => new Map(versions.map((v) => [v.id, v.name])),
    [versions],
  );
  const archetypeMap = useMemo(
    () => new Map(archetypes.map((a) => [a.id, a.name])),
    [archetypes],
  );

  const filteredMatches = useMemo(() => {
    return filterMatches(matches, filters).sort((a, b) =>
      b.playedAt.localeCompare(a.playedAt),
    );
  }, [matches, filters]);

  const hasActiveFilters =
    filters.deckId !== 'all' ||
    filters.deckVersionId !== 'all' ||
    filters.period !== 'all' ||
    filters.environment !== 'all' ||
    filters.turnOrder !== 'all' ||
    filters.opponentArchetypeId !== 'all';

  const columns: DataTableColumn<MatchRecord>[] = [
    {
      key: 'date',
      header: 'Data',
      render: (row) => (
        <span className="font-mono text-slate-600 whitespace-nowrap">
          {formatDateBR(row.playedAt)}
        </span>
      ),
    },
    {
      key: 'deck',
      header: 'Deck e versão',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">
            {deckMap.get(row.deckId) ?? 'Deck removido'}
          </p>
          <p className="text-xs text-slate-500">
            {versionMap.get(row.deckVersionId) ?? 'Versão padrão'}
          </p>
        </div>
      ),
    },
    {
      key: 'opponent',
      header: 'Adversário',
      render: (row) => (
        <div>
          <p className="text-slate-900">
            {archetypeMap.get(row.opponentArchetypeId) ?? 'Desconhecido'}
          </p>
          {row.notes && (
            <p className="mt-0.5 text-xs text-slate-500 line-clamp-1 max-w-xs">
              {row.notes}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'environment',
      header: 'Ambiente',
      render: (row) => (
        <span className="text-slate-600 whitespace-nowrap">
          {formatEnvironmentLabel(row.environment)}
        </span>
      ),
    },
    {
      key: 'turnOrder',
      header: 'Ordem',
      render: (row) => (
        <span className="text-slate-600 whitespace-nowrap">
          {formatTurnOrderLabel(row.turnOrder)}
        </span>
      ),
    },
    {
      key: 'result',
      header: 'Resultado',
      align: 'right',
      render: (row) => (
        <span className={`whitespace-nowrap ${resultTextClass[row.result]}`}>
          {formatResultLabel(row.result)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Ações',
      align: 'right',
      render: (row) => (
        <div className="inline-flex items-center justify-end gap-1">
          <button
            type="button"
            onClick={() => onEditMatch(row)}
            aria-label="Editar partida"
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-700"
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setMatchToDelete(row)}
            aria-label="Excluir partida"
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-md text-slate-500 hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-red-700"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Histórico de partidas
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Consulte, filtre, edite ou exclua cada confronto registrado.
          </p>
        </div>

        <Button onClick={onOpenNewMatch}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Registrar partida</span>
        </Button>
      </div>

      <MatchFiltersBar
        filters={filters}
        onChange={onChangeFilters}
        onReset={onResetFilters}
        decks={decks}
        versions={versions}
        archetypes={archetypes}
        showOpponentFilter
        resultCount={filteredMatches.length}
      />

      <DataTable
        columns={columns}
        data={filteredMatches}
        getRowKey={(row) => row.id}
        caption="Lista cronológica de partidas registradas"
        mobileCardRender={(row) => (
          <div className="space-y-2.5">
            <div className="flex items-baseline justify-between gap-3">
              <p className="font-medium text-slate-900 truncate">
                vs {archetypeMap.get(row.opponentArchetypeId) ?? 'Desconhecido'}
              </p>
              <span
                className={`text-sm whitespace-nowrap shrink-0 ${resultTextClass[row.result]}`}
              >
                {formatResultLabel(row.result)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
              <span className="font-mono tabular-nums">
                {formatDateBR(row.playedAt)}
              </span>
              <span aria-hidden="true">·</span>
              <span>{deckMap.get(row.deckId) ?? 'Deck'}</span>
              <span aria-hidden="true">·</span>
              <span>{versionMap.get(row.deckVersionId) ?? 'Versão'}</span>
              <span aria-hidden="true">·</span>
              <span>{formatEnvironmentLabel(row.environment)}</span>
              {row.turnOrder && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{formatTurnOrderLabel(row.turnOrder)}</span>
                </>
              )}
            </div>

            {row.notes && (
              <p className="text-xs text-slate-600 leading-relaxed">
                {row.notes}
              </p>
            )}

            <div className="pt-1 flex items-center justify-end gap-2 border-t border-slate-100">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onEditMatch(row)}
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Editar</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setMatchToDelete(row)}
                className="text-red-700 hover:bg-red-50 hover:text-red-800"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Excluir</span>
              </Button>
            </div>
          </div>
        )}
        emptyState={
          <EmptyState
            icon={<History className="h-5 w-5" aria-hidden="true" />}
            title={
              hasActiveFilters
                ? 'Nenhuma partida corresponde aos filtros'
                : 'Seu histórico está vazio'
            }
            description={
              hasActiveFilters
                ? 'Limpe os filtros ativos para visualizar todas as partidas registradas.'
                : 'Quando você registrar seus jogos no TCG Live ou presenciais, eles aparecerão aqui em ordem cronológica.'
            }
            action={
              hasActiveFilters ? (
                <Button variant="secondary" onClick={onResetFilters}>
                  Limpar filtros
                </Button>
              ) : (
                <Button onClick={onOpenNewMatch}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Registrar partida</span>
                </Button>
              )
            }
          />
        }
      />

      <DeleteMatchModal
        match={matchToDelete}
        deckName={
          matchToDelete ? deckMap.get(matchToDelete.deckId) ?? 'Deck' : ''
        }
        versionName={
          matchToDelete
            ? versionMap.get(matchToDelete.deckVersionId) ?? 'Versão'
            : ''
        }
        opponentName={
          matchToDelete
            ? archetypeMap.get(matchToDelete.opponentArchetypeId) ??
              'Desconhecido'
            : ''
        }
        onClose={() => setMatchToDelete(null)}
        onConfirmDelete={onDeleteMatch}
      />
    </div>
  );
}
