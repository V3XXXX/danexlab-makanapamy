export const SHARE_CARD_WIDTH = 1080;
export const SHARE_CARD_HEIGHT = 1350;

export interface ShareTextInput {
  foodName: string;
  priceLabel: string;
  reason: string;
  url: string;
  template: string;
}

export function buildShareText({ foodName, priceLabel, reason, url, template }: ShareTextInput): string {
  return template
    .replaceAll('{name}', foodName)
    .replaceAll('{price}', priceLabel)
    .replaceAll('{reason}', reason)
    .replaceAll('{url}', url);
}

export interface ShareCardOptions {
  foodName: string;
  priceLabel: string;
  stateLabel: string;
  modeLabel: string;
  tagline: string;
  dateLabel: string;
  imageUrl: string;
  fallbackUrl: string;
  label: string;
  estimateLabel: string;
  footer: string;
}

export function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
      if (lines.length === maxLines) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  // If we still have leftover words beyond maxLines, ellipsize the final line.
  const consumed = lines.join(' ').split(/\s+/).filter(Boolean).length;
  if (consumed < words.length) {
    const lastIndex = lines.length - 1;
    let last = `${lines[lastIndex] ?? ''}…`;
    while (last.length > 1 && ctx.measureText(last).width > maxWidth) last = `${last.slice(0, -2)}…`;
    lines[lastIndex] = last;
  }
  return lines;
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number): void {
  const srcRatio = img.naturalWidth / img.naturalHeight || 4 / 3;
  const dstRatio = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (srcRatio > dstRatio) {
    sw = img.naturalHeight * dstRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / dstRatio;
    sy = (img.naturalHeight - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function fitTitle(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): { lines: string[]; size: number } {
  let size = 104;
  while (size > 54) {
    ctx.font = `700 ${size}px "Space Grotesk", "Arial Narrow", sans-serif`;
    const lines = wrapText(ctx, text, maxWidth, maxLines);
    const fits = lines.join(' ').replace(/…$/, '').length >= text.replace(/\s+/g, ' ').trim().length - 1;
    if (fits) return { lines, size };
    size -= 6;
  }
  ctx.font = '700 54px "Space Grotesk", "Arial Narrow", sans-serif';
  return { lines: wrapText(ctx, text, maxWidth, maxLines), size: 54 };
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/** Renders the complete share card locally on a canvas. Returns the canvas for preview and export. */
export async function renderShareCard(options: ShareCardOptions): Promise<HTMLCanvasElement> {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await document.fonts.ready;
    } catch {
      // Fall back to system fonts if the Font Loading API rejects.
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = SHARE_CARD_WIDTH;
  canvas.height = SHARE_CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  const INK = '#141613';
  const LIME = '#D4FA45';
  const PAPER = '#F5F2E9';
  const CHILLI = '#FF6347';
  const CHILLI_DEEP = '#9B2C17';
  const W = SHARE_CARD_WIDTH;
  const H = SHARE_CARD_HEIGHT;

  // Paper canvas with dotted halftone corners.
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = INK;
  for (let gy = 0; gy < 7; gy++) {
    for (let gx = 0; gx < 7; gx++) {
      ctx.beginPath();
      ctx.arc(W - 92 + gx * 11, 196 + gy * 11, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Header bar.
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, W, 112);
  ctx.fillStyle = LIME;
  ctx.font = '700 54px "Space Grotesk", sans-serif';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('danexlab', 56, 76);
  ctx.fillStyle = PAPER;
  ctx.font = '500 22px "IBM Plex Mono", monospace';
  ctx.fillText('EXPERIMENT 001', 332, 74);
  ctx.fillStyle = LIME;
  ctx.textAlign = 'right';
  ctx.font = '600 24px "IBM Plex Mono", monospace';
  ctx.fillText('MAKANAPAMY', W - 56, 74);
  ctx.textAlign = 'left';

  // Lime accent block and kicker.
  ctx.fillStyle = LIME;
  ctx.fillRect(56, 158, 54, 16);
  ctx.fillStyle = CHILLI_DEEP;
  ctx.font = '600 24px "IBM Plex Mono", monospace';
  ctx.fillText(options.label.toUpperCase(), 128, 174);
  ctx.fillStyle = INK;
  ctx.font = '500 22px "IBM Plex Mono", monospace';
  ctx.fillText(`${options.modeLabel.toUpperCase()} · ${options.dateLabel.toUpperCase()}`, 128, 212);

  // Dish title.
  ctx.fillStyle = INK;
  const title = fitTitle(ctx, options.foodName, W - 112, 3);
  ctx.font = `700 ${title.size}px "Space Grotesk", "Arial Narrow", sans-serif`;
  const lineHeight = Math.round(title.size * 0.96);
  const titleTop = 300;
  title.lines.forEach((line, index) => {
    ctx.fillText(line, 52, titleTop + index * lineHeight);
  });
  const titleBottom = titleTop + (title.lines.length - 1) * lineHeight;

  // Photo frame with offset chilli shadow.
  const photoX = 56;
  const photoW = W - 112;
  const photoH = 500;
  const photoY = Math.max(500, titleBottom + 54);
  ctx.fillStyle = CHILLI;
  ctx.fillRect(photoX + 14, photoY + 14, photoW, photoH);
  ctx.fillStyle = INK;
  ctx.fillRect(photoX - 5, photoY - 5, photoW + 10, photoH + 10);
  const imageUrl = new URL(options.imageUrl, window.location.href).href;
  let img = await loadImage(imageUrl);
  if (!img) img = await loadImage(new URL(options.fallbackUrl, window.location.href).href);
  if (img) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(photoX, photoY, photoW, photoH);
    ctx.clip();
    drawCover(ctx, img, photoX, photoY, photoW, photoH);
    ctx.restore();
  } else {
    ctx.fillStyle = LIME;
    ctx.fillRect(photoX, photoY, photoW, photoH);
  }

  // Price sticker under photo.
  const footerY = H - 178;
  ctx.fillStyle = INK;
  ctx.fillRect(0, footerY, W, 178);
  ctx.fillStyle = LIME;
  ctx.fillRect(56, footerY - 34, 356, 86);
  ctx.fillStyle = INK;
  ctx.font = '600 18px "IBM Plex Mono", monospace';
  ctx.fillText(`${options.estimateLabel.toUpperCase()} · MYR`, 78, footerY - 7);
  ctx.font = '700 46px "Space Grotesk", sans-serif';
  ctx.fillText(options.priceLabel, 76, footerY + 38);

  // State stamp on the right.
  ctx.save();
  ctx.translate(W - 240, footerY - 4);
  ctx.rotate(-0.045);
  ctx.strokeStyle = CHILLI;
  ctx.lineWidth = 4;
  roundRect(ctx, -150, -28, 300, 58, 8);
  ctx.stroke();
  ctx.fillStyle = CHILLI;
  ctx.textAlign = 'center';
  ctx.font = '600 22px "IBM Plex Mono", monospace';
  const stateShort = options.stateLabel.length > 24 ? `${options.stateLabel.slice(0, 23)}…` : options.stateLabel;
  ctx.fillText(stateShort.toUpperCase(), 0, 8);
  ctx.restore();

  ctx.textAlign = 'left';
  ctx.fillStyle = PAPER;
  ctx.font = '500 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(options.tagline, 56, footerY + 102);
  ctx.fillStyle = LIME;
  ctx.font = '500 20px "IBM Plex Mono", monospace';
  ctx.fillText(options.footer, 56, footerY + 142);
  // Decorative barcode.
  ctx.fillStyle = PAPER;
  const bars = [3, 1, 2, 4, 1, 2, 3, 1, 1, 4, 2, 1, 3, 2, 1];
  let bx = W - 56 - bars.reduce((sum, b) => sum + b * 3 + 4, 0);
  for (const b of bars) {
    ctx.fillRect(bx, footerY + 110, b * 3, 34);
    bx += b * 3 + 4;
  }

  return canvas;
}

export function canvasToBlob(canvas: HTMLCanvasElement, type = 'image/png'): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Canvas export failed'));
    }, type);
  });
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
