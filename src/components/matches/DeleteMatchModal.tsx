import { useEffect, useState } from 'react';
import type { MatchRecord } from '../../types/tcg';
import {
  formatDateBR,
  formatEnvironmentLabel,
  formatResultLabel,
} from '../../utils/formatters';
import { Button } from '../ui/Button';
import { ModalSheet } from '../ui/ModalSheet';

interface DeleteMatchModalProps {
  match: MatchRecord | null;
  deckName: string;
  versionName: string;
  opponentName: string;
  onClose: () => void;
  onConfirmDelete: (matchId: string) => Promise<void>;
}

export function DeleteMatchModal({
  match,
  deckName,
  versionName,
  opponentName,
  onClose,
  onConfirmDelete,
}: DeleteMatchModalProps) {
  const [deleting, setDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    setErrorMessage('');
  }, [match]);

  const handleConfirm = async () => {
    if (!match || deleting) return;
    setDeleting(true);
    setErrorMessage('');
    try {
      await onConfirmDelete(match.id);
      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Não foi possível excluir a partida.',
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <ModalSheet
      open={Boolean(match)}
      onClose={deleting ? () => {} : onClose}
      title="Excluir partida"
      subtitle="Essa ação remove o registro permanentemente e atualiza os indicadores."
    >
      {match && (
        <div className="space-y-4">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3.5 text-sm space-y-1">
            <p className="font-semibold text-slate-900 dark:text-slate-100">
              {deckName} · {versionName}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              vs {opponentName} · {formatResultLabel(match.result)} ·{' '}
              {formatEnvironmentLabel(match.environment)} ·{' '}
              {formatDateBR(match.playedAt)}
            </p>
          </div>

          {errorMessage && (
            <p className="text-xs text-red-700 dark:text-red-400" role="alert">
              {errorMessage}
            </p>
          )}

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
            <Button variant="secondary" onClick={onClose} disabled={deleting}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={handleConfirm}
              disabled={deleting}
            >
              {deleting ? 'Excluindo...' : 'Confirmar exclusão'}
            </Button>
          </div>
        </div>
      )}
    </ModalSheet>
  );
}
