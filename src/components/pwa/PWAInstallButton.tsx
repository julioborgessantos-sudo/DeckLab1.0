import { Download, Smartphone } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { Button } from '../ui/Button';
import { ModalSheet } from '../ui/ModalSheet';

interface PWAInstallButtonProps {
  showFallbackInfo?: boolean;
}

export function PWAInstallButton({
  showFallbackInfo = false,
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return showFallbackInfo ? (
      <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
        Aplicativo já instalado e em execução no modo independente.
      </p>
    ) : null;
  }

  if (isInstallable) {
    return (
      <Button variant="secondary" size="sm" onClick={() => void install()}>
        <Download className="h-4 w-4" aria-hidden="true" />
        <span>Instalar aplicativo</span>
      </Button>
    );
  }

  if (isIOS) {
    return (
      <>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setShowIOSGuide(true)}
        >
          <Smartphone className="h-4 w-4" aria-hidden="true" />
          <span>Instalar no iPhone / iPad</span>
        </Button>

        <ModalSheet
          open={showIOSGuide}
          onClose={() => setShowIOSGuide(false)}
          title="Instalar Deck Lab no iOS"
          subtitle="Adicione o atalho à tela inicial pelo Safari."
        >
          <div className="space-y-4 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            <ol className="list-decimal list-inside space-y-2">
              <li>
                Toque no botão <strong>Compartilhar</strong> na barra do
                Safari.
              </li>
              <li>
                Role as opções até encontrar{' '}
                <strong>Adicionar à Tela de Início</strong>.
              </li>
              <li>
                Confirme tocando em <strong>Adicionar</strong> no canto superior
                direito.
              </li>
            </ol>

            <Button
              variant="primary"
              fullWidth
              onClick={() => setShowIOSGuide(false)}
            >
              Entendi
            </Button>
          </div>
        </ModalSheet>
      </>
    );
  }

  if (showFallbackInfo) {
    return (
      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
        No Chrome ou Edge, use o ícone de instalação na barra de endereço (ou o
        menu do navegador) para instalar o Deck Lab na tela inicial.
      </p>
    );
  }

  return null;
}
