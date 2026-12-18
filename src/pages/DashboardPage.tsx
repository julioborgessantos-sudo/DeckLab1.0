import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  ChevronRight,
  Plus,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { MatchFiltersBar } from '../components/filters/MatchFiltersBar';
import { Button } from '../components/ui/Button';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { EmptyState } from '../components/ui/EmptyState';
import { Input } from '../components/ui/FormField';
import type {
  Archetype,
  Deck,
  DeckVersion,
  MatchFilters,
  MatchRecord,
  MatchupSummary,
  VersionSummary,
} from '../types/tcg';
import { formatDateBR, formatPercentBR } from '../utils/formatters';
import {
  computeMatchupRanking,
  computeSummaryStats,
  computeTurnOrderStats,
  computeVersionStats,
  filterMatches,
  getBestAndWorstEligibleMatchups,
} from '../utils/stats';

interface DashboardPageProps {
  decks: Deck[];
  versions: DeckVersion[];
  archetypes: Archetype[];
  matches: MatchRecord[];
  filters: MatchFilters;
  onChangeFilters: (next: MatchFilters) => void;
  onResetFilters: () => void;
  onOpenNewMatch: () => void;
  onSelectMatchup: (archetypeId: string) => void;
  onSelectVersion: (deckId: string, versionId: string) => void;
}

export function DashboardPage({
  decks,
  versions,
  archetypes,
  matches,
  filters,
  onChangeFilters,
  onResetFilters,
  onOpenNewMatch,
  onSelectMatchup,
  onSelectVersion,
}: DashboardPageProps) {
  const [minSampleSize, setMinSampleSize] = useState<number>(10);

  // No Painel, filtramos sem restringir opponentArchetypeId para mostrar o ranking completo
  const panelFilters = useMemo<MatchFilters>(
    () => ({ ...filters, opponentArchetypeId: 'all' }),
    [filters],
  );

  const filteredMatches = useMemo(
    () => filterMatches(matches, panelFilters),
    [matches, panelFilters],
  );

  const summary = useMemo(
    () => computeSummaryStats(filteredMatches),
    [filteredMatches],
  );

  const turnOrder = useMemo(
    () => computeTurnOrderStats(filteredMatches),
    [filteredMatches],
  );

  const matchups = useMemo(
    () => computeMatchupRanking(filteredMatches, archetypes, minSampleSize),
    [filteredMatches, archetypes, minSampleSize],
  );

  const { eligibleCount, best, worst } = useMemo(
    () => getBestAndWorstEligibleMatchups(matchups),
    [matchups],
  );

  const versionSummaries = useMemo(
    () => computeVersionStats(filteredMatches, decks, versions),
    [filteredMatches, decks, versions],
  );

  const unknownArchetype = useMemo(
    () => archetypes.find((a) => a.isUnknown),
    [archetypes],
  );

  const unknownMatchCount = useMemo(() => {
    if (!unknownArchetype) return 0;
    return filteredMatches.filter(
      (m) => m.opponentArchetypeId === unknownArchetype.id,
    ).length;
  }, [filteredMatches, unknownArchetype]);

  const matchupColumns: DataTableColumn<MatchupSummary>[] = [
    {
      key: 'archetype',
      header: 'Arquétipo adversário',
      render: (row) => (
        <div className="flex items-center justify-between gap-2">
          <span className="font-medium text-slate-900">{row.archetypeName}</span>
          {row.isSmallSample && (
            <span className="text-xs text-amber-800 whitespace-nowrap">
              Amostra pequena
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'record',
      header: 'Retrospecto (V-D-E)',
      align: 'right',
      render: (row) => (
        <span className="font-mono text-slate-700">
          {row.wins}-{row.losses}-{row.draws}
        </span>
      ),
    },
    {
      key: 'total',
      header: 'Amostra',
      align: 'right',
      render: (row) => (
        <span className="font-mono">
          {row.total} {row.total === 1 ? 'jogo' : 'jogos'}
        </span>
      ),
    },
    {
      key: 'winRate',
      header: 'Taxa de vitória',
      align: 'right',
      render: (row) => (
        <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-slate-900">
          {formatPercentBR(row.winRate)}
          <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
        </span>
      ),
    },
  ];

  const versionColumns: DataTableColumn<VersionSummary>[] = [
    {
      key: 'version',
      header: 'Deck e versão',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.versionName}</p>
          <p className="text-xs text-slate-500">
            {row.deckName} · {formatDateBR(row.createdAt)}
          </p>
        </div>
      ),
    },
    {
      key: 'record',
      header: 'Retrospecto (V-D-E)',
      align: 'right',
      render: (row) => (
        <span className="font-mono text-slate-700">
          {row.wins}-{row.losses}-{row.draws}
        </span>
      ),
    },
    {
      key: 'total',
      header: 'Partidas',
      align: 'right',
      render: (row) => <span className="font-mono">{row.total}</span>,
    },
    {
      key: 'winRate',
      header: 'Taxa de vitória',
      align: 'right',
      render: (row) => (
        <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-slate-900">
          {formatPercentBR(row.winRate)}
          <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Painel de desempenho
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Avalie taxas de vitória, compare versões e identifique os matchups que
          pedem mais treino.
        </p>
      </div>

      <MatchFiltersBar
        filters={panelFilters}
        onChange={onChangeFilters}
        onReset={onResetFilters}
        decks={decks}
        versions={versions}
        resultCount={summary.total}
      />

      {summary.total === 0 ? (
        <EmptyState
          icon={<BarChart3 className="h-5 w-5" aria-hidden="true" />}
          title="Nenhuma partida encontrada nesta seleção"
          description="Registre uma partida ou ajuste os filtros acima para visualizar taxas de vitória, desempenho por turno e ranking de matchups."
          action={
            <Button onClick={onOpenNewMatch}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Registrar partida</span>
            </Button>
          }
        />
      ) : (
        <>
          {/* Cartões de resumo */}
          <section aria-labelledby="resumo-heading">
            <h2 id="resumo-heading" className="sr-only">
              Resumo de resultados
            </h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
                <p className="text-xs font-medium text-slate-500">Partidas</p>
                <p className="mt-2 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900">
                  {summary.total}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Total válido na seleção
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
                <p className="text-xs font-medium text-slate-500">Vitórias</p>
                <div className="mt-2 flex items-baseline gap-2">
                  <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-emerald-700">
                    {formatPercentBR(summary.winRate)}
                  </p>
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    ({summary.wins})
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {summary.wins} {summary.wins === 1 ? 'vitória' : 'vitórias'}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
                <p className="text-xs font-medium text-slate-500">Derrotas</p>
                <div className="mt-2 flex items-baseline gap-2">
                  <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-red-700">
                    {formatPercentBR(summary.lossRate)}
                  </p>
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    ({summary.losses})
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {summary.losses} {summary.losses === 1 ? 'derrota' : 'derrotas'}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
                <p className="text-xs font-medium text-slate-500">Empates</p>
                <div className="mt-2 flex items-baseline gap-2">
                  <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-amber-700">
                    {formatPercentBR(summary.drawRate)}
                  </p>
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    ({summary.draws})
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {summary.draws} {summary.draws === 1 ? 'empate' : 'empates'}
                </p>
              </div>
            </div>
          </section>

          {/* Melhor/Pior matchup elegíveis + Posição inicial */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Melhor e pior matchup elegíveis */}
            <section
              aria-labelledby="destaques-matchup-heading"
              className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between"
            >
              <div>
                <h2
                  id="destaques-matchup-heading"
                  className="text-base font-semibold text-slate-900"
                >
                  Destaques de matchup elegíveis
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Confrontos com pelo menos {minSampleSize}{' '}
                  {minSampleSize === 1 ? 'jogo' : 'jogos'} registrados.
                </p>
              </div>

              {eligibleCount === 0 ? (
                <div className="mt-4 border-t border-slate-200 pt-4 text-xs text-slate-600 leading-relaxed">
                  Nenhum confronto atingiu o mínimo de {minSampleSize} jogos
                  nesta seleção. Ajuste o mínimo no ranking abaixo ou registre
                  mais partidas.
                </div>
              ) : (
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border-t border-slate-200 pt-4">
                  {best && (
                    <button
                      type="button"
                      onClick={() => onSelectMatchup(best.archetypeId)}
                      className="pb-4 sm:pb-0 sm:pr-5 text-left hover:opacity-80 transition-opacity cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-700"
                    >
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                        <ArrowUpRight
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                        Melhor confronto
                      </span>
                      <p className="mt-1 text-sm font-semibold text-slate-900 truncate">
                        {best.archetypeName}
                      </p>
                      <p className="mt-0.5 text-xs font-mono tabular-nums text-slate-600">
                        {formatPercentBR(best.winRate)} · {best.wins}-
                        {best.losses}-{best.draws} ({best.total} jogos)
                      </p>
                    </button>
                  )}

                  {worst ? (
                    <button
                      type="button"
                      onClick={() => onSelectMatchup(worst.archetypeId)}
                      className="pt-4 sm:pt-0 sm:pl-5 text-left hover:opacity-80 transition-opacity cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-700"
                    >
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700">
                        <ArrowDownRight
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                        Prioridade de treino
                      </span>
                      <p className="mt-1 text-sm font-semibold text-slate-900 truncate">
                        {worst.archetypeName}
                      </p>
                      <p className="mt-0.5 text-xs font-mono tabular-nums text-slate-600">
                        {formatPercentBR(worst.winRate)} · {worst.wins}-
                        {worst.losses}-{worst.draws} ({worst.total} jogos)
                      </p>
                    </button>
                  ) : (
                    <div className="pt-4 sm:pt-0 sm:pl-5 text-xs text-slate-500 flex items-center">
                      Apenas 1 confronto atingiu o mínimo de {minSampleSize}{' '}
                      jogos até o momento.
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Desempenho por posição inicial */}
            <section
              aria-labelledby="ordem-turno-heading"
              className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between"
            >
              <div>
                <h2
                  id="ordem-turno-heading"
                  className="text-base font-semibold text-slate-900"
                >
                  Desempenho por posição inicial
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Comparativo entre partidas com posição informada
                  {turnOrder.uninformedCount > 0
                    ? ` (${turnOrder.uninformedCount} sem posição contam apenas no total geral)`
                    : '.'}
                </p>
              </div>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border-t border-slate-200 pt-4">
                <div className="pb-4 sm:pb-0 sm:pr-5 flex items-baseline justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-slate-800">
                      Indo primeiro
                    </p>
                    <p className="text-xs text-slate-500 font-mono tabular-nums">
                      {turnOrder.first.wins}-{turnOrder.first.losses}-
                      {turnOrder.first.draws} · {turnOrder.first.total} jogos
                    </p>
                  </div>
                  <p className="text-xl font-bold font-mono tabular-nums text-slate-900">
                    {turnOrder.first.total > 0
                      ? formatPercentBR(turnOrder.first.winRate)
                      : '—'}
                  </p>
                </div>

                <div className="pt-4 sm:pt-0 sm:pl-5 flex items-baseline justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-slate-800">
                      Indo segundo
                    </p>
                    <p className="text-xs text-slate-500 font-mono tabular-nums">
                      {turnOrder.second.wins}-{turnOrder.second.losses}-
                      {turnOrder.second.draws} · {turnOrder.second.total} jogos
                    </p>
                  </div>
                  <p className="text-xl font-bold font-mono tabular-nums text-slate-900">
                    {turnOrder.second.total > 0
                      ? formatPercentBR(turnOrder.second.winRate)
                      : '—'}
                  </p>
                </div>
              </div>
            </section>
          </div>

          {/* Ranking de matchups */}
          <section aria-labelledby="matchups-heading" className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h2
                  id="matchups-heading"
                  className="text-lg font-semibold text-slate-900"
                >
                  Ranking de matchups
                </h2>
                <p className="text-xs text-slate-500">
                  Clique em um confronto para abrir os jogos correspondentes no
                  Histórico.
                </p>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <label
                  htmlFor="min-sample-input"
                  className="text-xs font-medium text-slate-700 whitespace-nowrap"
                >
                  Mínimo de jogos:
                </label>
                <div className="w-20">
                  <Input
                    id="min-sample-input"
                    type="number"
                    min={1}
                    max={200}
                    value={minSampleSize}
                    onChange={(e) => {
                      const val = Number.parseInt(e.target.value, 10);
                      setMinSampleSize(
                        Number.isNaN(val) || val < 1 ? 1 : Math.min(val, 200),
                      );
                    }}
                    className="font-mono text-center"
                  />
                </div>
              </div>
            </div>

            {unknownMatchCount > 0 && unknownArchetype && (
              <div className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <span>
                  {unknownMatchCount}{' '}
                  {unknownMatchCount === 1
                    ? 'partida com arquétipo Desconhecido foi excluída'
                    : 'partidas com arquétipo Desconhecido foram excluídas'}{' '}
                  deste ranking, mas continuam nos totais gerais.
                </span>
                <button
                  type="button"
                  onClick={() => onSelectMatchup(unknownArchetype.id)}
                  className="font-medium text-blue-700 hover:text-blue-900 underline underline-offset-2 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-700"
                >
                  Revisar no histórico
                </button>
              </div>
            )}

            <DataTable
              columns={matchupColumns}
              data={matchups}
              getRowKey={(row) => row.archetypeId}
              onRowClick={(row) => onSelectMatchup(row.archetypeId)}
              caption="Desempenho por arquétipo adversário"
              mobileCardRender={(row) => (
                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 truncate">
                      {row.archetypeName}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
                      {row.wins}-{row.losses}-{row.draws} · {row.total}{' '}
                      {row.total === 1 ? 'jogo' : 'jogos'}
                      {row.isSmallSample ? ' · Amostra pequena' : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-base font-bold font-mono tabular-nums text-slate-900">
                      {formatPercentBR(row.winRate)}
                    </span>
                    <ChevronRight
                      className="h-4 w-4 text-slate-400"
                      aria-hidden="true"
                    />
                  </div>
                </div>
              )}
              emptyState={
                <EmptyState
                  title="Sem matchups identificados nesta seleção"
                  description="As partidas filtradas estão com arquétipo Desconhecido. Edite o adversário no Histórico para analisá-las no ranking."
                />
              }
            />
          </section>

          {/* Resultado por versão da lista */}
          <section aria-labelledby="versoes-heading" className="space-y-3">
            <div>
              <h2
                id="versoes-heading"
                className="text-lg font-semibold text-slate-900"
              >
                Resultado por versão da lista
              </h2>
              <p className="text-xs text-slate-500">
                Compare o desempenho de cada versão dentro dos filtros atuais.
              </p>
            </div>

            <DataTable
              columns={versionColumns}
              data={versionSummaries}
              getRowKey={(row) => row.versionId}
              onRowClick={(row) => onSelectVersion(row.deckId, row.versionId)}
              caption="Desempenho por versão da lista"
              mobileCardRender={(row) => (
                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 truncate">
                      {row.versionName}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 truncate">
                      {row.deckName} ·{' '}
                      <span className="font-mono tabular-nums">
                        {row.wins}-{row.losses}-{row.draws} ({row.total})
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-base font-bold font-mono tabular-nums text-slate-900">
                      {formatPercentBR(row.winRate)}
                    </span>
                    <ChevronRight
                      className="h-4 w-4 text-slate-400"
                      aria-hidden="true"
                    />
                  </div>
                </div>
              )}
              emptyState={
                <EmptyState
                  title="Nenhuma versão com partidas"
                  description="As versões aparecerão aqui assim que tiverem partidas registradas na seleção."
                />
              }
            />
          </section>
        </>
      )}
    </div>
  );
}
