import { Plus } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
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
  onCreateArchetype,
  onSubmitMatch,
}: QuickMatchModalProps) {
  const isEditing = Boolean(editingMatch);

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

  useEffect(() => {
    if (!open) return;

    setErrorMessage('');
    setDuplicateWarning(false);
    setConfirmDuplicate(false);
    setAddingArchetype(false);
    setNewArchetypeName('');

    if (editingMatch) {
      setDeckId(editingMatch.deckId);
      setDeckVersionId(editingMatch.deckVersionId);
      setOpponentArchetypeId(editingMatch.opponentArchetypeId);
      setPlayedAt(editingMatch.playedAt);
      setResult(editingMatch.result);
      setEnvironment(editingMatch.environment);
      setTurnOrder(editingMatch.turnOrder ?? 'none');
      setNotes(editingMatch.notes ?? '');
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
  }, [open, editingMatch, decks, versions, archetypes, recentMatches, sortedArchetypes]);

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
          (m.notes?.trim() || undefined) === normalizedNotes,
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

  return (
    <ModalSheet
      open={open}
      onClose={isSubmitting ? () => {} : onClose}
      title={isEditing ? 'Editar partida' : 'Registrar partida'}
      subtitle={
        isEditing
          ? 'Atualize os dados da partida selecionada.'
          : 'Último deck usado e versão mais recente pré-selecionados.'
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
                <span className="text-red-700 dark:text-red-400 ml-0.5" aria-hidden="true">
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
                <span>Confirmar que é uma segunda partida igual (não duplicada)</span>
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
