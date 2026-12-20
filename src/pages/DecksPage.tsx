import {
  ChevronDown,
  ChevronUp,
  GitCompareArrows,
  Layers,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { Button } from '../components/ui/Button';
import { DeckSprites } from '../components/ui/DeckSprites';
import { EmptyState } from '../components/ui/EmptyState';
import { FormField, Input, Select, Textarea } from '../components/ui/FormField';
import { ModalSheet } from '../components/ui/ModalSheet';
import type {
  CreateDeckInput,
  CreateVersionInput,
  Deck,
  DeckVersion,
  MatchRecord,
  UpdateDeckInput,
  UpdateVersionInput,
} from '../types/tcg';
import { computeDeckListDiff } from '../utils/deckDiff';
import { formatDateBR, formatPercentBR } from '../utils/formatters';
import { computeSummaryStats } from '../utils/stats';

interface DecksPageProps {
  decks: Deck[];
  versions: DeckVersion[];
  matches: MatchRecord[];
  onCreateDeck: (payload: CreateDeckInput) => Promise<void>;
  onUpdateDeck: (deckId: string, payload: UpdateDeckInput) => Promise<void>;
  onDeleteDeck: (
    deckId: string,
    deleteLinkedMatches: boolean,
  ) => Promise<void>;
  onCreateVersion: (payload: CreateVersionInput) => Promise<void>;
  onUpdateVersion: (
    versionId: string,
    payload: UpdateVersionInput,
  ) => Promise<void>;
  onDeleteVersion: (versionId: string) => Promise<void>;
}

export function DecksPage({
  decks,
  versions,
  matches,
  onCreateDeck,
  onUpdateDeck,
  onDeleteDeck,
  onCreateVersion,
  onUpdateVersion,
  onDeleteVersion,
}: DecksPageProps) {
  const [expandedVersionId, setExpandedVersionId] = useState<string | null>(
    versions[0]?.id ?? null,
  );

  // Modal de criar / editar deck
  const [isDeckModalOpen, setIsDeckModalOpen] = useState(false);
  const [editingDeck, setEditingDeck] = useState<Deck | null>(null);
  const [deckName, setDeckName] = useState('');
  const [deckArchetype, setDeckArchetype] = useState('');
  const [versionName, setVersionName] = useState('v1.0 Lista inicial');
  const [changeReason, setChangeReason] = useState('');
  const [cardList, setCardList] = useState('');
  const [deckFormError, setDeckFormError] = useState('');
  const [savingDeck, setSavingDeck] = useState(false);

  // Modal de exclusão de deck
  const [deckToDelete, setDeckToDelete] = useState<Deck | null>(null);
  const [deleteDeckWithMatches, setDeleteDeckWithMatches] = useState(false);
  const [deletingDeck, setDeletingDeck] = useState(false);
  const [deleteDeckError, setDeleteDeckError] = useState('');

  // Modal de criar / editar versão
  const [versionTargetDeck, setVersionTargetDeck] = useState<Deck | null>(null);
  const [editingVersion, setEditingVersion] = useState<DeckVersion | null>(
    null,
  );
  const [nextVersionName, setNextVersionName] = useState('');
  const [nextChangeReason, setNextChangeReason] = useState('');
  const [nextCardList, setNextCardList] = useState('');
  const [versionFormError, setVersionFormError] = useState('');
  const [savingVersion, setSavingVersion] = useState(false);

  // Modal de exclusão de versão
  const [versionToDelete, setVersionToDelete] = useState<DeckVersion | null>(
    null,
  );
  const [deletingVersion, setDeletingVersion] = useState(false);
  const [deleteVersionError, setDeleteVersionError] = useState('');

  // Modal de comparação entre versões
  const [compareDeck, setCompareDeck] = useState<Deck | null>(null);
  const [compareBaseVersionId, setCompareBaseVersionId] = useState('');
  const [compareTargetVersionId, setCompareTargetVersionId] = useState('');

  const openCreateDeckModal = () => {
    setEditingDeck(null);
    setDeckName('');
    setDeckArchetype('');
    setVersionName('v1.0 Lista inicial');
    setChangeReason('');
    setCardList('');
    setDeckFormError('');
    setIsDeckModalOpen(true);
  };

  const openEditDeckModal = (deck: Deck) => {
    setEditingDeck(deck);
    setDeckName(deck.name);
    setDeckArchetype(deck.archetype);
    setDeckFormError('');
    setIsDeckModalOpen(true);
  };

  const handleSaveDeckSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (savingDeck) return;

    if (!deckName.trim() || !deckArchetype.trim()) {
      setDeckFormError('Preencha o nome do deck e o arquétipo principal.');
      return;
    }

    if (!editingDeck && !versionName.trim()) {
      setDeckFormError('Informe o nome da versão inicial.');
      return;
    }

    setSavingDeck(true);
    setDeckFormError('');
    try {
      if (editingDeck) {
        await onUpdateDeck(editingDeck.id, {
          name: deckName.trim(),
          archetype: deckArchetype.trim(),
        });
      } else {
        await onCreateDeck({
          name: deckName.trim(),
          archetype: deckArchetype.trim(),
          initialVersionName: versionName.trim(),
          cardList: cardList.trim() || undefined,
          changeReason: changeReason.trim() || undefined,
        });
      }

      setIsDeckModalOpen(false);
      setEditingDeck(null);
    } catch (err) {
      setDeckFormError(
        err instanceof Error
          ? err.message
          : 'Não foi possível salvar o deck. Tente novamente.',
      );
    } finally {
      setSavingDeck(false);
    }
  };

  const openDeleteDeckModal = (deck: Deck) => {
    setDeckToDelete(deck);
    setDeleteDeckWithMatches(false);
    setDeleteDeckError('');
  };

  const handleConfirmDeleteDeck = async () => {
    if (!deckToDelete || deletingDeck) return;

    const linkedMatchesCount = matches.filter(
      (m) => m.deckId === deckToDelete.id,
    ).length;

    if (linkedMatchesCount > 0 && !deleteDeckWithMatches) {
      setDeleteDeckError(
        'Marque a confirmação abaixo para excluir também as partidas vinculadas, ou remova as partidas no Histórico antes.',
      );
      return;
    }

    setDeletingDeck(true);
    setDeleteDeckError('');
    try {
      await onDeleteDeck(deckToDelete.id, deleteDeckWithMatches);
      setDeckToDelete(null);
    } catch (err) {
      setDeleteDeckError(
        err instanceof Error
          ? err.message
          : 'Não foi possível excluir o deck.',
      );
    } finally {
      setDeletingDeck(false);
    }
  };

  const openNewVersionModal = (deck: Deck) => {
    const count = versions.filter((v) => v.deckId === deck.id).length;
    setEditingVersion(null);
    setVersionTargetDeck(deck);
    setNextVersionName(`v1.${count}`);
    setNextChangeReason('');
    setNextCardList('');
    setVersionFormError('');
  };

  const openEditVersionModal = (deck: Deck, version: DeckVersion) => {
    setVersionTargetDeck(deck);
    setEditingVersion(version);
    setNextVersionName(version.name);
    setNextChangeReason(version.changeReason ?? '');
    setNextCardList(version.cardList ?? '');
    setVersionFormError('');
  };

  const handleSaveVersionSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!versionTargetDeck || savingVersion) return;

    if (!nextVersionName.trim()) {
      setVersionFormError('Informe o nome da versão.');
      return;
    }

    setSavingVersion(true);
    setVersionFormError('');
    try {
      if (editingVersion) {
        await onUpdateVersion(editingVersion.id, {
          name: nextVersionName.trim(),
          changeReason: nextChangeReason.trim() || undefined,
          cardList: nextCardList.trim() || undefined,
        });
      } else {
        await onCreateVersion({
          deckId: versionTargetDeck.id,
          name: nextVersionName.trim(),
          changeReason: nextChangeReason.trim() || undefined,
          cardList: nextCardList.trim() || undefined,
        });
      }
      setVersionTargetDeck(null);
      setEditingVersion(null);
    } catch (err) {
      setVersionFormError(
        err instanceof Error
          ? err.message
          : 'Não foi possível salvar a versão.',
      );
    } finally {
      setSavingVersion(false);
    }
  };

  const handleConfirmDeleteVersion = async () => {
    if (!versionToDelete || deletingVersion) return;
    setDeletingVersion(true);
    setDeleteVersionError('');
    try {
      await onDeleteVersion(versionToDelete.id);
      setVersionToDelete(null);
    } catch (err) {
      setDeleteVersionError(
        err instanceof Error
          ? err.message
          : 'Não foi possível excluir a versão.',
      );
    } finally {
      setDeletingVersion(false);
    }
  };

  const deckDeleteMatchesCount = deckToDelete
    ? matches.filter((m) => m.deckId === deckToDelete.id).length
    : 0;

  const versionDeleteMatchesCount = versionToDelete
    ? matches.filter((m) => m.deckVersionId === versionToDelete.id).length
    : 0;

  const versionDeleteSiblingCount = versionToDelete
    ? versions.filter((v) => v.deckId === versionToDelete.deckId).length
    : 0;

  const openCompareModal = (deck: Deck) => {
    const deckVersions = versions
      .filter((v) => v.deckId === deck.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (deckVersions.length < 2) return;
    setCompareDeck(deck);
    setCompareTargetVersionId(deckVersions[0].id);
    setCompareBaseVersionId(deckVersions[1].id);
  };

  const compareDeckVersions = useMemo(() => {
    if (!compareDeck) return [];
    return versions
      .filter((v) => v.deckId === compareDeck.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [compareDeck, versions]);

  const baseCompareVersion = useMemo(
    () => compareDeckVersions.find((v) => v.id === compareBaseVersionId) ?? null,
    [compareDeckVersions, compareBaseVersionId],
  );

  const targetCompareVersion = useMemo(
    () =>
      compareDeckVersions.find((v) => v.id === compareTargetVersionId) ?? null,
    [compareDeckVersions, compareTargetVersionId],
  );

  const baseCompareStats = useMemo(
    () =>
      baseCompareVersion
        ? computeSummaryStats(
            matches.filter((m) => m.deckVersionId === baseCompareVersion.id),
          )
        : null,
    [baseCompareVersion, matches],
  );

  const targetCompareStats = useMemo(
    () =>
      targetCompareVersion
        ? computeSummaryStats(
            matches.filter((m) => m.deckVersionId === targetCompareVersion.id),
          )
        : null,
    [targetCompareVersion, matches],
  );

  const versionListDiff = useMemo(() => {
    if (!baseCompareVersion || !targetCompareVersion) return null;
    return computeDeckListDiff(
      baseCompareVersion.cardList,
      targetCompareVersion.cardList,
    );
  }, [baseCompareVersion, targetCompareVersion]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Meus decks
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Crie, edite e organize seus decks e versões preservando o histórico
            de cada lista.
          </p>
        </div>

        <Button onClick={openCreateDeckModal}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Novo deck</span>
        </Button>
      </div>

      {decks.length === 0 ? (
        <EmptyState
          icon={<Layers className="h-5 w-5" aria-hidden="true" />}
          title="Nenhum deck cadastrado"
          description="Crie seu primeiro deck com uma versão inicial para vincular suas partidas e comparar mudanças na lista."
          action={
            <Button onClick={openCreateDeckModal}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Cadastrar primeiro deck</span>
            </Button>
          }
        />
      ) : (
        <div className="space-y-6">
          {decks.map((deck) => {
            const deckVersions = versions
              .filter((v) => v.deckId === deck.id)
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            const deckMatches = matches.filter((m) => m.deckId === deck.id);
            const deckStats = computeSummaryStats(deckMatches);

            return (
              <section
                key={deck.id}
                aria-labelledby={`deck-title-${deck.id}`}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
              >
                <div className="p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <DeckSprites
                      name={deck.name}
                      archetype={deck.archetype}
                      cardList={deckVersions[0]?.cardList}
                      size="md"
                    />
                    <div className="min-w-0">
                      <h2
                        id={`deck-title-${deck.id}`}
                        className="text-lg font-semibold text-slate-900 dark:text-slate-100 truncate"
                      >
                        {deck.name}
                      </h2>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                        <span>{deck.archetype}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {deckVersions.length}{' '}
                          {deckVersions.length === 1 ? 'versão' : 'versões'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Criado em {formatDateBR(deck.createdAt)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 shrink-0">
                    <div className="text-left lg:text-right mr-2">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Desempenho geral
                      </p>
                      <p className="text-base font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {deckStats.total > 0
                          ? `${formatPercentBR(deckStats.winRate)} (${deckStats.wins}-${deckStats.losses}-${deckStats.draws})`
                          : 'Sem partidas'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {deckVersions.length >= 2 && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => openCompareModal(deck)}
                        >
                          <GitCompareArrows
                            className="h-4 w-4"
                            aria-hidden="true"
                          />
                          <span>Comparar versões</span>
                        </Button>
                      )}

                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => openNewVersionModal(deck)}
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        <span>Nova versão</span>
                      </Button>

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openEditDeckModal(deck)}
                        aria-label={`Editar deck ${deck.name}`}
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                        <span>Editar</span>
                      </Button>

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openDeleteDeckModal(deck)}
                        aria-label={`Excluir deck ${deck.name}`}
                        className="text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60 hover:text-red-800 dark:hover:text-red-300"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        <span>Excluir</span>
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Lista de versões separada por divisórias sutis */}
                <div className="border-t border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800">
                  {deckVersions.map((ver, index) => {
                    const verMatches = deckMatches.filter(
                      (m) => m.deckVersionId === ver.id,
                    );
                    const verStats = computeSummaryStats(verMatches);
                    const isExpanded = expandedVersionId === ver.id;
                    const isLatest = index === 0;

                    return (
                      <div
                        key={ver.id}
                        className="px-5 py-4 bg-slate-50/40 dark:bg-slate-800/30"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-baseline gap-2">
                              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                {ver.name}
                              </h3>
                              {isLatest && (
                                <span className="text-xs font-medium text-blue-700 dark:text-blue-400">
                                  Mais recente
                                </span>
                              )}
                              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                                {formatDateBR(ver.createdAt)}
                              </span>
                            </div>
                            {ver.changeReason && (
                              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                                {ver.changeReason}
                              </p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 shrink-0">
                            <span className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300 mr-1">
                              {verStats.total > 0
                                ? `${verStats.total} jogos · ${formatPercentBR(verStats.winRate)}`
                                : '0 jogos'}
                            </span>

                            {ver.cardList ? (
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() =>
                                  setExpandedVersionId(
                                    isExpanded ? null : ver.id,
                                  )
                                }
                                aria-expanded={isExpanded}
                              >
                                <span>
                                  {isExpanded ? 'Ocultar lista' : 'Ver lista'}
                                </span>
                                {isExpanded ? (
                                  <ChevronUp
                                    className="h-4 w-4"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <ChevronDown
                                    className="h-4 w-4"
                                    aria-hidden="true"
                                  />
                                )}
                              </Button>
                            ) : (
                              <span className="text-xs text-slate-400 dark:text-slate-500 px-1">
                                Sem lista
                              </span>
                            )}

                            <button
                              type="button"
                              onClick={() => openEditVersionModal(deck, ver)}
                              aria-label={`Editar versão ${ver.name}`}
                              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setDeleteVersionError('');
                                setVersionToDelete(ver);
                              }}
                              aria-label={`Excluir versão ${ver.name}`}
                              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/60 hover:text-red-700 dark:hover:text-red-400 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-red-600"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        {isExpanded && ver.cardList && (
                          <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800">
                            <pre className="text-xs font-mono text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed overflow-x-auto">
                              {ver.cardList}
                            </pre>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Modal de criação / edição de deck */}
      <ModalSheet
        open={isDeckModalOpen}
        onClose={savingDeck ? () => {} : () => setIsDeckModalOpen(false)}
        title={editingDeck ? 'Editar deck' : 'Cadastrar novo deck'}
        subtitle={
          editingDeck
            ? 'Atualize o nome ou o arquétipo principal do deck.'
            : 'Crie um deck com sua primeira versão de lista.'
        }
      >
        <form onSubmit={handleSaveDeckSubmit} noValidate className="space-y-4">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 px-3.5 py-2.5 flex items-center gap-3">
            <DeckSprites
              name={deckName}
              archetype={deckArchetype}
              cardList={cardList}
              size="md"
            />
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                {deckName.trim() || 'Prévia do ícone pixelado'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {deckArchetype.trim() ||
                  'Detectado pelo arquétipo, nome ou lista'}
              </p>
            </div>
          </div>

          <FormField id="new-deck-name" label="Nome do deck" required>
            <Input
              id="new-deck-name"
              placeholder="Ex.: Dragapult ex / Pidgeot"
              value={deckName}
              onChange={(e) => setDeckName(e.target.value)}
            />
          </FormField>

          <FormField
            id="new-deck-archetype"
            label="Arquétipo principal"
            required
          >
            <Input
              id="new-deck-archetype"
              placeholder="Ex.: Dragapult ex"
              value={deckArchetype}
              onChange={(e) => setDeckArchetype(e.target.value)}
            />
          </FormField>

          {!editingDeck && (
            <>
              <FormField id="new-deck-version" label="Versão inicial" required>
                <Input
                  id="new-deck-version"
                  placeholder="Ex.: v1.0 Lista base"
                  value={versionName}
                  onChange={(e) => setVersionName(e.target.value)}
                />
              </FormField>

              <FormField id="new-deck-reason" label="Motivo ou observação">
                <Input
                  id="new-deck-reason"
                  placeholder="Ex.: Primeira lista para treinos da semana"
                  value={changeReason}
                  onChange={(e) => setChangeReason(e.target.value)}
                />
              </FormField>

              <FormField id="new-deck-list" label="Lista de cartas">
                <Textarea
                  id="new-deck-list"
                  rows={5}
                  placeholder="Cole sua lista exportada do TCG Live aqui"
                  value={cardList}
                  onChange={(e) => setCardList(e.target.value)}
                />
              </FormField>
            </>
          )}

          {deckFormError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/50 px-3 py-2 text-xs text-red-800 dark:text-red-300"
            >
              {deckFormError}
            </div>
          )}

          <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
            <Button
              variant="secondary"
              onClick={() => setIsDeckModalOpen(false)}
              disabled={savingDeck}
            >
              Cancelar
            </Button>
            <Button type="submit" variant="primary" disabled={savingDeck}>
              {savingDeck
                ? 'Salvando...'
                : editingDeck
                  ? 'Salvar alterações'
                  : 'Salvar deck'}
            </Button>
          </div>
        </form>
      </ModalSheet>

      {/* Modal de criação / edição de versão */}
      <ModalSheet
        open={Boolean(versionTargetDeck)}
        onClose={
          savingVersion
            ? () => {}
            : () => {
                setVersionTargetDeck(null);
                setEditingVersion(null);
              }
        }
        title={editingVersion ? 'Editar versão' : 'Nova versão do deck'}
        subtitle={
          versionTargetDeck
            ? editingVersion
              ? `${versionTargetDeck.name} — ajuste o nome, motivo ou lista salva.`
              : `${versionTargetDeck.name} — o histórico das versões anteriores será preservado.`
            : undefined
        }
      >
        <form
          onSubmit={handleSaveVersionSubmit}
          noValidate
          className="space-y-4"
        >
          <FormField id="next-version-name" label="Nome da versão" required>
            <Input
              id="next-version-name"
              placeholder="Ex.: v1.1 +2 Nest Ball"
              value={nextVersionName}
              onChange={(e) => setNextVersionName(e.target.value)}
            />
          </FormField>

          <FormField id="next-version-reason" label="Motivo da mudança">
            <Input
              id="next-version-reason"
              placeholder="Ex.: Mais consistência contra Regidrago"
              value={nextChangeReason}
              onChange={(e) => setNextChangeReason(e.target.value)}
            />
          </FormField>

          <FormField id="next-version-list" label="Lista de cartas">
            <Textarea
              id="next-version-list"
              rows={5}
              placeholder="Cole a lista atualizada ou anote as alterações"
              value={nextCardList}
              onChange={(e) => setNextCardList(e.target.value)}
            />
          </FormField>

          {versionFormError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/50 px-3 py-2 text-xs text-red-800 dark:text-red-300"
            >
              {versionFormError}
            </div>
          )}

          <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
            <Button
              variant="secondary"
              onClick={() => {
                setVersionTargetDeck(null);
                setEditingVersion(null);
              }}
              disabled={savingVersion}
            >
              Cancelar
            </Button>
            <Button type="submit" variant="primary" disabled={savingVersion}>
              {savingVersion
                ? 'Salvando...'
                : editingVersion
                  ? 'Salvar alterações'
                  : 'Salvar versão'}
            </Button>
          </div>
        </form>
      </ModalSheet>

      {/* Modal de confirmação de exclusão de deck */}
      <ModalSheet
        open={Boolean(deckToDelete)}
        onClose={deletingDeck ? () => {} : () => setDeckToDelete(null)}
        title="Excluir deck"
        subtitle="Esta ação remove o deck e todas as suas versões."
      >
        {deckToDelete && (
          <div className="space-y-4">
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3.5 text-sm space-y-1">
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                {deckToDelete.name}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {deckToDelete.archetype} ·{' '}
                {
                  versions.filter((v) => v.deckId === deckToDelete.id).length
                }{' '}
                versão(ões) · {deckDeleteMatchesCount} partida(s) vinculada(s)
              </p>
            </div>

            {deckDeleteMatchesCount > 0 && (
              <div className="rounded-lg border border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-900 dark:text-amber-300 space-y-2">
                <p className="font-medium">
                  Existem {deckDeleteMatchesCount} partida(s) registrada(s) com
                  este deck no Histórico.
                </p>
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={deleteDeckWithMatches}
                    onChange={(e) => {
                      setDeleteDeckWithMatches(e.target.checked);
                      setDeleteDeckError('');
                    }}
                    className="mt-0.5 h-4 w-4 rounded border-amber-400 dark:border-amber-600 text-red-700"
                  />
                  <span>
                    Excluir também essas {deckDeleteMatchesCount} partida(s) do
                    histórico permanentemente.
                  </span>
                </label>
              </div>
            )}

            {deleteDeckError && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/50 px-3 py-2 text-xs text-red-800 dark:text-red-300"
              >
                {deleteDeckError}
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
              <Button
                variant="secondary"
                onClick={() => setDeckToDelete(null)}
                disabled={deletingDeck}
              >
                Cancelar
              </Button>
              <Button
                variant="danger"
                onClick={handleConfirmDeleteDeck}
                disabled={deletingDeck}
              >
                {deletingDeck ? 'Excluindo...' : 'Confirmar exclusão'}
              </Button>
            </div>
          </div>
        )}
      </ModalSheet>

      {/* Modal de confirmação de exclusão de versão */}
      <ModalSheet
        open={Boolean(versionToDelete)}
        onClose={deletingVersion ? () => {} : () => setVersionToDelete(null)}
        title="Excluir versão"
        subtitle="Remova uma versão que não possui partidas vinculadas."
      >
        {versionToDelete && (
          <div className="space-y-4">
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3.5 text-sm space-y-1">
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                {versionToDelete.name}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Criada em {formatDateBR(versionToDelete.createdAt)} ·{' '}
                {versionDeleteMatchesCount} partida(s) vinculada(s)
              </p>
            </div>

            {versionDeleteSiblingCount <= 1 ? (
              <div
                role="alert"
                className="rounded-lg border border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/40 px-3 py-2.5 text-xs text-amber-900 dark:text-amber-300"
              >
                Um deck precisa manter pelo menos uma versão. Para remover esta
                lista, crie outra versão antes ou exclua o deck inteiro.
              </div>
            ) : versionDeleteMatchesCount > 0 ? (
              <div
                role="alert"
                className="rounded-lg border border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/40 px-3 py-2.5 text-xs text-amber-900 dark:text-amber-300"
              >
                Esta versão possui {versionDeleteMatchesCount} partida(s)
                vinculada(s) no Histórico. Edite ou exclua essas partidas no
                Histórico antes de remover a versão.
              </div>
            ) : null}

            {deleteVersionError && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/50 px-3 py-2 text-xs text-red-800 dark:text-red-300"
              >
                {deleteVersionError}
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
              <Button
                variant="secondary"
                onClick={() => setVersionToDelete(null)}
                disabled={deletingVersion}
              >
                Cancelar
              </Button>
              <Button
                variant="danger"
                onClick={handleConfirmDeleteVersion}
                disabled={
                  deletingVersion ||
                  versionDeleteSiblingCount <= 1 ||
                  versionDeleteMatchesCount > 0
                }
              >
                {deletingVersion ? 'Excluindo...' : 'Confirmar exclusão'}
              </Button>
            </div>
          </div>
        )}
      </ModalSheet>

      {/* Modal de comparação entre versões do deck */}
      <ModalSheet
        open={Boolean(compareDeck)}
        onClose={() => setCompareDeck(null)}
        title="Comparar versões"
        subtitle={
          compareDeck
            ? `${compareDeck.name} — veja as mudanças de cartas e o desempenho de cada lista.`
            : undefined
        }
      >
        {compareDeck && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField id="compare-base-version" label="Versão base (A)">
                <Select
                  id="compare-base-version"
                  value={compareBaseVersionId}
                  onChange={(e) => setCompareBaseVersionId(e.target.value)}
                >
                  {compareDeckVersions.map((ver) => (
                    <option key={ver.id} value={ver.id}>
                      {ver.name}
                    </option>
                  ))}
                </Select>
              </FormField>

              <FormField id="compare-target-version" label="Versão comparada (B)">
                <Select
                  id="compare-target-version"
                  value={compareTargetVersionId}
                  onChange={(e) => setCompareTargetVersionId(e.target.value)}
                >
                  {compareDeckVersions.map((ver) => (
                    <option key={ver.id} value={ver.id}>
                      {ver.name}
                    </option>
                  ))}
                </Select>
              </FormField>
            </div>

            {baseCompareStats && targetCompareStats && baseCompareVersion && targetCompareVersion && (
              <div className="grid grid-cols-2 divide-x divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3.5">
                <div className="pr-3">
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {baseCompareVersion.name}
                  </p>
                  <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {baseCompareStats.total > 0
                      ? formatPercentBR(baseCompareStats.winRate)
                      : '—'}
                  </p>
                  <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {baseCompareStats.wins}-{baseCompareStats.losses}-
                    {baseCompareStats.draws} ({baseCompareStats.total} jogos)
                  </p>
                </div>

                <div className="pl-3">
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {targetCompareVersion.name}
                  </p>
                  <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {targetCompareStats.total > 0
                      ? formatPercentBR(targetCompareStats.winRate)
                      : '—'}
                  </p>
                  <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {targetCompareStats.wins}-{targetCompareStats.losses}-
                    {targetCompareStats.draws} ({targetCompareStats.total} jogos)
                  </p>
                </div>
              </div>
            )}

            {compareBaseVersionId === compareTargetVersionId ? (
              <p className="text-xs text-slate-600 dark:text-slate-400 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3">
                Selecione duas versões diferentes para visualizar as alterações
                de cartas entre elas.
              </p>
            ) : !baseCompareVersion?.cardList?.trim() ||
              !targetCompareVersion?.cardList?.trim() ? (
              <p className="text-xs text-slate-600 dark:text-slate-400 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3 leading-relaxed">
                Uma ou ambas as versões selecionadas ainda não têm lista de
                cartas salva. Edite a versão para colar a lista exportada do TCG
                Live e ver o comparativo automático.
              </p>
            ) : versionListDiff ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  <span>
                    Base: {versionListDiff.baseTotalCards} cartas · Comparada:{' '}
                    {versionListDiff.targetTotalCards} cartas
                  </span>
                  <span>{versionListDiff.unchangedCount} mantidas</span>
                </div>

                {versionListDiff.added.length === 0 &&
                versionListDiff.removed.length === 0 ? (
                  <p className="text-xs text-slate-600 dark:text-slate-400 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3">
                    Nenhuma diferença encontrada entre as listas salvas.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {versionListDiff.added.length > 0 && (
                      <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/70 dark:bg-emerald-950/40 p-3 space-y-1.5">
                        <p className="text-xs font-semibold text-emerald-900 dark:text-emerald-300">
                          Entraram na {targetCompareVersion.name}
                        </p>
                        <ul className="space-y-1 text-xs font-mono text-emerald-900 dark:text-emerald-200">
                          {versionListDiff.added.map((item) => (
                            <li key={item.key}>
                              +{item.delta} {item.label}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {versionListDiff.removed.length > 0 && (
                      <div className="rounded-lg border border-red-200 dark:border-red-900/70 bg-red-50/70 dark:bg-red-950/40 p-3 space-y-1.5">
                        <p className="text-xs font-semibold text-red-900 dark:text-red-300">
                          Saíram de {baseCompareVersion.name}
                        </p>
                        <ul className="space-y-1 text-xs font-mono text-red-900 dark:text-red-200">
                          {versionListDiff.removed.map((item) => (
                            <li key={item.key}>
                              {item.delta} {item.label}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : null}

            <div className="pt-1 flex justify-end">
              <Button
                variant="secondary"
                onClick={() => setCompareDeck(null)}
              >
                Fechar
              </Button>
            </div>
          </div>
        )}
      </ModalSheet>
    </div>
  );
}
