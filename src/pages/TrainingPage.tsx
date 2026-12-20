import {
  AlertTriangle,
  BookOpen,
  ChevronRight,
  Clock,
  Database,
  History,
  Plus,
  Target,
  Trash2,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { Button } from '../components/ui/Button';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { DeckSprites } from '../components/ui/DeckSprites';
import { EmptyState } from '../components/ui/EmptyState';
import {
  FormField,
  Input,
  Select,
  Textarea,
} from '../components/ui/FormField';
import { ModalSheet } from '../components/ui/ModalSheet';
import type {
  Archetype,
  Deck,
  MatchRecord,
  MatchupPlan,
  UpsertMatchupPlanInput,
} from '../types/tcg';
import {
  formatDateBR,
  formatEnvironmentLabel,
  formatPercentBR,
  formatResultLabel,
} from '../utils/formatters';
import {
  computeTrainingPriorities,
  type TrainingPriorityItem,
} from '../utils/training';

interface TrainingPageProps {
  decks: Deck[];
  archetypes: Archetype[];
  matches: MatchRecord[];
  matchupPlans: MatchupPlan[];
  trainingSchemaReady: boolean;
  onSavePlan: (input: UpsertMatchupPlanInput) => Promise<void>;
  onDeletePlan: (planId: string) => Promise<void>;
  onOpenHistoryForMatchup: (deckId: string, opponentArchetypeId: string) => void;
  onOpenNewMatch: () => void;
}

export function TrainingPage({
  decks,
  archetypes,
  matches,
  matchupPlans,
  trainingSchemaReady,
  onSavePlan,
  onDeletePlan,
  onOpenHistoryForMatchup,
  onOpenNewMatch,
}: TrainingPageProps) {
  const [deckFilterId, setDeckFilterId] = useState<string>('all');
  const [defaultTargetGames, setDefaultTargetGames] = useState<number>(10);

  // Estado do modal de plano de matchup
  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const [planDeckId, setPlanDeckId] = useState('');
  const [planArchetypeId, setPlanArchetypeId] = useState('');
  const [planTargetGames, setPlanTargetGames] = useState(10);
  const [gameplanFirst, setGameplanFirst] = useState('');
  const [gameplanSecond, setGameplanSecond] = useState('');
  const [keyCards, setKeyCards] = useState('');
  const [planError, setPlanError] = useState('');
  const [savingPlan, setSavingPlan] = useState(false);
  const [deletingPlan, setDeletingPlan] = useState(false);

  const deckMap = useMemo(
    () => new Map(decks.map((d) => [d.id, d])),
    [decks],
  );

  const knownArchetypes = useMemo(
    () =>
      archetypes
        .filter((a) => !a.isUnknown)
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    [archetypes],
  );

  const priorities = useMemo(
    () =>
      computeTrainingPriorities({
        decks,
        archetypes,
        matches,
        plans: matchupPlans,
        deckFilterId,
        defaultTargetGames,
      }),
    [decks, archetypes, matches, matchupPlans, deckFilterId, defaultTargetGames],
  );

  const needsWorkCount = useMemo(
    () => priorities.filter((p) => p.status === 'needs_work').length,
    [priorities],
  );

  const lowSampleCount = useMemo(
    () => priorities.filter((p) => p.status === 'low_sample').length,
    [priorities],
  );

  const documentedPlansCount = useMemo(
    () => priorities.filter((p) => p.hasPlan).length,
    [priorities],
  );

  const activeExistingPlan = useMemo(
    () =>
      matchupPlans.find(
        (p) =>
          p.deckId === planDeckId && p.opponentArchetypeId === planArchetypeId,
      ) ?? null,
    [matchupPlans, planDeckId, planArchetypeId],
  );

  const modalMatchNotes = useMemo(() => {
    if (!planDeckId || !planArchetypeId) return [];
    return matches
      .filter(
        (m) =>
          m.deckId === planDeckId &&
          m.opponentArchetypeId === planArchetypeId &&
          Boolean(m.notes?.trim()),
      )
      .sort((a, b) => b.playedAt.localeCompare(a.playedAt))
      .slice(0, 6);
  }, [matches, planDeckId, planArchetypeId]);

  const loadPlanFields = (deckId: string, opponentArchetypeId: string) => {
    const existing = matchupPlans.find(
      (p) =>
        p.deckId === deckId && p.opponentArchetypeId === opponentArchetypeId,
    );
    setPlanDeckId(deckId);
    setPlanArchetypeId(opponentArchetypeId);
    setPlanTargetGames(existing?.targetGames ?? defaultTargetGames);
    setGameplanFirst(existing?.gameplanFirst ?? '');
    setGameplanSecond(existing?.gameplanSecond ?? '');
    setKeyCards(existing?.keyCards ?? '');
    setPlanError('');
  };

  const openNewPlanModal = () => {
    const initialDeckId =
      deckFilterId !== 'all' ? deckFilterId : decks[0]?.id ?? '';
    const initialArchId = knownArchetypes[0]?.id ?? '';
    loadPlanFields(initialDeckId, initialArchId);
    setIsPlanModalOpen(true);
  };

  const openPriorityModal = (item: TrainingPriorityItem) => {
    loadPlanFields(item.deckId, item.opponentArchetypeId);
    setIsPlanModalOpen(true);
  };

  const handlePlanSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (savingPlan) return;

    if (!planDeckId || !planArchetypeId) {
      setPlanError('Selecione o deck e o arquétipo adversário.');
      return;
    }

    setSavingPlan(true);
    setPlanError('');
    try {
      await onSavePlan({
        deckId: planDeckId,
        opponentArchetypeId: planArchetypeId,
        targetGames: planTargetGames,
        gameplanFirst: gameplanFirst.trim() || undefined,
        gameplanSecond: gameplanSecond.trim() || undefined,
        keyCards: keyCards.trim() || undefined,
      });
      setIsPlanModalOpen(false);
    } catch (err) {
      setPlanError(
        err instanceof Error
          ? err.message
          : 'Não foi possível salvar o plano de matchup.',
      );
    } finally {
      setSavingPlan(false);
    }
  };

  const handleDeleteCurrentPlan = async () => {
    if (!activeExistingPlan || deletingPlan) return;
    setDeletingPlan(true);
    setPlanError('');
    try {
      await onDeletePlan(activeExistingPlan.id);
      setIsPlanModalOpen(false);
    } catch (err) {
      setPlanError(
        err instanceof Error
          ? err.message
          : 'Não foi possível remover o plano de matchup.',
      );
    } finally {
      setDeletingPlan(false);
    }
  };

  const columns: DataTableColumn<TrainingPriorityItem>[] = [
    {
      key: 'matchup',
      header: 'Confronto',
      render: (row) => {
        const deck = deckMap.get(row.deckId);
        return (
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex items-center gap-1 shrink-0">
              <DeckSprites
                name={row.deckName}
                archetype={deck?.archetype}
                size="sm"
              />
              <span
                aria-hidden="true"
                className="text-[10px] font-semibold text-slate-400 dark:text-slate-500"
              >
                vs
              </span>
              <DeckSprites name={row.opponentArchetypeName} size="sm" />
            </div>
            <div className="min-w-0">
              <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                {row.deckName} vs {row.opponentArchetypeName}
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {row.hasPlan ? 'Plano salvo' : 'Sem plano escrito'}
                {row.recentNotesCount > 0
                  ? ` · ${row.recentNotesCount} ${row.recentNotesCount === 1 ? 'anotação de partida' : 'anotações de partidas'}`
                  : ''}
              </p>
            </div>
          </div>
        );
      },
    },
    {
      key: 'progress',
      header: 'Progresso da amostra',
      align: 'right',
      render: (row) => (
        <span className="font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
          {row.total}/{row.targetGames} jogos
        </span>
      ),
    },
    {
      key: 'winRate',
      header: 'Desempenho',
      align: 'right',
      render: (row) => (
        <span className="font-mono text-slate-900 dark:text-slate-100 whitespace-nowrap">
          {row.total > 0
            ? `${formatPercentBR(row.winRate)} (${row.wins}-${row.losses}-${row.draws})`
            : 'Sem jogos'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Situação de treino',
      align: 'right',
      render: (row) => (
        <span
          className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${
            row.status === 'needs_work'
              ? 'text-red-700 dark:text-red-400'
              : row.status === 'low_sample'
                ? 'text-amber-800 dark:text-amber-400'
                : 'text-emerald-700 dark:text-emerald-400'
          }`}
        >
          {row.statusLabel}
          <ChevronRight
            className="h-4 w-4 text-slate-400 dark:text-slate-500"
            aria-hidden="true"
          />
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Plano de treino
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Defina metas de jogos por confronto, escreva planos para ir 1º ou 2º
            e revise suas anotações de campo.
          </p>
        </div>

        <Button
          onClick={openNewPlanModal}
          disabled={decks.length === 0 || knownArchetypes.length === 0}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Novo plano de matchup</span>
        </Button>
      </div>

      {!trainingSchemaReady && (
        <section
          role="status"
          className="rounded-xl border border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/40 p-4 sm:p-5 flex items-start gap-3"
        >
          <Database
            className="h-5 w-5 text-amber-800 dark:text-amber-400 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="space-y-1 text-xs text-amber-950 dark:text-amber-200 leading-relaxed">
            <p className="font-semibold text-sm">
              Migração pendente no Supabase para salvar planos escritos
            </p>
            <p>
              A fila de prioridades e as anotações das suas partidas já estão
              funcionando normalmente. Para gravar planos personalizados no banco,
              execute{' '}
              <code className="font-mono bg-amber-100 dark:bg-amber-900/60 px-1.5 py-0.5 rounded">
                supabase/migrations/202612180002_training_journal.sql
              </code>{' '}
              no SQL Editor do Supabase e atualize a página.
            </p>
          </div>
        </section>
      )}

      {/* Barra de controles */}
      <section
        aria-label="Filtros do plano de treino"
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-end"
      >
        <FormField id="training-deck-filter" label="Deck em análise">
          <div className="flex items-center gap-2">
            {deckFilterId !== 'all' && deckMap.get(deckFilterId) && (
              <DeckSprites
                name={deckMap.get(deckFilterId)!.name}
                archetype={deckMap.get(deckFilterId)!.archetype}
                size="sm"
              />
            )}
            <div className="flex-1 min-w-0">
              <Select
                id="training-deck-filter"
                value={deckFilterId}
                onChange={(e) => setDeckFilterId(e.target.value)}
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

        <FormField
          id="training-default-target"
          label="Meta padrão por confronto (jogos)"
        >
          <Input
            id="training-default-target"
            type="number"
            min={1}
            max={200}
            value={defaultTargetGames}
            onChange={(e) => {
              const parsed = Number.parseInt(e.target.value, 10);
              setDefaultTargetGames(
                Number.isNaN(parsed) || parsed < 1
                  ? 1
                  : Math.min(parsed, 200),
              );
            }}
            className="font-mono"
          />
        </FormField>

        <div className="flex items-center justify-between sm:justify-end gap-3 text-xs text-slate-500 dark:text-slate-400 pb-2">
          <span className="font-mono tabular-nums">
            {priorities.length}{' '}
            {priorities.length === 1 ? 'confronto listado' : 'confrontos listados'}
          </span>
        </div>
      </section>

      {/* Indicadores do diário de treino */}
      {priorities.length > 0 && (
        <section
          aria-label="Resumo do plano de treino"
          className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4"
        >
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Abaixo de 50% de vitória
              </p>
              <AlertTriangle
                className="h-4 w-4 text-red-600 dark:text-red-400 shrink-0"
                aria-hidden="true"
              />
            </div>
            <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-red-700 dark:text-red-400">
              {needsWorkCount}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Prioridade imediata de ajuste e treino
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Abaixo da meta de jogos
              </p>
              <Clock
                className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0"
                aria-hidden="true"
              />
            </div>
            <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-amber-800 dark:text-amber-400">
              {lowSampleCount}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Precisam de mais repetições para validar lista
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Planos de jogo salvos
              </p>
              <BookOpen
                className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0"
                aria-hidden="true"
              />
            </div>
            <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400">
              {documentedPlansCount}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Confrontos com estratégia documentada
            </p>
          </div>
        </section>
      )}

      {decks.length === 0 ? (
        <EmptyState
          icon={<Target className="h-5 w-5" aria-hidden="true" />}
          title="Cadastre um deck para começar seu plano"
          description="Crie um deck na aba Meus decks e registre suas partidas para acompanhar automaticamente quais matchups exigem mais treino."
        />
      ) : (
        <DataTable
          columns={columns}
          data={priorities}
          getRowKey={(row) => row.pairKey}
          onRowClick={openPriorityModal}
          caption="Prioridades de treino por deck e arquétipo adversário"
          mobileCardRender={(row) => (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <DeckSprites
                    name={row.deckName}
                    archetype={deckMap.get(row.deckId)?.archetype}
                    size="sm"
                  />
                  <span
                    aria-hidden="true"
                    className="text-[10px] font-semibold text-slate-400 dark:text-slate-500"
                  >
                    vs
                  </span>
                  <DeckSprites name={row.opponentArchetypeName} size="sm" />
                  <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                    {row.deckName} vs {row.opponentArchetypeName}
                  </p>
                </div>
                <span
                  className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                    row.status === 'needs_work'
                      ? 'text-red-700 dark:text-red-400'
                      : row.status === 'low_sample'
                        ? 'text-amber-800 dark:text-amber-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {row.statusLabel}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono tabular-nums">
                  {row.total > 0
                    ? `${formatPercentBR(row.winRate)} (${row.wins}-${row.losses}-${row.draws})`
                    : '0 jogos'}{' '}
                  · {row.total}/{row.targetGames}
                </span>
                <span>
                  {row.hasPlan ? 'Com plano' : 'Sem plano'}
                </span>
              </div>
            </div>
          )}
          emptyState={
            <EmptyState
              icon={<BookOpen className="h-5 w-5" aria-hidden="true" />}
              title="Nenhum confronto para treinar ainda"
              description="Registre partidas contra arquétipos conhecidos ou crie um plano manual para preparar suas linhas antes do próximo torneio."
              action={
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button variant="secondary" onClick={openNewPlanModal}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Criar plano</span>
                  </Button>
                  <Button onClick={onOpenNewMatch}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Registrar partida</span>
                  </Button>
                </div>
              }
            />
          }
        />
      )}

      {/* Modal de criação / edição do plano de matchup */}
      <ModalSheet
        open={isPlanModalOpen}
        onClose={savingPlan || deletingPlan ? () => {} : () => setIsPlanModalOpen(false)}
        title="Plano de matchup"
        subtitle="Organize seu plano de jogo e revise anotações recentes das suas partidas."
      >
        <form onSubmit={handlePlanSubmit} noValidate className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField id="plan-deck" label="Seu deck" required>
              <Select
                id="plan-deck"
                value={planDeckId}
                onChange={(e) => loadPlanFields(e.target.value, planArchetypeId)}
              >
                {decks.map((deck) => (
                  <option key={deck.id} value={deck.id}>
                    {deck.name}
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField id="plan-opponent" label="Arquétipo adversário" required>
              <Select
                id="plan-opponent"
                value={planArchetypeId}
                onChange={(e) => loadPlanFields(planDeckId, e.target.value)}
              >
                {knownArchetypes.map((arch) => (
                  <option key={arch.id} value={arch.id}>
                    {arch.name}
                  </option>
                ))}
              </Select>
            </FormField>
          </div>

          <FormField
            id="plan-target"
            label="Meta de jogos de treino"
            hint="Quantidade mínima desejada de partidas contra este arquétipo."
            required
          >
            <Input
              id="plan-target"
              type="number"
              min={1}
              max={200}
              value={planTargetGames}
              onChange={(e) => {
                const parsed = Number.parseInt(e.target.value, 10);
                setPlanTargetGames(
                  Number.isNaN(parsed) || parsed < 1
                    ? 1
                    : Math.min(parsed, 200),
                );
              }}
              className="font-mono"
            />
          </FormField>

          <FormField id="plan-first" label="Plano indo primeiro">
            <Textarea
              id="plan-first"
              rows={3}
              placeholder="Ex.: buscar setup de evolução dupla no T1 e guardar Boss para o Pidgeot ex."
              value={gameplanFirst}
              onChange={(e) => setGameplanFirst(e.target.value)}
            />
          </FormField>

          <FormField id="plan-second" label="Plano indo segundo">
            <Textarea
              id="plan-second"
              rows={3}
              placeholder="Ex.: priorizar TM Evolution ou ataque agressivo para forçar troca de 2 prêmios."
              value={gameplanSecond}
              onChange={(e) => setGameplanSecond(e.target.value)}
            />
          </FormField>

          <FormField id="plan-key-cards" label="Cartas-chave e cuidados">
            <Textarea
              id="plan-key-cards"
              rows={2}
              placeholder="Ex.: não baixar Lumineon V sem necessidade; guardar Counter Catcher para o fim."
              value={keyCards}
              onChange={(e) => setKeyCards(e.target.value)}
            />
          </FormField>

          {/* Anotações recentes das partidas já registradas nesse confronto */}
          {modalMatchNotes.length > 0 && (
            <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Anotações recentes das partidas
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setIsPlanModalOpen(false);
                    onOpenHistoryForMatchup(planDeckId, planArchetypeId);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300 cursor-pointer"
                >
                  <History className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Abrir no Histórico</span>
                </button>
              </div>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
                {modalMatchNotes.map((m) => (
                  <li key={m.id} className="px-3 py-2 text-xs space-y-0.5">
                    <div className="flex items-center justify-between gap-2 text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      <span>
                        {formatDateBR(m.playedAt)} ·{' '}
                        {formatEnvironmentLabel(m.environment)}
                      </span>
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        {formatResultLabel(m.result)}
                      </span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                      {m.notes}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {planError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/50 px-3 py-2 text-xs text-red-800 dark:text-red-300"
            >
              {planError}
            </div>
          )}

          <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div>
              {activeExistingPlan && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleDeleteCurrentPlan}
                  disabled={savingPlan || deletingPlan}
                  className="text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60 hover:text-red-800 dark:hover:text-red-300"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span>{deletingPlan ? 'Removendo...' : 'Excluir plano'}</span>
                </Button>
              )}
            </div>

            <div className="flex flex-col-reverse sm:flex-row gap-2.5">
              <Button
                variant="secondary"
                onClick={() => setIsPlanModalOpen(false)}
                disabled={savingPlan || deletingPlan}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={savingPlan || deletingPlan || !trainingSchemaReady}
              >
                {savingPlan ? 'Salvando...' : 'Salvar plano'}
              </Button>
            </div>
          </div>
        </form>
      </ModalSheet>
    </div>
  );
}
