import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, LoaderCircle, Share2 } from 'lucide-react';
import type { Food, ModeId } from '@/types';
import { useApp } from '@/context/AppContext';
import { Modal } from '@/components/Modal';
import { foodName, MODE_COPY, reasonKey, stateLabel } from '@/lib/i18n';
import { formatCardDate, formatMYR } from '@/lib/format';
import {
  buildShareText, canvasToBlob, renderShareCard, SHARE_CARD_HEIGHT, SHARE_CARD_WIDTH, triggerDownload,
} from '@/lib/share';

interface ShareCardModalProps {
  open: boolean;
  onClose: () => void;
  food: Food;
  mode: ModeId | null;
  reasons: string[];
}

export function ShareCardModal({ open, onClose, food, mode, reasons }: ShareCardModalProps) {
  const { t, lang } = useApp();
  const [preview, setPreview] = useState<string | null>(null);
  const [generating, setGenerating] = useState(true);
  const [failed, setFailed] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const name = foodName(food, lang);
  const priceLabel = formatMYR(food.priceMin, food.priceMax);
  const primaryReason = t(reasonKey(reasons[0] ?? 'balancedPick'));
  const appUrl = typeof window === 'undefined' ? '' : `${window.location.origin}${window.location.pathname}#/`;
  const shareText = buildShareText({
    foodName: name,
    priceLabel,
    reason: primaryReason,
    url: appUrl,
    template: t('share.textTemplate'),
  });
  const modeLabel = mode ? MODE_COPY[lang][mode].title : 'MakanApaMY';
  const stateText = stateLabel(food.state, lang);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const run = async () => {
      setGenerating(true);
      setFailed(false);
      setFeedback(null);
      try {
        const canvas = await renderShareCard({
          foodName: name,
          priceLabel,
          stateLabel: stateText,
          modeLabel,
          tagline: t('share.cardTagline'),
          dateLabel: formatCardDate(new Date(), lang),
          imageUrl: food.image,
          fallbackUrl: 'food/fallback.svg',
          label: t('share.cardLabel'),
          estimateLabel: t('share.cardEstimate'),
          footer: t('share.cardFooter'),
        });
        if (cancelled) return;
        canvasRef.current = canvas;
        setPreview(canvas.toDataURL('image/png'));
        setGenerating(false);
      } catch {
        if (cancelled) return;
        setFailed(true);
        setGenerating(false);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [open, name, priceLabel, stateText, modeLabel, lang, food.image, t]);

  const downloadPng = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const blob = await canvasToBlob(canvas);
      triggerDownload(blob, `makanapamy-${food.id}.png`);
      setFeedback(t('share.downloaded'));
    } catch {
      setFeedback(t('share.copyFailed'));
    }
  };

  const shareNative = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const blob = await canvasToBlob(canvas);
      const file = new File([blob], `makanapamy-${food.id}.png`, { type: 'image/png' });
      if (typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: `${name} — MakanApaMY`, text: shareText });
      } else {
        triggerDownload(blob, `makanapamy-${food.id}.png`);
        setFeedback(t('share.shareUnavailable'));
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setFeedback(t('share.shareUnavailable'));
    }
  };

  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setFeedback(t('share.copied'));
    } catch {
      setFeedback(t('share.copyFailed'));
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('share.title')}
      eyebrow={t('share.eyebrow')}
      closeLabel={t('share.close')}
      size="lg"
      testId="share-modal"
    >
      <div className="grid gap-6 md:grid-cols-[minmax(0,320px)_1fr] md:items-start">
        <div className="mx-auto w-full max-w-[340px]">
          <div className="rounded-lg border-2 border-[var(--c-line)] bg-[var(--c-surface-2)] p-2 shadow-[5px_5px_0_#FF6347]">
            {preview ? (
              <img
                src={preview}
                alt={t('share.previewAlt', { name })}
                width={SHARE_CARD_WIDTH}
                height={SHARE_CARD_HEIGHT}
                className="h-auto w-full rounded"
              />
            ) : (
              <div className="flex aspect-[4/5] items-center justify-center p-6 text-center">
                {failed ? (
                  <p className="text-sm font-medium text-[var(--c-muted)]">{t('common.errorBody')}</p>
                ) : (
                  <span className="flex items-center gap-2 font-mono text-xs text-[var(--c-muted)]">
                    <LoaderCircle size={16} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
                    {t('common.loading')}
                  </span>
                )}
              </div>
            )}
          </div>
          <p className="mt-3 text-center font-mono text-[11px] leading-relaxed text-[var(--c-muted)]">{t('share.lead')}</p>
        </div>

        <div className="min-w-0">
          <p className="eyebrow">{t('result.eyebrow')}</p>
          <h3 className="mt-2 font-display text-3xl font-bold leading-[0.98] tracking-[-0.025em]">{name}</h3>
          <p className="mt-3 text-sm leading-relaxed text-[var(--c-muted)]">{primaryReason}</p>

          <div className="mt-5 flex flex-col gap-2.5">
            <button type="button" className="btn btn-lime w-full" onClick={() => void downloadPng()} disabled={!preview}>
              <Download size={18} aria-hidden="true" />
              {t('share.download')}
            </button>
            <button type="button" className="btn w-full" onClick={() => void shareNative()} disabled={!preview}>
              <Share2 size={18} aria-hidden="true" />
              {t('share.share')}
            </button>
            <button type="button" className="btn btn-ghost w-full" onClick={() => void copyText()}>
              {feedback === t('share.copied') ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
              {t('share.copy')}
            </button>
          </div>

          <p role="status" aria-live="polite" className="mt-3 min-h-5 text-sm font-semibold text-[var(--c-hot-text)]">
            {feedback ?? (generating ? t('common.loading') : '')}
          </p>

          <label htmlFor="share-text" className="label-mono mt-4 block">
            {t('share.copy')}
          </label>
          <textarea
            id="share-text"
            className="field mt-1.5 min-h-24 resize-none font-sans text-xs font-medium leading-relaxed"
            readOnly
            value={shareText}
            onFocus={(event) => event.currentTarget.select()}
          />
        </div>
      </div>
    </Modal>
  );
}
