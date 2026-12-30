import QRCode from 'qrcode';

export type QrPayloadMode = 'vcard' | 'text' | 'tel';
export type StickerTheme = 'light' | 'dark';

export interface CarQrFormData {
  ownerName: string;
  phone: string;
  caption: string;
}

export interface StickerRenderOptions {
  theme: StickerTheme;
  mode: QrPayloadMode;
  showPhoneOnSticker: boolean;
  brandName?: string;
}

const A4_WIDTH_MM = 210;
const A4_HEIGHT_MM = 297;
const A4_DPI = 300;
const PX_PER_MM = A4_DPI / 25.4;

const STICKER_BASE_WIDTH_PX = 1080;
const STICKER_QR_BOX_PX = 780;

// 5 columns in 1 row across portrait A4 (210 mm):
// side margins 6 mm × 2 = 12 mm; gaps 4 mm × 4 = 16 mm; each sticker = (210 - 28) / 5 = 36.4 mm
const A4_ROW5_COLS = 5;
const A4_ROW5_SIDE_MARGIN_MM = 6;
const A4_ROW5_GAP_MM = 4;
export const A4_ROW5_STICKER_WIDTH_MM =
  (A4_WIDTH_MM - A4_ROW5_SIDE_MARGIN_MM * 2 - A4_ROW5_GAP_MM * (A4_ROW5_COLS - 1)) /
  A4_ROW5_COLS;

export interface StickerPhysicalDimensions {
  widthMm: number;
  heightMm: number;
  qrBoxMm: number;
  widthPx: number;
  heightPx: number;
}

const STICKER_TOP_PAD_PX = 56;
const STICKER_HEADER_HEIGHT_PX = 108;
const STICKER_CAPTION_GAP_PX = 40;
const STICKER_CAPTION_FONT = '900 74px "Cairo", "IBM Plex Sans Arabic", sans-serif';
const STICKER_CAPTION_LINE_HEIGHT_PX = 88;
const STICKER_CAPTION_MAX_WIDTH_PX = STICKER_BASE_WIDTH_PX - 96;

function computeStickerPixelHeight(
  hasPhoneRow: boolean,
  captionLineCount = 1,
): number {
  const qrTop = STICKER_TOP_PAD_PX + STICKER_HEADER_HEIGHT_PX;
  const captionHeight =
    Math.max(1, captionLineCount) * STICKER_CAPTION_LINE_HEIGHT_PX;
  const dividerHeight = hasPhoneRow ? 45 : 0;
  const phoneHeight = hasPhoneRow ? 76 : 0;
  const bottomBlockHeight = 128;
  return (
    qrTop +
    STICKER_QR_BOX_PX +
    STICKER_CAPTION_GAP_PX +
    captionHeight +
    dividerHeight +
    phoneHeight +
    bottomBlockHeight
  );
}

function measureCaptionLines(caption: string): string[] {
  if (typeof document === 'undefined') return [caption];
  const measureCanvas = document.createElement('canvas');
  const measureCtx = measureCanvas.getContext('2d');
  if (!measureCtx) return [caption];
  measureCtx.font = STICKER_CAPTION_FONT;
  const lines = wrapCanvasText(
    measureCtx,
    caption,
    STICKER_CAPTION_MAX_WIDTH_PX,
    2,
  );
  return lines.length > 0 ? lines : [DEFAULT_CAR_CAPTION];
}

export function getStickerPhysicalDimensions(
  data: CarQrFormData,
  options: Pick<StickerRenderOptions, 'showPhoneOnSticker'>,
  targetWidthMm: number,
): StickerPhysicalDimensions {
  const hasPhoneRow =
    options.showPhoneOnSticker && Boolean(normalizePhoneForDial(data.phone));
  const caption = data.caption.trim() || DEFAULT_CAR_CAPTION;
  const captionLines = measureCaptionLines(caption);
  const heightPx = computeStickerPixelHeight(hasPhoneRow, captionLines.length);
  const ratio = heightPx / STICKER_BASE_WIDTH_PX;
  const qrRatio = STICKER_QR_BOX_PX / STICKER_BASE_WIDTH_PX;
  return {
    widthMm: targetWidthMm,
    heightMm: targetWidthMm * ratio,
    qrBoxMm: targetWidthMm * qrRatio,
    widthPx: STICKER_BASE_WIDTH_PX,
    heightPx,
  };
}

export const DEFAULT_CAR_CAPTION = 'للاتصال بصاحب السيارة';

export const EMPTY_CAR_QR_DATA: CarQrFormData = {
  ownerName: '',
  phone: '',
  caption: DEFAULT_CAR_CAPTION,
};

export const SAMPLE_CAR_QR_DATA: CarQrFormData = {
  ownerName: 'نبيل الخفاجي',
  phone: '+9647701234567',
  caption: DEFAULT_CAR_CAPTION,
};

const ARABIC_DIGITS_MAP: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
};

function toLatinDigits(input: string): string {
  return input.replace(/[٠-٩۰-۹]/g, (ch) => ARABIC_DIGITS_MAP[ch] ?? ch);
}

/**
 * Normalizes a phone number into a dialable string for `tel:` links and vCard TEL.
 */
export function normalizePhoneForDial(raw: string): string {
  const latin = toLatinDigits(raw).trim();
  if (!latin) return '';
  const hasPlus = latin.startsWith('+');
  const digits = latin.replace(/[^\d]/g, '');
  if (!digits) return '';
  return hasPlus ? `+${digits}` : digits;
}

function escapeVCardText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

export function hasQrInput(data: CarQrFormData, mode: QrPayloadMode): boolean {
  const dialPhone = normalizePhoneForDial(data.phone);
  if (mode === 'tel') {
    return dialPhone.length >= 4;
  }
  return Boolean(dialPhone || data.ownerName.trim());
}

export function buildOrganizedArabicLines(data: CarQrFormData): string[] {
  const lines: string[] = [];
  const dialPhone = normalizePhoneForDial(data.phone);
  const name = data.ownerName.trim();

  if (name) {
    lines.push(`الاسم: ${name}`);
  }
  if (dialPhone) {
    lines.push(`رقم الموبايل: ${dialPhone}`);
  }
  return lines;
}

/**
 * Generates an ultra-compact offline-readable QR payload containing only the
 * car owner's name and mobile number (compatible with iOS Camera & Android Lens).
 */
export function buildCarQrPayload(
  data: CarQrFormData,
  mode: QrPayloadMode,
): string {
  const dialPhone = normalizePhoneForDial(data.phone);
  const name = data.ownerName.trim() || 'صاحب السيارة';

  if (mode === 'tel') {
    return dialPhone;
  }

  if (mode === 'text') {
    return buildOrganizedArabicLines(data).join('\n');
  }

  // Minimal vCard 3.0: only owner name + dialable mobile number
  // Smaller QR density ensures instant scanning through windshields even on small A4 strips.
  const lines: string[] = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${escapeVCardText(name)}`,
    `N:${escapeVCardText(name)};;;;`,
  ];

  if (dialPhone) {
    lines.push(`TEL;TYPE=CELL,VOICE:${dialPhone}`);
  }

  lines.push('END:VCARD');
  return lines.join('\n');
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      if (lines.length === maxLines - 1) {
        const rest = words.slice(i).join(' ');
        let trimmed = rest;
        while (
          trimmed.length > 0 &&
          ctx.measureText(`${trimmed}…`).width > maxWidth
        ) {
          trimmed = trimmed.slice(0, -1).trimEnd();
        }
        lines.push(
          ctx.measureText(rest).width <= maxWidth ? rest : `${trimmed}…`,
        );
        return lines;
      }
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

/**
 * Renders a crisp, print-ready windshield QR sticker onto an offscreen Canvas.
 * Always keeps pure black-on-white inside the QR box for effortless scanning through tinted glass.
 */
async function renderCarStickerCanvas(
  data: CarQrFormData,
  payload: string,
  options: StickerRenderOptions,
): Promise<HTMLCanvasElement> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed even if webfont loading times out
    }
  }

  const isLight = options.theme === 'light';
  const caption = data.caption.trim() || DEFAULT_CAR_CAPTION;
  const dialPhone = normalizePhoneForDial(data.phone);
  const hasPhoneRow = options.showPhoneOnSticker && Boolean(dialPhone);

  const width = STICKER_BASE_WIDTH_PX;
  const qrBoxSize = STICKER_QR_BOX_PX;
  const topPad = STICKER_TOP_PAD_PX;
  const headerBlockHeight = STICKER_HEADER_HEIGHT_PX;
  const qrTop = topPad + headerBlockHeight;
  const captionGap = STICKER_CAPTION_GAP_PX;
  const captionLines = measureCaptionLines(caption);
  const height = computeStickerPixelHeight(hasPhoneRow, captionLines.length);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('تعذر إنشاء لوحة الرسم.');
  }

  // Background fill (pure opaque canvas so PNG prints cleanly on white or dark media)
  if (isLight) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
  } else {
    const bgGrad = ctx.createLinearGradient(0, 0, width, height);
    bgGrad.addColorStop(0, '#0B1222');
    bgGrad.addColorStop(1, '#0F1B33');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);
  }

  // Outer card frame
  const outerInset = 32;
  drawRoundedRect(
    ctx,
    outerInset,
    outerInset,
    width - outerInset * 2,
    height - outerInset * 2,
    44,
  );
  ctx.lineWidth = 4;
  ctx.strokeStyle = isLight ? '#CBD5E1' : 'rgba(148, 163, 184, 0.35)';
  ctx.stroke();

  // Top subtle accent line inside frame
  const accentGrad = ctx.createLinearGradient(180, 0, width - 180, 0);
  accentGrad.addColorStop(0, 'rgba(37, 99, 235, 0)');
  accentGrad.addColorStop(0.5, isLight ? '#2563EB' : '#60A5FA');
  accentGrad.addColorStop(1, 'rgba(37, 99, 235, 0)');
  ctx.fillStyle = accentGrad;
  ctx.fillRect(180, outerInset + 2, width - 360, 6);

  // Harmonious bold top label ("بطاقة التواصل الذكية للمركبة")
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 58px "Cairo", "IBM Plex Sans Arabic", sans-serif';
  ctx.fillStyle = isLight ? '#0F172A' : '#E0F2FE';
  ctx.fillText(
    'بطاقة التواصل الذكية للمركبة',
    width / 2,
    topPad + 44,
    STICKER_CAPTION_MAX_WIDTH_PX,
  );

  // Render QR code to an offscreen canvas with pure black/white high contrast
  const qrCanvas = document.createElement('canvas');
  const errorLevel = payload.length > 260 ? 'L' : 'M';
  await QRCode.toCanvas(qrCanvas, payload, {
    width: qrBoxSize - 44,
    margin: 3,
    errorCorrectionLevel: errorLevel,
    color: {
      dark: '#090D16',
      light: '#FFFFFF',
    },
  });

  // White QR container box (always high-contrast white so cameras scan instantly through windshields)
  const qrX = (width - qrBoxSize) / 2;
  drawRoundedRect(ctx, qrX, qrTop, qrBoxSize, qrBoxSize, 34);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = isLight ? 3 : 2;
  ctx.strokeStyle = isLight ? '#E2E8F0' : 'rgba(255, 255, 255, 0.25)';
  ctx.stroke();

  const innerOffset = 22;
  ctx.drawImage(
    qrCanvas,
    qrX + innerOffset,
    qrTop + innerOffset,
    qrBoxSize - innerOffset * 2,
    qrBoxSize - innerOffset * 2,
  );

  // Prominent enlarged Arabic Caption below QR code ("للاتصال بصاحب السيارة")
  let cursorY = qrTop + qrBoxSize + captionGap;
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = STICKER_CAPTION_FONT;
  ctx.fillStyle = isLight ? '#0F172A' : '#FFFFFF';
  for (const line of captionLines) {
    ctx.fillText(
      line,
      width / 2,
      cursorY + STICKER_CAPTION_LINE_HEIGHT_PX / 2,
      STICKER_CAPTION_MAX_WIDTH_PX,
    );
    cursorY += STICKER_CAPTION_LINE_HEIGHT_PX;
  }

  // Optional divider & printed phone number on sticker (off by default for privacy)
  if (hasPhoneRow) {
    cursorY += 16;
    ctx.fillStyle = isLight ? '#CBD5E1' : 'rgba(255, 255, 255, 0.2)';
    ctx.fillRect(140, cursorY, width - 280, 3);
    cursorY += 26;

    ctx.direction = 'ltr';
    ctx.font = '700 60px "IBM Plex Mono", monospace';
    ctx.fillStyle = isLight ? '#1D4ED8' : '#93C5FD';
    ctx.fillText(dialPhone, width / 2, cursorY + 34, width - 104);
    cursorY += 76;
  }

  // Harmonious enlarged bottom scan instruction line
  ctx.direction = 'rtl';
  ctx.font = '600 44px "IBM Plex Sans Arabic", "Cairo", sans-serif';
  ctx.fillStyle = isLight ? '#334155' : '#CBD5E1';
  ctx.fillText(
    'وجّه كاميرا الهاتف نحو الرمز — يعمل دون إنترنت',
    width / 2,
    height - 76,
    STICKER_CAPTION_MAX_WIDTH_PX,
  );

  return canvas;
}

export async function renderCarStickerDataUrl(
  data: CarQrFormData,
  payload: string,
  options: StickerRenderOptions,
): Promise<string> {
  const canvas = await renderCarStickerCanvas(data, payload, options);
  return canvas.toDataURL('image/png');
}

function drawCropCornerTicks(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  tickLen: number,
  gap: number,
) {
  ctx.save();
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 2;
  ctx.setLineDash([]);
  ctx.beginPath();
  // Top-left
  ctx.moveTo(x - gap - tickLen, y);
  ctx.lineTo(x - gap, y);
  ctx.moveTo(x, y - gap - tickLen);
  ctx.lineTo(x, y - gap);
  // Top-right
  ctx.moveTo(x + w + gap, y);
  ctx.lineTo(x + w + gap + tickLen, y);
  ctx.moveTo(x + w, y - gap - tickLen);
  ctx.lineTo(x + w, y - gap);
  // Bottom-left
  ctx.moveTo(x - gap - tickLen, y + h);
  ctx.lineTo(x - gap, y + h);
  ctx.moveTo(x, y + h + gap);
  ctx.lineTo(x, y + h + gap + tickLen);
  // Bottom-right
  ctx.moveTo(x + w + gap, y + h);
  ctx.lineTo(x + w + gap + tickLen, y + h);
  ctx.moveTo(x + w, y + h + gap);
  ctx.lineTo(x + w, y + h + gap + tickLen);
  ctx.stroke();
  ctx.restore();
}

/**
 * Generates an exact 300 DPI portrait A4 sheet (2480 x 3508 px = 210 x 297 mm) ready to print
 * at 100% scale with 5 columns × 1 row across the top of the sheet for easy cutting.
 */
export async function renderA4CutSheetDataUrl(
  data: CarQrFormData,
  payload: string,
  options: StickerRenderOptions,
): Promise<{dataUrl: string; count: number; widthCm: string; heightCm: string}> {
  const stickerCanvas = await renderCarStickerCanvas(data, payload, options);

  const pageWidthPx = Math.round(A4_WIDTH_MM * PX_PER_MM); // 2480
  const pageHeightPx = Math.round(A4_HEIGHT_MM * PX_PER_MM); // 3508

  const a4Canvas = document.createElement('canvas');
  a4Canvas.width = pageWidthPx;
  a4Canvas.height = pageHeightPx;
  const ctx = a4Canvas.getContext('2d');
  if (!ctx) {
    throw new Error('تعذر إنشاء صفحة الطباعة A4.');
  }

  // Crisp pure white background so printers use minimal ink
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, pageWidthPx, pageHeightPx);

  const stickerWmm = A4_ROW5_STICKER_WIDTH_MM;
  const aspect = stickerCanvas.height / stickerCanvas.width;
  const stickerHmm = stickerWmm * aspect;

  const stickerWpx = Math.round(stickerWmm * PX_PER_MM);
  const stickerHpx = Math.round(stickerHmm * PX_PER_MM);

  const widthCm = (stickerWmm / 10).toFixed(1);
  const heightCm = (stickerHmm / 10).toFixed(1);

  // Subtle top printing guide (outside all cut lines)
  const topHeaderMm = 22;
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 32px "Cairo", "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(
    'ورقة A4 عمودية — صف واحد (5 باركودات جاهزة للقص واللصق)',
    pageWidthPx / 2,
    Math.round(9.5 * PX_PER_MM),
  );

  ctx.fillStyle = '#475569';
  ctx.font = '500 22px "IBM Plex Sans Arabic", "Cairo", sans-serif';
  ctx.fillText(
    `اطبع بنسبة 100% (الحجم الفعلي) ثم قُص على الخطوط المتقطعة · مقاس كل ملصق: ${widthCm} × ${heightCm} سم`,
    pageWidthPx / 2,
    Math.round(16 * PX_PER_MM),
  );

  // Quiet hairline separator below header
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(Math.round(10 * PX_PER_MM), Math.round(20.5 * PX_PER_MM));
  ctx.lineTo(pageWidthPx - Math.round(10 * PX_PER_MM), Math.round(20.5 * PX_PER_MM));
  ctx.stroke();

  const cols = A4_ROW5_COLS;
  const gapPx = Math.round(A4_ROW5_GAP_MM * PX_PER_MM);
  const sideMarginPx = Math.round(A4_ROW5_SIDE_MARGIN_MM * PX_PER_MM);
  const topStartPx = Math.round((topHeaderMm + 4) * PX_PER_MM);

  const gridTotalW = cols * stickerWpx + (cols - 1) * gapPx;
  const startX = Math.max(sideMarginPx, Math.round((pageWidthPx - gridTotalW) / 2));
  const startY = topStartPx + Math.round(4 * PX_PER_MM);

  // High-quality downscaling onto the A4 sheet
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const cutPadPx = Math.round(0.9 * PX_PER_MM);
  const cornerTickLen = Math.round(2.2 * PX_PER_MM);
  const cornerTickGap = Math.round(0.7 * PX_PER_MM);

  let placed = 0;
  for (let c = 0; c < cols; c += 1) {
    const x = startX + c * (stickerWpx + gapPx);
    const y = startY;

    ctx.drawImage(stickerCanvas, x, y, stickerWpx, stickerHpx);

    // Dashed cut border around each sticker
    ctx.save();
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([10, 8]);
    ctx.strokeRect(
      x - cutPadPx,
      y - cutPadPx,
      stickerWpx + cutPadPx * 2,
      stickerHpx + cutPadPx * 2,
    );
    ctx.restore();

    // Solid outer crop corner ticks for precise scissor cuts
    drawCropCornerTicks(
      ctx,
      x - cutPadPx,
      y - cutPadPx,
      stickerWpx + cutPadPx * 2,
      stickerHpx + cutPadPx * 2,
      cornerTickLen,
      cornerTickGap,
    );

    placed += 1;
  }

  // Clean horizontal cut line below the 5-sticker strip so the remaining sheet stays reusable
  const stripBottomY = startY + stickerHpx + cutPadPx + Math.round(6 * PX_PER_MM);
  ctx.save();
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 2;
  ctx.setLineDash([18, 12]);
  ctx.beginPath();
  ctx.moveTo(Math.round(4 * PX_PER_MM), stripBottomY);
  ctx.lineTo(pageWidthPx - Math.round(4 * PX_PER_MM), stripBottomY);
  ctx.stroke();
  ctx.restore();

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#64748B';
  ctx.font = '500 20px "IBM Plex Sans Arabic", "Cairo", sans-serif';
  ctx.fillText(
    '↑ خط قص الشريط العلوي (5 أعمدة × صف واحد) — يمكنك إعادة استخدام بقية ورقة A4 لاحقاً',
    pageWidthPx / 2,
    stripBottomY + Math.round(5.5 * PX_PER_MM),
  );

  // Quiet footer note with exact A4 dimensions for printer verification
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#64748B';
  ctx.font = '500 20px "IBM Plex Sans Arabic", "Cairo", sans-serif';
  ctx.fillText(
    `A4 عمودي (210 × 297 مم) · 300 DPI · عدد الملصقات في الورقة: ${placed}`,
    pageWidthPx / 2,
    pageHeightPx - Math.round(6.5 * PX_PER_MM),
  );

  return {
    dataUrl: a4Canvas.toDataURL('image/png'),
    count: placed,
    widthCm,
    heightCm,
  };
}

export function downloadDataUrl(dataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
