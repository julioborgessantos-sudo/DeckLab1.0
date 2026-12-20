import {
  ArrowLeftRight,
  Award,
  Check,
  Copy,
  FileText,
  Layers,
  Swords,
  Trophy,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type {
  BattleLogAction,
  BattleLogActionType,
  MatchRecord,
} from '../../types/tcg';
import { parseBattleLog } from '../../utils/battleLogParser';
import {
  formatDateBR,
  formatEnvironmentLabel,
  formatResultLabel,
  formatTurnOrderLabel,
} from '../../utils/formatters';
import { Button } from '../ui/Button';
import { DeckSprites } from '../ui/DeckSprites';
import { ModalSheet } from '../ui/ModalSheet';
import { SegmentedControl } from '../ui/SegmentedControl';

interface BattleLogModalProps {
  match: MatchRecord | null;
  deckName: string;
  deckArchetype?: string;
  deckCardList?: string;
  versionName: string;
  opponentName: string;
  opponentIsUnknown?: boolean;
  onClose: () => void;
}

type LogViewTab = 'turns' | 'highlights' | 'cards' | 'raw';

const actionHighlightStyles: Partial<Record<BattleLogActionType, string>> = {
  knockout:
    'border-l-2 border-red-500 pl-2.5 text-red-800 dark:text-red-300 font-medium',
  prize:
    'border-l-2 border-amber-500 pl-2.5 text-amber-900 dark:text-amber-300 font-medium',
  attack:
    'border-l-2 border-blue-500 pl-2.5 text-slate-900 dark:text-slate-100 font-medium',
  win: 'border-l-2 border-emerald-500 pl-2.5 text-emerald-800 dark:text-emerald-300 font-semibold',
};

function isHighlightAction(action: BattleLogAction): boolean {
  return (
    action.type === 'knockout' ||
    action.type === 'prize' ||
    action.type === 'win' ||
    action.type === 'attack'
  );
}

export function BattleLogModal({
  match,
  deckName,
  deckArchetype,
  deckCardList,
  versionName,
  opponentName,
  opponentIsUnknown = false,
  onClose,
}: BattleLogModalProps) {
  const [activeTab, setActiveTab] = useState<LogViewTab>('turns');
  const [perspectivePlayer, setPerspectivePlayer] = useState<string | null>(
    null,
  );
  const [copied, setCopied] = useState(false);

  const rawLog = match?.battleLog ?? '';

  const parsed = useMemo(() => {
    if (!rawLog.trim()) return null;
    return parseBattleLog(rawLog);
  }, [rawLog]);

  useEffect(() => {
    if (!match) return;
    setActiveTab('turns');
    setCopied(false);
    setPerspectivePlayer(parsed?.detectedSelfPlayer ?? null);
  }, [match, parsed?.detectedSelfPlayer]);

  const selfPlayerName =
    perspectivePlayer && parsed?.players.includes(perspectivePlayer)
      ? perspectivePlayer
      : (parsed?.detectedSelfPlayer ?? null);

  const oppPlayerName =
    parsed?.players.find((p) => p !== selfPlayerName) ?? null;

  const selfStats = selfPlayerName ? parsed?.playerStats[selfPlayerName] : null;
  const oppStats = oppPlayerName ? parsed?.playerStats[oppPlayerName] : null;

  const filteredTurns = useMemo(() => {
    if (!parsed) return [];
    if (activeTab === 'turns') {
      return parsed.turns;
    }
    if (activeTab === 'highlights') {
      return parsed.turns
        .map((turn) => ({
          ...turn,
          actions: turn.actions.filter(isHighlightAction),
        }))
        .filter((turn) => turn.actions.length > 0);
    }
    return [];
  }, [parsed, activeTab]);

  const handleCopyRaw = async () => {
    if (!rawLog) return;
    try {
      await navigator.clipboard.writeText(rawLog);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Silencioso caso clipboard seja bloqueado pelo navegador
    }
  };

  const handleSwapPerspective = () => {
    if (oppPlayerName) {
      setPerspectivePlayer(oppPlayerName);
    }
  };

  return (
    <ModalSheet
      open={Boolean(match)}
      onClose={onClose}
      maxWidthClass="md:max-w-3xl"
      title="Log da partida"
      subtitle={
        match
          ? `${formatDateBR(match.playedAt)} · ${deckName} (${versionName}) vs ${opponentName}`
          : undefined
      }
    >
      {match && (
        <div className="space-y-5">
          {/* Cabeçalho da partida */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <DeckSprites
                  name={deckName}
                  archetype={deckArchetype ?? selfStats?.inferredArchetype}
                  cardList={deckCardList}
                  size="md"
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {deckName}
                    {selfPlayerName ? ` · ${selfPlayerName}` : ''}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {formatEnvironmentLabel(match.environment)} ·{' '}
                    {formatTurnOrderLabel(match.turnOrder)} ·{' '}
                    <span
                      className={
                        match.result === 'win'
                          ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                          : match.result === 'loss'
                            ? 'text-red-700 dark:text-red-400 font-semibold'
                            : 'text-amber-700 dark:text-amber-400 font-semibold'
                      }
                    >
                      {formatResultLabel(match.result)}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 min-w-0 sm:justify-end">
                <DeckSprites
                  name={opponentName}
                  archetype={oppStats?.inferredArchetype}
                  isUnknown={
                    opponentIsUnknown && !oppStats?.inferredArchetype
                  }
                  size="md"
                />
                <div className="min-w-0 sm:text-right">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    vs {opponentName}
                    {oppPlayerName ? ` · ${oppPlayerName}` : ''}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {parsed?.winReason
                      ? parsed.winReason
                      : oppStats?.inferredArchetype
                        ? `Detectado: ${oppStats.inferredArchetype}`
                        : 'Log TCG Live'}
                  </p>
                </div>
              </div>
            </div>

            {parsed && parsed.players.length === 2 && (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
                <span>
                  Moeda: <strong>{parsed.coinFlipWinner ?? '—'}</strong> · 1º
                  turno: <strong>{parsed.firstPlayer ?? '—'}</strong>
                </span>
                <button
                  type="button"
                  onClick={handleSwapPerspective}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300 cursor-pointer"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Inverter perspectiva</span>
                </button>
              </div>
            )}
          </div>

          {parsed?.valid ? (
            <>
              {/* Métricas extraídas do log */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2.5">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <Swords className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Seus KOs / Prêmios</span>
                  </p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {selfStats?.kosScored ?? 0} / {selfStats?.prizesTaken ?? 0}
                  </p>
                </div>

                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2.5">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <Award className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>KOs / Prêmios adv.</span>
                  </p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {oppStats?.kosScored ?? 0} / {oppStats?.prizesTaken ?? 0}
                  </p>
                </div>

                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2.5">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Turnos totais</span>
                  </p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {parsed.totalTurns}
                  </p>
                </div>

                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2.5">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Mulligans</span>
                  </p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {selfStats?.mulligans ?? 0} vs {oppStats?.mulligans ?? 0}
                  </p>
                </div>
              </div>

              {/* Abas de visualização */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <SegmentedControl
                  ariaLabel="Modo de visualização do log"
                  value={activeTab}
                  onChange={setActiveTab}
                  options={[
                    { value: 'turns', label: 'Turno a turno' },
                    { value: 'highlights', label: 'Destaques' },
                    { value: 'cards', label: 'Cartas vistas' },
                    { value: 'raw', label: 'Log bruto' },
                  ]}
                />

                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => void handleCopyRaw()}
                >
                  {copied ? (
                    <>
                      <Check
                        className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                        aria-hidden="true"
                      />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      <span>Copiar log</span>
                    </>
                  )}
                </Button>
              </div>

              {/* Conteúdo das abas */}
              {(activeTab === 'turns' || activeTab === 'highlights') && (
                <div className="space-y-3">
                  {filteredTurns.length === 0 ? (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-6 text-center text-sm text-slate-500 dark:text-slate-400">
                      Nenhuma ação destacada encontrada neste log.
                    </div>
                  ) : (
                    filteredTurns.map((turn) => {
                      const isSelfTurn =
                        turn.player && selfPlayerName
                          ? turn.player === selfPlayerName
                          : false;
                      return (
                        <section
                          key={turn.index}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
                        >
                          <header className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-xs font-semibold uppercase tracking-wide text-slate-800 dark:text-slate-100 truncate">
                                {turn.label}
                              </span>
                              {turn.player && (
                                <span
                                  className={`text-[11px] font-medium ${
                                    isSelfTurn
                                      ? 'text-blue-700 dark:text-blue-400'
                                      : 'text-slate-500 dark:text-slate-400'
                                  }`}
                                >
                                  ({isSelfTurn ? 'Você' : 'Adversário'})
                                </span>
                              )}
                            </div>

                            {(turn.koCount > 0 || turn.prizesTaken > 0) && (
                              <span className="text-[11px] font-medium tabular-nums text-amber-800 dark:text-amber-300 shrink-0">
                                {turn.koCount > 0
                                  ? `${turn.koCount} KO`
                                  : ''}
                                {turn.koCount > 0 && turn.prizesTaken > 0
                                  ? ' · '
                                  : ''}
                                {turn.prizesTaken > 0
                                  ? `${turn.prizesTaken} prêmio${turn.prizesTaken > 1 ? 's' : ''}`
                                  : ''}
                              </span>
                            )}
                          </header>

                          <ul className="px-4 py-3 space-y-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                            {turn.actions.map((action, idx) => {
                              const highlightClass =
                                actionHighlightStyles[action.type] ?? '';
                              return (
                                <li key={idx} className="space-y-1">
                                  <p className={highlightClass}>{action.text}</p>
                                  {action.details.length > 0 && (
                                    <ul className="pl-3 space-y-0.5 text-[11px] text-slate-500 dark:text-slate-400 border-l border-slate-200 dark:border-slate-700">
                                      {action.details.map((detail, dIdx) => (
                                        <li key={dIdx}>{detail}</li>
                                      ))}
                                    </ul>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        </section>
                      );
                    })
                  )}
                </div>
              )}

              {activeTab === 'cards' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[
                    {
                      title: `${selfPlayerName ?? 'Você'} (Seu lado)`,
                      stats: selfStats,
                    },
                    {
                      title: `${oppPlayerName ?? 'Adversário'}`,
                      stats: oppStats,
                    },
                  ].map((side) => (
                    <div
                      key={side.title}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {side.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Arquétipo inferido:{' '}
                          <strong className="text-slate-700 dark:text-slate-200">
                            {side.stats?.inferredArchetype ?? 'Desconhecido'}
                          </strong>
                        </p>
                      </div>

                      {side.stats && side.stats.cardsSeen.length > 0 ? (
                        <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300 max-h-72 overflow-y-auto pr-1">
                          {side.stats.cardsSeen.map((card) => (
                            <li
                              key={card}
                              className="flex items-center justify-between py-1 border-b border-slate-100 dark:border-slate-800 last:border-0"
                            >
                              <span>{card}</span>
                              {side.stats?.mainPokemon.includes(card) && (
                                <span className="text-[11px] font-medium text-blue-700 dark:text-blue-400">
                                  Principal
                                </span>
                              )}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Nenhuma carta identificada.
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {activeTab === 'raw' && (
                <pre className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 text-xs font-mono text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words max-h-96 overflow-y-auto">
                  {rawLog}
                </pre>
              )}
            </>
          ) : (
            <div className="space-y-3">
              <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/40 p-3 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
                <FileText className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Não foi possível estruturar os turnos automaticamente para este
                  formato. Exibindo o texto original salvo.
                </span>
              </div>
              <pre className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 text-xs font-mono text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words max-h-96 overflow-y-auto">
                {rawLog}
              </pre>
            </div>
          )}

          {match.notes && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Anotações da partida
              </p>
              <p className="mt-1 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {match.notes}
              </p>
            </div>
          )}

          <div className="pt-1 flex justify-end">
            <Button variant="secondary" onClick={onClose}>
              Fechar
            </Button>
          </div>
        </div>
      )}
    </ModalSheet>
  );
}
