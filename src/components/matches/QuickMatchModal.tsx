import {
  ArrowLeftRight,
  ChevronDown,
  ChevronUp,
  FileText,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import type {
  Archetype,
  Deck,
  DeckVersion,
  MatchEnvironment,
  MatchInput,
  MatchRecord,
  MatchResult,
  TurnOrder,
} from '../../types/tcg';
import {
  deriveMatchFieldsFromLog,
  parseBattleLog,
} from '../../utils/battleLogParser';
import { formatDateBR, formatResultLabel } from '../../utils/formatters';
import { Button } from '../ui/Button';
import { DeckSprites } from '../ui/DeckSprites';
import { FormField, Input, Select, Textarea } from '../ui/FormField';
import { ModalSheet } from '../ui/ModalSheet';
import { SegmentedControl } from '../ui/SegmentedControl';

interface QuickMatchModalProps {
  open: boolean;
  onClose: () => void;
  decks: Deck[];
  versions: DeckVersion[];
  archetypes: Archetype[];
  recentMatches: MatchRecord[];
  editingMatch?: MatchRecord | null;
  initialShowLogImport?: boolean;
  battleLogSchemaReady?: boolean;
  onCreateArchetype?: (name: string) => Promise<Archetype>;
  onSubmitMatch: (input: MatchInput, editingId?: string) => Promise<void>;
}

function getLatestVersionForDeck(
  deckId: string,
  versions: DeckVersion[],
): DeckVersion | undefined {
  const deckVersions = versions.filter((v) => v.deckId === deckId);
  if (deckVersions.length === 0) return undefined;
  return [...deckVersions].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  )[0];
}

export function QuickMatchModal({
  open,
  onClose,
  decks,
  versions,
  archetypes,
  recentMatches,
  editingMatch = null,
  initialShowLogImport = false,
  battleLogSchemaReady = true,
  onCreateArchetype,
  onSubmitMatch,
}: QuickMatchModalProps) {
  const isEditing = Boolean(editingMatch);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [deckId, setDeckId] = useState('');
  const [deckVersionId, setDeckVersionId] = useState('');
  const [opponentArchetypeId, setOpponentArchetypeId] = useState('');
  const [playedAt, setPlayedAt] = useState('');
  const [result, setResult] = useState<MatchResult>('win');
  const [environment, setEnvironment] = useState<MatchEnvironment>('live');
  const [turnOrder, setTurnOrder] = useState<'none' | 'first' | 'second'>(
    'none',
  );
  const [notes, setNotes] = useState('');

  const [showLogPanel, setShowLogPanel] = useState(false);
  const [battleLog, setBattleLog] = useState('');
  const [selfPlayerOverride, setSelfPlayerOverride] = useState<string | null>(
    null,
  );

  const [addingArchetype, setAddingArchetype] = useState(false);
  const [newArchetypeName, setNewArchetypeName] = useState('');
  const [creatingArchetype, setCreatingArchetype] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [duplicateWarning, setDuplicateWarning] = useState(false);
  const [confirmDuplicate, setConfirmDuplicate] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const availableVersions = useMemo(() => {
    return versions
      .filter((v) => v.deckId === deckId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [versions, deckId]);

  const sortedArchetypes = useMemo(() => {
    return [...archetypes].sort((a, b) => {
      if (a.isUnknown && !b.isUnknown) return -1;
      if (!a.isUnknown && b.isUnknown) return 1;
      return a.name.localeCompare(b.name, 'pt-BR');
    });
  }, [archetypes]);

  const parsedLog = useMemo(() => {
    if (!battleLog.trim()) return null;
    return parseBattleLog(battleLog);
  }, [battleLog]);

  const activeSelfPlayer = useMemo(() => {
    if (!parsedLog) return null;
    if (
      selfPlayerOverride &&
      parsedLog.players.includes(selfPlayerOverride)
    ) {
      return selfPlayerOverride;
    }
    return parsedLog.detectedSelfPlayer;
  }, [parsedLog, selfPlayerOverride]);

  const activeOpponentPlayer = useMemo(() => {
    if (!parsedLog || !activeSelfPlayer) return null;
    return parsedLog.players.find((p) => p !== activeSelfPlayer) ?? null;
  }, [parsedLog, activeSelfPlayer]);

  const derivedLogInfo = useMemo(() => {
    if (!parsedLog || !parsedLog.valid || !activeSelfPlayer) return null;
    return deriveMatchFieldsFromLog(
      parsedLog,
      activeSelfPlayer,
      decks,
      archetypes,
    );
  }, [parsedLog, activeSelfPlayer, decks, archetypes]);

  useEffect(() => {
    if (!open) return;

    setErrorMessage('');
    setDuplicateWarning(false);
    setConfirmDuplicate(false);
    setAddingArchetype(false);
    setNewArchetypeName('');
    setSelfPlayerOverride(null);

    if (editingMatch) {
      setDeckId(editingMatch.deckId);
      setDeckVersionId(editingMatch.deckVersionId);
      setOpponentArchetypeId(editingMatch.opponentArchetypeId);
      setPlayedAt(editingMatch.playedAt);
      setResult(editingMatch.result);
      setEnvironment(editingMatch.environment);
      setTurnOrder(editingMatch.turnOrder ?? 'none');
      setNotes(editingMatch.notes ?? '');
      setBattleLog(editingMatch.battleLog ?? '');
      setShowLogPanel(Boolean(editingMatch.battleLog || initialShowLogImport));
      return;
    }

    const lastUsedDeckId = recentMatches[0]?.deckId;
    const initialDeck =
      decks.find((d) => d.id === lastUsedDeckId) ?? decks[0] ?? null;

    const initialDeckId = initialDeck?.id ?? '';
    const latestVersion = initialDeckId
      ? getLatestVersionForDeck(initialDeckId, versions)
      : undefined;

    const unknownArch =
      archetypes.find((a) => a.isUnknown) ?? sortedArchetypes[0];

    setDeckId(initialDeckId);
    setDeckVersionId(latestVersion?.id ?? '');
    setOpponentArchetypeId(unknownArch?.id ?? '');
    setPlayedAt(new Date().toISOString().slice(0, 10));
    setResult('win');
    setEnvironment('live');
    setTurnOrder('none');
    setNotes('');
    setBattleLog('');
    setShowLogPanel(Boolean(initialShowLogImport));
  }, [
    open,
    editingMatch,
    initialShowLogImport,
    decks,
    versions,
    archetypes,
    recentMatches,
    sortedArchetypes,
  ]);

  const applyParsedFields = (
    rawText: string,
    preferredSelfPlayer: string | null,
  ) => {
    const parsed = parseBattleLog(rawText);
    if (!parsed.valid) return;
    const selfPlayer =
      preferredSelfPlayer && parsed.players.includes(preferredSelfPlayer)
        ? preferredSelfPlayer
        : parsed.detectedSelfPlayer;

    const derived = deriveMatchFieldsFromLog(
      parsed,
      selfPlayer,
      decks,
      archetypes,
    );

    setEnvironment('live');
    if (derived.result) {
      setResult(derived.result);
    }
    if (derived.turnOrder) {
      setTurnOrder(derived.turnOrder);
    }
    if (derived.matchedDeckId) {
      setDeckId(derived.matchedDeckId);
      const latest = getLatestVersionForDeck(derived.matchedDeckId, versions);
      if (latest) {
        setDeckVersionId(latest.id);
      }
    }
    if (derived.matchedOpponentArchetypeId) {
      setOpponentArchetypeId(derived.matchedOpponentArchetypeId);
    }
    setDuplicateWarning(false);
  };

  const handleBattleLogChange = (nextText: string) => {
    setBattleLog(nextText);
    setSelfPlayerOverride(null);
    setDuplicateWarning(false);
    if (nextText.trim()) {
      applyParsedFields(nextText, null);
    }
  };

  const handleUploadLogFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      setShowLogPanel(true);
      handleBattleLogChange(content);
    } catch {
      setErrorMessage('Não foi possível ler o arquivo selecionado.');
    } finally {
      event.target.value = '';
    }
  };

  const handleSwapPerspective = () => {
    if (!activeOpponentPlayer || !battleLog.trim()) return;
    setSelfPlayerOverride(activeOpponentPlayer);
    applyParsedFields(battleLog, activeOpponentPlayer);
  };

  const handleQuickCreateInferredArchetype = async (name: string) => {
    if (!onCreateArchetype || !name.trim() || creatingArchetype) return;
    setCreatingArchetype(true);
    setErrorMessage('');
    try {
      const created = await onCreateArchetype(name.trim());
      setOpponentArchetypeId(created.id);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Não foi possível cadastrar o arquétipo detectado.',
      );
    } finally {
      setCreatingArchetype(false);
    }
  };

  const handleDeckChange = (nextDeckId: string) => {
    setDeckId(nextDeckId);
    const latest = getLatestVersionForDeck(nextDeckId, versions);
    setDeckVersionId(latest?.id ?? '');
    setDuplicateWarning(false);
    setConfirmDuplicate(false);
  };

  const handleAddArchetype = async () => {
    if (!onCreateArchetype) return;
    const trimmed = newArchetypeName.trim();
    if (!trimmed) {
      setErrorMessage('Informe o nome do novo arquétipo.');
      return;
    }

    const existing = archetypes.find(
      (a) => a.name.trim().toLowerCase() === trimmed.toLowerCase(),
    );
    if (existing) {
      setOpponentArchetypeId(existing.id);
      setAddingArchetype(false);
      setNewArchetypeName('');
      setErrorMessage('');
      return;
    }

    setCreatingArchetype(true);
    setErrorMessage('');
    try {
      const created = await onCreateArchetype(trimmed);
      setOpponentArchetypeId(created.id);
      setAddingArchetype(false);
      setNewArchetypeName('');
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Não foi possível criar o arquétipo.',
      );
    } finally {
      setCreatingArchetype(false);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;

    if (!deckId || !deckVersionId || !opponentArchetypeId || !playedAt) {
      setErrorMessage(
        'Selecione a data, o deck, a versão e o arquétipo adversário.',
      );
      return;
    }

    const parsedTurnOrder: TurnOrder =
      turnOrder === 'none' ? null : turnOrder;
    const normalizedNotes = notes.trim() || undefined;
    const normalizedBattleLog = battleLog.trim() || undefined;

    // Detecção de possível envio duplicado (mesmo dia, versão, adversário, resultado, ambiente e ordem)
    if (!isEditing && !confirmDuplicate) {
      const duplicateFound = recentMatches.some(
        (m) =>
          m.playedAt === playedAt &&
          m.deckId === deckId &&
          m.deckVersionId === deckVersionId &&
          m.opponentArchetypeId === opponentArchetypeId &&
          m.result === result &&
          m.environment === environment &&
          (m.turnOrder ?? null) === parsedTurnOrder &&
          (m.notes?.trim() || undefined) === normalizedNotes &&
          (m.battleLog?.trim() || undefined) === normalizedBattleLog,
      );

      if (duplicateFound) {
        setDuplicateWarning(true);
        return;
      }
    }

    setIsSubmitting(true);
    setErrorMessage('');
    try {
      await onSubmitMatch(
        {
          playedAt,
          deckId,
          deckVersionId,
          opponentArchetypeId,
          result,
          environment,
          turnOrder: parsedTurnOrder,
          notes: normalizedNotes,
          battleLog: normalizedBattleLog,
        },
        editingMatch?.id,
      );
      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Falha ao salvar a partida. Tente novamente.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const latestVersionId = availableVersions[0]?.id;
  const selfStats =
    parsedLog && activeSelfPlayer
      ? parsedLog.playerStats[activeSelfPlayer]
      : null;
  const oppStats =
    parsedLog && activeOpponentPlayer
      ? parsedLog.playerStats[activeOpponentPlayer]
      : null;

  const canSuggestCreateOppArchetype = Boolean(
    onCreateArchetype &&
      derivedLogInfo?.opponentArchetypeName &&
      derivedLogInfo.opponentArchetypeName !== 'Desconhecido' &&
      !derivedLogInfo.matchedOpponentArchetypeId &&
      !archetypes.some(
        (a) =>
          a.name.trim().toLowerCase() ===
          derivedLogInfo.opponentArchetypeName!.trim().toLowerCase(),
      ),
  );

  return (
    <ModalSheet
      open={open}
      onClose={isSubmitting ? () => {} : onClose}
      maxWidthClass="md:max-w-xl"
      title={isEditing ? 'Editar partida' : 'Registrar partida'}
      subtitle={
        isEditing
          ? 'Atualize os dados ou o log da partida selecionada.'
          : 'Importe um log do TCG Live ou preencha manualmente.'
      }
    >
      {decks.length === 0 ? (
        <div className="py-4 text-sm text-slate-600 dark:text-slate-300 space-y-4">
          <p>
            Cadastre pelo menos um deck na aba <strong>Meus decks</strong> antes
            de registrar uma partida.
          </p>
          <Button variant="secondary" fullWidth onClick={onClose}>
            Entendi
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Painel de importação de log do TCG Live */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowLogPanel((prev) => !prev)}
              aria-expanded={showLogPanel}
              className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-100/70 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                <FileText
                  className="h-4 w-4 text-blue-700 dark:text-blue-400 shrink-0"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Importar log do TCG Live (.txt)
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {battleLog.trim()
                      ? parsedLog?.valid
                        ? `${parsedLog.totalTurns} turnos · ${activeSelfPlayer ?? 'Jogador'} vs ${activeOpponentPlayer ?? 'Adversário'}`
                        : 'Texto anexado'
                      : 'Preenche resultado, ordem de turno e deck automaticamente'}
                  </p>
                </div>
              </div>
              {showLogPanel ? (
                <ChevronUp
                  className="h-4 w-4 text-slate-500 dark:text-slate-400 shrink-0"
                  aria-hidden="true"
                />
              ) : (
                <ChevronDown
                  className="h-4 w-4 text-slate-500 dark:text-slate-400 shrink-0"
                  aria-hidden="true"
                />
              )}
            </button>

            {showLogPanel && (
              <div className="px-3.5 pb-3.5 pt-2 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".txt,text/plain"
                      onChange={handleUploadLogFile}
                      className="sr-only"
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Enviar .txt</span>
                    </Button>
                    {battleLog.trim() && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleBattleLogChange('')}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Limpar log</span>
                      </Button>
                    )}
                  </div>

                  {parsedLog?.valid && parsedLog.players.length === 2 && (
                    <button
                      type="button"
                      onClick={handleSwapPerspective}
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300 cursor-pointer"
                    >
                      <ArrowLeftRight
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                      <span>Você ↔ Adversário</span>
                    </button>
                  )}
                </div>

                <Textarea
                  id="match-battle-log"
                  aria-label="Texto do log da partida do TCG Live"
                  rows={4}
                  placeholder="Cole aqui o log completo exportado do Pokémon TCG Live..."
                  value={battleLog}
                  onChange={(e) => handleBattleLogChange(e.target.value)}
                  className="font-mono text-xs"
                />

                {!battleLogSchemaReady && battleLog.trim() && (
                  <p className="text-[11px] text-amber-800 dark:text-amber-300 leading-relaxed">
                    Os campos foram preenchidos, mas para armazenar o log
                    completo execute a migração{' '}
                    <code className="font-mono">
                      202612180003_battle_logs.sql
                    </code>{' '}
                    no Supabase.
                  </p>
                )}

                {parsedLog && battleLog.trim() && (
                  <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 space-y-2">
                    {parsedLog.valid ? (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
                            <Sparkles
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            <span>
                              Log reconhecido ({parsedLog.totalTurns} turnos)
                            </span>
                          </span>
                          <span className="text-slate-500 dark:text-slate-400">
                            Vencedor: <strong>{parsedLog.winner ?? '—'}</strong>
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <DeckSprites
                              name={
                                selfStats?.inferredArchetype ?? 'Desconhecido'
                              }
                              size="sm"
                            />
                            <div className="min-w-0">
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                Você: <strong>{activeSelfPlayer}</strong>
                              </p>
                              <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                                {selfStats?.inferredArchetype ?? 'Desconhecido'}{' '}
                                · {selfStats?.kosScored ?? 0} KO
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 min-w-0">
                            <DeckSprites
                              name={
                                oppStats?.inferredArchetype ?? 'Desconhecido'
                              }
                              size="sm"
                            />
                            <div className="min-w-0">
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                Adversário:{' '}
                                <strong>{activeOpponentPlayer}</strong>
                              </p>
                              <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                                {oppStats?.inferredArchetype ?? 'Desconhecido'}{' '}
                                · {oppStats?.kosScored ?? 0} KO
                              </p>
                            </div>
                          </div>
                        </div>

                        {canSuggestCreateOppArchetype &&
                          derivedLogInfo?.opponentArchetypeName && (
                            <div className="pt-1.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                Arquétipo adversário ainda não cadastrado.
                              </span>
                              <button
                                type="button"
                                disabled={creatingArchetype}
                                onClick={() =>
                                  void handleQuickCreateInferredArchetype(
                                    derivedLogInfo.opponentArchetypeName!,
                                  )
                                }
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                              >
                                <Plus
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                                <span>
                                  {creatingArchetype
                                    ? 'Salvando...'
                                    : `Cadastrar "${derivedLogInfo.opponentArchetypeName}"`}
                                </span>
                              </button>
                            </div>
                          )}
                      </>
                    ) : (
                      <p className="text-xs text-amber-800 dark:text-amber-300">
                        Formato de log não reconhecido automaticamente. O texto
                        ainda será salvo com a partida.
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField id="match-date" label="Data" required>
              <Input
                id="match-date"
                type="date"
                value={playedAt}
                onChange={(e) => {
                  setPlayedAt(e.target.value);
                  setDuplicateWarning(false);
                }}
                required
              />
            </FormField>

            <FormField id="match-environment" label="Ambiente" required>
              <SegmentedControl
                ariaLabel="Ambiente da partida"
                value={environment}
                onChange={(val) => {
                  setEnvironment(val);
                  setDuplicateWarning(false);
                }}
                options={[
                  { value: 'live', label: 'TCG Live' },
                  { value: 'in_person', label: 'Presencial' },
                ]}
              />
            </FormField>
          </div>

          <FormField id="match-deck" label="Seu deck" required>
            <div className="flex items-center gap-2.5">
              {(() => {
                const selectedDeck = decks.find((d) => d.id === deckId);
                const selectedVer = availableVersions.find(
                  (v) => v.id === deckVersionId,
                );
                return selectedDeck ? (
                  <DeckSprites
                    name={selectedDeck.name}
                    archetype={selectedDeck.archetype}
                    cardList={selectedVer?.cardList}
                    size="sm"
                  />
                ) : null;
              })()}
              <div className="flex-1 min-w-0">
                <Select
                  id="match-deck"
                  value={deckId}
                  onChange={(e) => handleDeckChange(e.target.value)}
                  required
                >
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
            id="match-version"
            label="Versão da lista"
            hint="Você pode selecionar uma versão anterior se jogou com ela."
            required
          >
            <Select
              id="match-version"
              value={deckVersionId}
              onChange={(e) => {
                setDeckVersionId(e.target.value);
                setDuplicateWarning(false);
              }}
              required
            >
              {availableVersions.map((ver) => (
                <option key={ver.id} value={ver.id}>
                  {ver.id === latestVersionId
                    ? `${ver.name} (mais recente)`
                    : ver.name}
                </option>
              ))}
            </Select>
          </FormField>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="match-opponent"
                className="text-sm font-medium text-slate-800 dark:text-slate-200"
              >
                Arquétipo adversário
                <span
                  className="text-red-700 dark:text-red-400 ml-0.5"
                  aria-hidden="true"
                >
                  *
                </span>
              </label>

              {onCreateArchetype && (
                <button
                  type="button"
                  onClick={() => {
                    setAddingArchetype((prev) => !prev);
                    setErrorMessage('');
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-700 dark:focus-visible:outline-blue-400"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{addingArchetype ? 'Cancelar' : 'Novo arquétipo'}</span>
                </button>
              )}
            </div>

            {addingArchetype ? (
              <div className="flex items-center gap-2">
                <Input
                  aria-label="Nome do novo arquétipo"
                  placeholder="Ex.: Snorlax Stall"
                  value={newArchetypeName}
                  onChange={(e) => setNewArchetypeName(e.target.value)}
                />
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleAddArchetype}
                  disabled={creatingArchetype}
                >
                  {creatingArchetype ? 'Salvando...' : 'Adicionar'}
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2.5">
                {(() => {
                  const selectedArch = sortedArchetypes.find(
                    (a) => a.id === opponentArchetypeId,
                  );
                  return selectedArch ? (
                    <DeckSprites
                      name={selectedArch.name}
                      isUnknown={selectedArch.isUnknown}
                      size="sm"
                    />
                  ) : null;
                })()}
                <div className="flex-1 min-w-0">
                  <Select
                    id="match-opponent"
                    value={opponentArchetypeId}
                    onChange={(e) => {
                      setOpponentArchetypeId(e.target.value);
                      setDuplicateWarning(false);
                    }}
                    required
                  >
                    {sortedArchetypes.map((arch) => (
                      <option key={arch.id} value={arch.id}>
                        {arch.name}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField id="match-result" label="Resultado" required>
              <SegmentedControl
                ariaLabel="Resultado da partida"
                value={result}
                onChange={(val) => {
                  setResult(val);
                  setDuplicateWarning(false);
                }}
                options={[
                  { value: 'win', label: 'Vitória' },
                  { value: 'loss', label: 'Derrota' },
                  { value: 'draw', label: 'Empate' },
                ]}
              />
            </FormField>

            <FormField id="match-turn-order" label="Posição inicial">
              <SegmentedControl
                ariaLabel="Posição inicial"
                value={turnOrder}
                onChange={(val) => {
                  setTurnOrder(val);
                  setDuplicateWarning(false);
                }}
                options={[
                  { value: 'none', label: 'Não informada' },
                  { value: 'first', label: '1º' },
                  { value: 'second', label: '2º' },
                ]}
              />
            </FormField>
          </div>

          <FormField id="match-notes" label="Anotações">
            <Textarea
              id="match-notes"
              placeholder="Ex.: errei a sequência de busca no turno 2 ou faltou energia."
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
                setDuplicateWarning(false);
              }}
            />
          </FormField>

          {duplicateWarning && (
            <div
              role="alert"
              className="rounded-lg border border-amber-300 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/50 p-3 text-xs text-amber-900 dark:text-amber-200 space-y-2"
            >
              <p className="font-medium">
                Já existe uma partida idêntica registrada em{' '}
                {formatDateBR(playedAt)} ({formatResultLabel(result)}).
              </p>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmDuplicate}
                  onChange={(e) => setConfirmDuplicate(e.target.checked)}
                  className="h-4 w-4 rounded border-amber-400 text-blue-700"
                />
                <span>
                  Confirmar que é uma segunda partida igual (não duplicada)
                </span>
              </label>
            </div>
          )}

          {errorMessage && (
            <p className="text-xs text-red-700 dark:text-red-400" role="alert">
              {errorMessage}
            </p>
          )}

          <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
            <Button
              variant="secondary"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancelar
            </Button>
            <Button type="submit" variant="primary" disabled={isSubmitting}>
              {isSubmitting
                ? 'Salvando...'
                : isEditing
                  ? 'Salvar alterações'
                  : 'Salvar partida'}
            </Button>
          </div>
        </form>
      )}
    </ModalSheet>
  );
}
