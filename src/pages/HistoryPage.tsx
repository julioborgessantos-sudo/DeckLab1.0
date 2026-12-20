import {
  AlertTriangle,
  Download,
  FileText,
  History,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { MatchFiltersBar } from '../components/filters/MatchFiltersBar';
import { BattleLogModal } from '../components/matches/BattleLogModal';
import { DeleteMatchModal } from '../components/matches/DeleteMatchModal';
import { Button } from '../components/ui/Button';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { DeckSprites } from '../components/ui/DeckSprites';
import { EmptyState } from '../components/ui/EmptyState';
import type {
  Archetype,
  Deck,
  DeckVersion,
  MatchFilters,
  MatchRecord,
  MatchResult,
} from '../types/tcg';
import { buildMatchesCsv } from '../utils/csvExport';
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
  battleLogSchemaReady?: boolean;
  onChangeFilters: (next: MatchFilters) => void;
  onResetFilters: () => void;
  onOpenNewMatch: () => void;
  onOpenImportLogMatch?: () => void;
  onEditMatch: (match: MatchRecord) => void;
  onDeleteMatch: (matchId: string) => Promise<void>;
}

const resultTextClass: Record<MatchResult, string> = {
  win: 'text-emerald-700 dark:text-emerald-400 font-semibold',
  loss: 'text-red-700 dark:text-red-400 font-semibold',
  draw: 'text-amber-700 dark:text-amber-400 font-semibold',
};

export function HistoryPage({
  decks,
  versions,
  archetypes,
  matches,
  filters,
  battleLogSchemaReady = true,
  onChangeFilters,
  onResetFilters,
  onOpenNewMatch,
  onOpenImportLogMatch,
  onEditMatch,
  onDeleteMatch,
}: HistoryPageProps) {
  const [matchToDelete, setMatchToDelete] = useState<MatchRecord | null>(null);
  const [matchToViewLog, setMatchToViewLog] = useState<MatchRecord | null>(
    null,
  );

  const deckRecordMap = useMemo(
    () => new Map(decks.map((d) => [d.id, d])),
    [decks],
  );
  const versionMap = useMemo(
    () => new Map(versions.map((v) => [v.id, v.name])),
    [versions],
  );
  const versionCardListMap = useMemo(
    () => new Map(versions.map((v) => [v.id, v.cardList])),
    [versions],
  );
  const archetypeRecordMap = useMemo(
    () => new Map(archetypes.map((a) => [a.id, a])),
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

  const handleExportCsv = () => {
    if (filteredMatches.length === 0) return;
    const csv = buildMatchesCsv({
      matches: filteredMatches,
      decks,
      versions,
      archetypes,
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const today = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `deck-lab-historico-${today}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const columns: DataTableColumn<MatchRecord>[] = [
    {
      key: 'date',
      header: 'Data',
      render: (row) => (
        <span className="font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
          {formatDateBR(row.playedAt)}
        </span>
      ),
    },
    {
      key: 'deck',
      header: 'Deck e versão',
      render: (row) => {
        const deck = deckRecordMap.get(row.deckId);
        return (
          <div className="flex items-center gap-2.5 min-w-0">
            <DeckSprites
              name={deck?.name ?? 'Deck removido'}
              archetype={deck?.archetype}
              cardList={versionCardListMap.get(row.deckVersionId)}
              size="sm"
            />
            <div className="min-w-0">
              <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                {deck?.name ?? 'Deck removido'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {versionMap.get(row.deckVersionId) ?? 'Versão padrão'}
              </p>
            </div>
          </div>
        );
      },
    },
    {
      key: 'opponent',
      header: 'Adversário',
      render: (row) => {
        const arch = archetypeRecordMap.get(row.opponentArchetypeId);
        const oppName = arch?.name ?? 'Desconhecido';
        return (
          <div className="flex items-center gap-2.5 min-w-0">
            <DeckSprites
              name={oppName}
              isUnknown={arch?.isUnknown ?? !arch}
              size="sm"
            />
            <div className="min-w-0">
              <p className="text-slate-900 dark:text-slate-100 truncate">
                {oppName}
              </p>
              {row.notes && (
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-1 max-w-xs">
                  {row.notes}
                </p>
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: 'environment',
      header: 'Ambiente',
      render: (row) => (
        <span className="text-slate-600 dark:text-slate-400 whitespace-nowrap">
          {formatEnvironmentLabel(row.environment)}
        </span>
      ),
    },
    {
      key: 'turnOrder',
      header: 'Ordem',
      render: (row) => (
        <span className="text-slate-600 dark:text-slate-400 whitespace-nowrap">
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
          {row.battleLog && (
            <button
              type="button"
              onClick={() => setMatchToViewLog(row)}
              aria-label="Ver log da partida"
              title="Ver log da partida"
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-md text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/60 hover:text-blue-900 dark:hover:text-blue-300 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onEditMatch(row)}
            aria-label="Editar partida"
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-md text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setMatchToDelete(row)}
            aria-label="Excluir partida"
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-md text-slate-500 dark:text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/60 hover:text-red-700 dark:hover:text-red-400 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-red-600"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ),
    },
  ];

  const viewLogDeck = matchToViewLog
    ? deckRecordMap.get(matchToViewLog.deckId)
    : undefined;
  const viewLogOppArch = matchToViewLog
    ? archetypeRecordMap.get(matchToViewLog.opponentArchetypeId)
    : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Histórico de partidas
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Consulte, filtre, revise logs do TCG Live ou gerencie cada confronto.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            onClick={handleExportCsv}
            disabled={filteredMatches.length === 0}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Exportar CSV</span>
          </Button>
          {onOpenImportLogMatch && (
            <Button variant="secondary" onClick={onOpenImportLogMatch}>
              <FileText className="h-4 w-4" aria-hidden="true" />
              <span>Importar log</span>
            </Button>
          )}
          <Button onClick={onOpenNewMatch}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Registrar partida</span>
          </Button>
        </div>
      </div>

      {!battleLogSchemaReady && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/40 p-4 flex items-start gap-3 text-xs text-amber-900 dark:text-amber-200"
        >
          <AlertTriangle
            className="h-4 w-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <p className="font-semibold">
              Armazenamento de logs completo ainda não habilitado no Supabase
            </p>
            <p className="leading-relaxed">
              Você já pode importar logs para preencher os campos da partida, e
              para salvar o log turno a turno no histórico execute a migração{' '}
              <code className="font-mono">
                supabase/migrations/202612180003_battle_logs.sql
              </code>{' '}
              no SQL Editor do Supabase.
            </p>
          </div>
        </div>
      )}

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
        mobileCardRender={(row) => {
          const oppArch = archetypeRecordMap.get(row.opponentArchetypeId);
          const oppName = oppArch?.name ?? 'Desconhecido';
          const deck = deckRecordMap.get(row.deckId);
          return (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="flex items-center gap-1 shrink-0">
                    <DeckSprites
                      name={deck?.name ?? 'Deck'}
                      archetype={deck?.archetype}
                      cardList={versionCardListMap.get(row.deckVersionId)}
                      size="sm"
                    />
                    <span
                      aria-hidden="true"
                      className="text-[10px] font-semibold text-slate-400 dark:text-slate-500"
                    >
                      vs
                    </span>
                    <DeckSprites
                      name={oppName}
                      isUnknown={oppArch?.isUnknown ?? !oppArch}
                      size="sm"
                    />
                  </div>
                  <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                    {deck?.name ?? 'Deck'} vs {oppName}
                  </p>
                </div>
                <span
                  className={`text-sm whitespace-nowrap shrink-0 ${resultTextClass[row.result]}`}
                >
                  {formatResultLabel(row.result)}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono tabular-nums">
                  {formatDateBR(row.playedAt)}
                </span>
                <span aria-hidden="true">·</span>
                <span>{deck?.name ?? 'Deck'}</span>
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
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {row.notes}
                </p>
              )}

              <div className="pt-1 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
                {row.battleLog && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setMatchToViewLog(row)}
                    className="text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/60"
                  >
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Ver log</span>
                  </Button>
                )}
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
                  className="text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60 hover:text-red-800 dark:hover:text-red-300"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Excluir</span>
                </Button>
              </div>
            </div>
          );
        }}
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

      <BattleLogModal
        match={matchToViewLog}
        deckName={viewLogDeck?.name ?? 'Deck removido'}
        deckArchetype={viewLogDeck?.archetype}
        deckCardList={
          matchToViewLog
            ? versionCardListMap.get(matchToViewLog.deckVersionId)
            : undefined
        }
        versionName={
          matchToViewLog
            ? (versionMap.get(matchToViewLog.deckVersionId) ?? 'Versão')
            : ''
        }
        opponentName={viewLogOppArch?.name ?? 'Desconhecido'}
        opponentIsUnknown={viewLogOppArch?.isUnknown ?? !viewLogOppArch}
        onClose={() => setMatchToViewLog(null)}
      />

      <DeleteMatchModal
        match={matchToDelete}
        deckName={
          matchToDelete
            ? (deckRecordMap.get(matchToDelete.deckId)?.name ?? 'Deck')
            : ''
        }
        versionName={
          matchToDelete
            ? (versionMap.get(matchToDelete.deckVersionId) ?? 'Versão')
            : ''
        }
        opponentName={
          matchToDelete
            ? (archetypeRecordMap.get(matchToDelete.opponentArchetypeId)?.name ??
              'Desconhecido')
            : ''
        }
        onClose={() => setMatchToDelete(null)}
        onConfirmDelete={onDeleteMatch}
      />
    </div>
  );
}
