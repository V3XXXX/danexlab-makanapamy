import { useEffect, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { applyServiceWorkerUpdate, registerAppServiceWorker } from '@/lib/pwa';

export function PwaManager() {
  const { t } = useApp();
  const [needRefresh, setNeedRefresh] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let active = true;
    void registerAppServiceWorker({
      onUpdateReady: () => {
        if (active) setNeedRefresh(true);
      },
    });
    return () => {
      active = false;
    };
  }, []);

  if (!needRefresh || dismissed) return null;

  return (
    <div className="fixed inset-x-3 bottom-4 z-[100] mx-auto flex max-w-md items-center gap-3 rounded-lg border-2 border-ink bg-lime px-4 py-3 text-ink shadow-[5px_5px_0_#141613]">
      <RefreshCw size={18} className="shrink-0" aria-hidden="true" />
      <p className="flex-1 text-sm font-semibold leading-snug">{t('nav.updateReady')}</p>
      <button type="button" className="btn btn-ink btn-sm" onClick={() => applyServiceWorkerUpdate()}>
        {t('nav.reload')}
      </button>
      <button
        type="button"
        className="rounded p-1.5 hover:bg-ink/10"
        onClick={() => setDismissed(true)}
        aria-label={t('common.close')}
      >
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
}
