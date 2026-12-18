import { useEffect, useState } from 'react';
import type { PrototypeImportData } from '../../types/tcg';
import { formatDateBR, formatResultLabel } from '../../utils/formatters';
import {
  detectBrowserPrototypeData,
  parsePrototypeJson,
} from '../../utils/prototypeImport';
import { Button } from '../ui/Button';
import { FormField, Textarea } from '../ui/FormField';
import { ModalSheet } from '../ui/ModalSheet';

interface PrototypeImportModalProps {
  open: boolean;
  onClose: () => void;
  onConfirmImport: (
    data: PrototypeImportData,
  ) => Promise<{ importedDecks: number; importedVersions: number; importedMatches: number }>;
}

export function PrototypeImportModal({
  open,
  onClose,
  onConfirmImport,
}: PrototypeImportModalProps) {
  const [preview, setPreview] = useState<PrototypeImportData | null>(null);
  const [rawJson, setRawJson] = useState('');
  const [importing, setImporting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [resultSummary, setResultSummary] = useState('');

  useEffect(() => {
    if (!open) return;
    setErrorMessage('');
    setResultSummary('');
    setRawJson('');
    setPreview(detectBrowserPrototypeData());
  }, [open]);

  const handleParseJson = () => {
    setErrorMessage('');
    const parsed = parsePrototypeJson(rawJson);
    if (!parsed) {
      setErrorMessage(
        'Não foi possível reconhecer decks ou partidas nesse JSON. Verifique o formato exportado do protótipo.',
      );
      return;
    }
    setPreview(parsed);
  };

  const handleImport = async () => {
    if (!preview || importing) return;
    setImporting(true);
    setErrorMessage('');
    try {
      const res = await onConfirmImport(preview);
      setResultSummary(
        `Importação concluída: ${res.importedDecks} deck(s), ${res.importedVersions} versão(ões) e ${res.importedMatches} partida(s) salvos na sua conta.`,
      );
      setPreview(null);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Erro ao importar os registros para sua conta.',
      );
    } finally {
      setImporting(false);
    }
  };

  return (
    <ModalSheet
      open={open}
      onClose={importing ? () => {} : onClose}
      title="Importar registros do protótipo"
      subtitle="Revise os itens encontrados antes de salvar na sua conta."
    >
      <div className="space-y-4">
        {resultSummary ? (
          <div className="space-y-4">
            <p className="text-sm text-emerald-800 dark:text-emerald-300" role="status">
              {resultSummary}
            </p>
            <Button variant="primary" fullWidth onClick={onClose}>
              Concluir
            </Button>
          </div>
        ) : preview ? (
          <div className="space-y-4">
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3.5 text-xs text-slate-700 dark:text-slate-300 space-y-1">
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                Origem: {preview.sourceLabel}
              </p>
              <p className="font-mono tabular-nums">
                {preview.decks.length} deck(s) ·{' '}
                {preview.decks.reduce((acc, d) => acc + d.versions.length, 0)}{' '}
                versão(ões) · {preview.matches.length} partida(s)
              </p>
            </div>

            {preview.decks.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Decks encontrados
                </p>
                <ul className="divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800 text-xs">
                  {preview.decks.slice(0, 5).map((deck) => (
                    <li
                      key={deck.legacyId}
                      className="px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <span className="font-medium text-slate-900 dark:text-slate-100 truncate">
                        {deck.name}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {deck.versions.length} versão(ões)
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {preview.matches.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Prévia de partidas ({preview.matches.length})
                </p>
                <ul className="divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800 text-xs max-h-40 overflow-y-auto">
                  {preview.matches.slice(0, 8).map((match) => (
                    <li
                      key={match.legacyId}
                      className="px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <span className="text-slate-800 dark:text-slate-200 truncate">
                        vs {match.opponentArchetypeName}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 font-mono whitespace-nowrap">
                        {formatDateBR(match.playedAt)} ·{' '}
                        {formatResultLabel(match.result)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {errorMessage && (
              <p className="text-xs text-red-700 dark:text-red-400" role="alert">
                {errorMessage}
              </p>
            )}

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
              <Button
                variant="secondary"
                onClick={() => setPreview(null)}
                disabled={importing}
              >
                Trocar origem
              </Button>
              <Button
                variant="primary"
                onClick={handleImport}
                disabled={importing}
              >
                {importing ? 'Importando...' : 'Confirmar importação'}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Nenhum registro automático do protótipo foi detectado no
              armazenamento local deste navegador. Se você tiver um JSON
              exportado de uma sessão anterior, cole abaixo para revisar antes
              de importar.
            </p>

            <FormField id="prototype-json-input" label="JSON do protótipo">
              <Textarea
                id="prototype-json-input"
                rows={5}
                placeholder='{"decks": [...], "matches": [...]}'
                value={rawJson}
                onChange={(e) => setRawJson(e.target.value)}
              />
            </FormField>

            {errorMessage && (
              <p className="text-xs text-red-700 dark:text-red-400" role="alert">
                {errorMessage}
              </p>
            )}

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
              <Button variant="secondary" onClick={onClose}>
                Cancelar
              </Button>
              <Button
                variant="primary"
                onClick={handleParseJson}
                disabled={!rawJson.trim()}
              >
                Revisar JSON
              </Button>
            </div>
          </div>
        )}
      </div>
    </ModalSheet>
  );
}
