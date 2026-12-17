import React, {useState} from 'react';
import {Download, WifiOff} from 'lucide-react';
import {useOnlineStatus, usePWAInstall} from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        aria-label="Instalar aplicativo PWA"
        className="flex items-center gap-1.5 rounded border border-sky-400/70 bg-slate-900/90 px-3 py-1.5 text-xs font-bold tracking-wider text-sky-300 transition hover:bg-sky-500/20 active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="h-3.5 w-3.5" />
        <span>INSTALAR APP</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label="Como instalar no iOS"
          className="flex items-center gap-1.5 rounded border border-sky-400/70 bg-slate-900/90 px-3 py-1.5 text-xs font-bold tracking-wider text-sky-300 transition hover:bg-sky-500/20 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          <span>INSTALAR iOS</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
            <div className="w-full max-w-sm rounded-lg border border-sky-500/40 bg-slate-950 p-5 shadow-2xl">
              <h3 className="font-pixel text-sm text-sky-300">
                INSTALAR NO IPHONE / IPAD
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                1. Toque no botão <strong>Compartilhar</strong> na barra do Safari.
                <br />
                2. Role para baixo e toque em{' '}
                <strong>Adicionar à Tela de Início</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded border border-slate-700 bg-slate-800 py-2 text-xs font-bold text-slate-100 hover:bg-slate-700 cursor-pointer"
              >
                FECHAR
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-3 left-3 z-50 flex items-center gap-2 rounded border border-amber-400/60 bg-amber-950/95 px-3 py-1.5 text-xs font-bold text-amber-200 shadow-lg">
      <WifiOff className="h-3.5 w-3.5" />
      <span>Modo Offline · Jogo salvo localmente</span>
    </div>
  );
};
