export type DocumentSlotId =
  | 'unified-front'
  | 'unified-back'
  | 'ration-front'
  | 'ration-back'
  | 'residence-front'
  | 'residence-back'
  | 'passport';

export type DocumentFilterMode = 'original' | 'enhanced' | 'bw';

export interface NormalizedPoint {
  x: number; // 0..1
  y: number; // 0..1
}

export type QuadCorners = [
  NormalizedPoint, // Top-left
  NormalizedPoint, // Top-right
  NormalizedPoint, // Bottom-right
  NormalizedPoint, // Bottom-left
];

export interface DocumentEditSettings {
  rotateQuarter: 0 | 1 | 2 | 3; // multiples of 90° clockwise
  fineAngle: number; // -15..+15 degrees
  brightness: number; // 0.5..1.8
  contrast: number; // 0.5..2.0
  filter: DocumentFilterMode;
  corners: QuadCorners;
}

export interface DocumentSlotSpec {
  id: DocumentSlotId;
  groupTitle: string;
  sideLabel: string;
  fullLabel: string;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  aspectRatio: number;
}

export interface StoredDocumentSlot {
  originalDataUrl: string;
  previewDataUrl: string;
  settings: DocumentEditSettings;
}

export const A4_DOC_WIDTH_MM = 210;
export const A4_DOC_HEIGHT_MM = 297;
const A4_DOC_DPI = 300;
const PX_PER_MM = A4_DOC_DPI / 25.4;

const DEFAULT_EDIT_SETTINGS: DocumentEditSettings = {
  rotateQuarter: 0,
  fineAngle: 0,
  brightness: 1,
  contrast: 1,
  filter: 'original',
  corners: [
    {x: 0, y: 0},
    {x: 1, y: 0},
    {x: 1, y: 1},
    {x: 0, y: 1},
  ],
};

// Standard ID card dimensions: 86 × 54 mm (actual ISO ID-1 real-world size).
// Passport open bio-page dimensions: 125 × 88 mm (actual ISO B7 real-world size, 2.5× larger area).
const CARD_W = 86;
const CARD_H = 54;
const CARD_GAP_X = 10;
const LEFT_COL_X = (A4_DOC_WIDTH_MM - CARD_W * 2 - CARD_GAP_X) / 2; // 14 mm
const RIGHT_COL_X = LEFT_COL_X + CARD_W + CARD_GAP_X; // 110 mm

const PASSPORT_W = 125;
const PASSPORT_H = 88;
const PASSPORT_X = (A4_DOC_WIDTH_MM - PASSPORT_W) / 2; // 42.5 mm

export const DOCUMENT_SLOTS: DocumentSlotSpec[] = [
  // Row 1: البطاقة الموحدة (front on right in RTL reading order, back on left)
  {
    id: 'unified-front',
    groupTitle: 'البطاقة الموحدة',
    sideLabel: 'وجه أمامي',
    fullLabel: 'البطاقة الموحدة — وجه أمامي',
    xMm: RIGHT_COL_X,
    yMm: 16,
    widthMm: CARD_W,
    heightMm: CARD_H,
    aspectRatio: CARD_W / CARD_H,
  },
  {
    id: 'unified-back',
    groupTitle: 'البطاقة الموحدة',
    sideLabel: 'وجه خلفي',
    fullLabel: 'البطاقة الموحدة — وجه خلفي',
    xMm: LEFT_COL_X,
    yMm: 16,
    widthMm: CARD_W,
    heightMm: CARD_H,
    aspectRatio: CARD_W / CARD_H,
  },
  // Row 2: البطاقة التموينية
  {
    id: 'ration-front',
    groupTitle: 'البطاقة التموينية',
    sideLabel: 'وجه أمامي',
    fullLabel: 'البطاقة التموينية — وجه أمامي',
    xMm: RIGHT_COL_X,
    yMm: 78,
    widthMm: CARD_W,
    heightMm: CARD_H,
    aspectRatio: CARD_W / CARD_H,
  },
  {
    id: 'ration-back',
    groupTitle: 'البطاقة التموينية',
    sideLabel: 'وجه خلفي',
    fullLabel: 'البطاقة التموينية — وجه خلفي',
    xMm: LEFT_COL_X,
    yMm: 78,
    widthMm: CARD_W,
    heightMm: CARD_H,
    aspectRatio: CARD_W / CARD_H,
  },
  // Row 3: بطاقة السكن
  {
    id: 'residence-front',
    groupTitle: 'بطاقة السكن',
    sideLabel: 'وجه أمامي',
    fullLabel: 'بطاقة السكن — وجه أمامي',
    xMm: RIGHT_COL_X,
    yMm: 140,
    widthMm: CARD_W,
    heightMm: CARD_H,
    aspectRatio: CARD_W / CARD_H,
  },
  {
    id: 'residence-back',
    groupTitle: 'بطاقة السكن',
    sideLabel: 'وجه خلفي',
    fullLabel: 'بطاقة السكن — وجه خلفي',
    xMm: LEFT_COL_X,
    yMm: 140,
    widthMm: CARD_W,
    heightMm: CARD_H,
    aspectRatio: CARD_W / CARD_H,
  },
  // Row 4: جواز السفر (larger centered frame at bottom of A4)
  {
    id: 'passport',
    groupTitle: 'جواز السفر',
    sideLabel: 'صفحة البيانات (حجم أكبر)',
    fullLabel: 'جواز السفر',
    xMm: PASSPORT_X,
    yMm: 204,
    widthMm: PASSPORT_W,
    heightMm: PASSPORT_H,
    aspectRatio: PASSPORT_W / PASSPORT_H,
  },
];

export type DocumentLayoutMode = 'single' | 'duplex';

// Centered card X coordinate (62 mm) ensures exact 0 mm horizontal alignment
// when flipped along the long edge in duplex (double-sided) A4 printing.
const DUPLEX_CARD_X = (A4_DOC_WIDTH_MM - CARD_W) / 2; // 62 mm

export const DUPLEX_FRONT_SLOTS: DocumentSlotSpec[] = [
  {
    id: 'unified-front',
    groupTitle: 'البطاقة الموحدة',
    sideLabel: 'وجه أمامي',
    fullLabel: 'البطاقة الموحدة — وجه أمامي',
    xMm: DUPLEX_CARD_X,
    yMm: 16,
    widthMm: CARD_W,
    heightMm: CARD_H,
    aspectRatio: CARD_W / CARD_H,
  },
  {
    id: 'ration-front',
    groupTitle: 'البطاقة التموينية',
    sideLabel: 'وجه أمامي',
    fullLabel: 'البطاقة التموينية — وجه أمامي',
    xMm: DUPLEX_CARD_X,
    yMm: 78,
    widthMm: CARD_W,
    heightMm: CARD_H,
    aspectRatio: CARD_W / CARD_H,
  },
  {
    id: 'residence-front',
    groupTitle: 'بطاقة السكن',
    sideLabel: 'وجه أمامي',
    fullLabel: 'بطاقة السكن — وجه أمامي',
    xMm: DUPLEX_CARD_X,
    yMm: 140,
    widthMm: CARD_W,
    heightMm: CARD_H,
    aspectRatio: CARD_W / CARD_H,
  },
  {
    id: 'passport',
    groupTitle: 'جواز السفر',
    sideLabel: 'صفحة البيانات (حجم أكبر)',
    fullLabel: 'جواز السفر',
    xMm: PASSPORT_X,
    yMm: 204,
    widthMm: PASSPORT_W,
    heightMm: PASSPORT_H,
    aspectRatio: PASSPORT_W / PASSPORT_H,
  },
];

// Sheet 2 strictly contains the back faces of the 3 ID cards — NO passport and NO background.
export const DUPLEX_BACK_SLOTS: DocumentSlotSpec[] = [
  {
    id: 'unified-back',
    groupTitle: 'البطاقة الموحدة',
    sideLabel: 'وجه خلفي',
    fullLabel: 'البطاقة الموحدة — وجه خلفي',
    xMm: DUPLEX_CARD_X,
    yMm: 16,
    widthMm: CARD_W,
    heightMm: CARD_H,
    aspectRatio: CARD_W / CARD_H,
  },
  {
    id: 'ration-back',
    groupTitle: 'البطاقة التموينية',
    sideLabel: 'وجه خلفي',
    fullLabel: 'البطاقة التموينية — وجه خلفي',
    xMm: DUPLEX_CARD_X,
    yMm: 78,
    widthMm: CARD_W,
    heightMm: CARD_H,
    aspectRatio: CARD_W / CARD_H,
  },
  {
    id: 'residence-back',
    groupTitle: 'بطاقة السكن',
    sideLabel: 'وجه خلفي',
    fullLabel: 'بطاقة السكن — وجه خلفي',
    xMm: DUPLEX_CARD_X,
    yMm: 140,
    widthMm: CARD_W,
    heightMm: CARD_H,
    aspectRatio: CARD_W / CARD_H,
  },
];

export function cloneDefaultCorners(): QuadCorners {
  return [
    {x: 0, y: 0},
    {x: 1, y: 0},
    {x: 1, y: 1},
    {x: 0, y: 1},
  ];
}

export function createDefaultSettings(): DocumentEditSettings {
  return {
    ...DEFAULT_EDIT_SETTINGS,
    corners: cloneDefaultCorners(),
  };
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('تعذر قراءة ملف الصورة.'));
    img.src = src;
  });
}

/**
 * Downscales very large phone camera uploads in-memory so dragging corners stays buttery smooth
 * while retaining sharp 300 DPI print fidelity.
 */
export async function readFileAsBoundedDataUrl(
  file: File,
  maxDimension = 1800,
): Promise<string> {
  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('تعذر قراءة الصورة المختارة.'));
    reader.readAsDataURL(file);
  });

  const img = await loadImageElement(rawUrl);
  const longest = Math.max(img.naturalWidth, img.naturalHeight);
  if (longest <= maxDimension) {
    return rawUrl;
  }

  const scale = maxDimension / longest;
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return rawUrl;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', 0.92);
}

/**
 * Draws the source image onto an offscreen canvas with quarter-turn + fine-angle rotation applied.
 */
export function buildRotatedSourceCanvas(
  img: HTMLImageElement,
  rotateQuarter: 0 | 1 | 2 | 3,
  fineAngle: number,
  maxDim = 1500,
): HTMLCanvasElement {
  const swapped = rotateQuarter % 2 === 1;
  const baseW = swapped ? img.naturalHeight : img.naturalWidth;
  const baseH = swapped ? img.naturalWidth : img.naturalHeight;

  const scale = Math.min(1, maxDim / Math.max(baseW, baseH));
  const drawW = Math.max(1, Math.round(img.naturalWidth * scale));
  const drawH = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvasW = Math.max(1, Math.round(baseW * scale));
  const canvasH = Math.max(1, Math.round(baseH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('تعذر إنشاء مساحة التعديل.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvasW, canvasH);
  ctx.translate(canvasW / 2, canvasH / 2);
  ctx.rotate(((rotateQuarter * 90 + fineAngle) * Math.PI) / 180);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);

  return canvas;
}

/**
 * Solves an 8x8 linear system (A * x = b) via Gaussian elimination with partial pivoting.
 */
function solveLinearSystem(matrix: number[][], rhs: number[]): number[] | null {
  const n = rhs.length;
  const A = matrix.map((row, idx) => [...row, rhs[idx]]);

  for (let col = 0; col < n; col += 1) {
    let pivotRow = col;
    let maxVal = Math.abs(A[col][col]);
    for (let r = col + 1; r < n; r += 1) {
      const val = Math.abs(A[r][col]);
      if (val > maxVal) {
        maxVal = val;
        pivotRow = r;
      }
    }
    if (maxVal < 1e-10) return null;
    if (pivotRow !== col) {
      [A[col], A[pivotRow]] = [A[pivotRow], A[col]];
    }

    const pivot = A[col][col];
    for (let r = col + 1; r < n; r += 1) {
      const factor = A[r][col] / pivot;
      for (let c = col; c <= n; c += 1) {
        A[r][c] -= factor * A[col][c];
      }
    }
  }

  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r -= 1) {
    let sum = A[r][n];
    for (let c = r + 1; c < n; c += 1) {
      sum -= A[r][c] * x[c];
    }
    x[r] = sum / A[r][r];
  }
  return x;
}

/**
 * Computes projective homography H mapping destination rectangle (0..w, 0..h)
 * directly to arbitrary source quadrilateral [TL, TR, BR, BL].
 */
function computeInverseHomography(
  dstW: number,
  dstH: number,
  srcCorners: [
    {x: number; y: number},
    {x: number; y: number},
    {x: number; y: number},
    {x: number; y: number},
  ],
): number[] | null {
  const dstPts = [
    {x: 0, y: 0},
    {x: dstW, y: 0},
    {x: dstW, y: dstH},
    {x: 0, y: dstH},
  ];

  const A: number[][] = [];
  const b: number[] = [];

  for (let i = 0; i < 4; i += 1) {
    const {x, y} = dstPts[i];
    const {x: u, y: v} = srcCorners[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }

  const h = solveLinearSystem(A, b);
  if (!h) return null;
  return [...h, 1];
}

function clampChannel(value: number): number {
  if (value <= 0) return 0;
  if (value >= 255) return 255;
  return value;
}

function applyToneAdjust(
  r: number,
  g: number,
  b: number,
  brightness: number,
  contrast: number,
  filter: DocumentFilterMode,
): [number, number, number] {
  let effectiveBrightness = brightness;
  let effectiveContrast = contrast;
  if (filter === 'enhanced') {
    effectiveBrightness *= 1.08;
    effectiveContrast *= 1.28;
  } else if (filter === 'bw') {
    effectiveBrightness *= 1.12;
    effectiveContrast *= 1.55;
  }

  const adjust = (c: number) =>
    clampChannel((c - 128) * effectiveContrast + 128 * effectiveBrightness);

  const ar = adjust(r);
  const ag = adjust(g);
  const ab = adjust(b);

  if (filter === 'bw') {
    const lum = 0.299 * ar + 0.587 * ag + 0.114 * ab;
    // Soft crisp threshold curve that preserves handwriting & stamps while cleaning paper gray
    const boosted = clampChannel((lum - 145) * 2.1 + 145);
    return [boosted, boosted, boosted];
  }

  return [ar, ag, ab];
}

/**
 * Warps the rotated source canvas using the 4 user-dragged corner points into a perfectly
 * flat rectangular canvas with brightness/contrast/filter enhancements applied.
 */
export function warpDocumentToCanvas(
  sourceCanvas: HTMLCanvasElement,
  corners: QuadCorners,
  targetWidthPx: number,
  targetHeightPx: number,
  settings: Pick<DocumentEditSettings, 'brightness' | 'contrast' | 'filter'>,
): HTMLCanvasElement {
  const srcW = sourceCanvas.width;
  const srcH = sourceCanvas.height;
  const srcCtx = sourceCanvas.getContext('2d', {willReadFrequently: true});
  if (!srcCtx) {
    throw new Error('تعذر قراءة بيانات الصورة.');
  }
  const srcImage = srcCtx.getImageData(0, 0, srcW, srcH);
  const srcData = srcImage.data;

  const srcPts: [
    {x: number; y: number},
    {x: number; y: number},
    {x: number; y: number},
    {x: number; y: number},
  ] = [
    {x: corners[0].x * (srcW - 1), y: corners[0].y * (srcH - 1)},
    {x: corners[1].x * (srcW - 1), y: corners[1].y * (srcH - 1)},
    {x: corners[2].x * (srcW - 1), y: corners[2].y * (srcH - 1)},
    {x: corners[3].x * (srcW - 1), y: corners[3].y * (srcH - 1)},
  ];

  const dstCanvas = document.createElement('canvas');
  dstCanvas.width = targetWidthPx;
  dstCanvas.height = targetHeightPx;
  const dstCtx = dstCanvas.getContext('2d');
  if (!dstCtx) {
    throw new Error('تعذر إنشاء الصورة المعدّلة.');
  }

  const H = computeInverseHomography(targetWidthPx - 1, targetHeightPx - 1, srcPts);
  if (!H) {
    // Fallback if corners are degenerate/collinear
    dstCtx.fillStyle = '#FFFFFF';
    dstCtx.fillRect(0, 0, targetWidthPx, targetHeightPx);
    dstCtx.drawImage(sourceCanvas, 0, 0, targetWidthPx, targetHeightPx);
    return dstCanvas;
  }

  const dstImage = dstCtx.createImageData(targetWidthPx, targetHeightPx);
  const dstData = dstImage.data;
  const [h0, h1, h2, h3, h4, h5, h6, h7, h8] = H;
  const {brightness, contrast, filter} = settings;

  for (let y = 0; y < targetHeightPx; y += 1) {
    const rowNumX = h1 * y + h2;
    const rowNumY = h4 * y + h5;
    const rowDen = h7 * y + h8;

    for (let x = 0; x < targetWidthPx; x += 1) {
      const denom = h6 * x + rowDen;
      const sx = (h0 * x + rowNumX) / denom;
      const sy = (h3 * x + rowNumY) / denom;
      const outIdx = (y * targetWidthPx + x) * 4;

      if (sx < 0 || sy < 0 || sx > srcW - 1 || sy > srcH - 1) {
        dstData[outIdx] = 255;
        dstData[outIdx + 1] = 255;
        dstData[outIdx + 2] = 255;
        dstData[outIdx + 3] = 255;
        continue;
      }

      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const x1 = Math.min(srcW - 1, x0 + 1);
      const y1 = Math.min(srcH - 1, y0 + 1);
      const fx = sx - x0;
      const fy = sy - y0;
      const w00 = (1 - fx) * (1 - fy);
      const w10 = fx * (1 - fy);
      const w01 = (1 - fx) * fy;
      const w11 = fx * fy;

      const i00 = (y0 * srcW + x0) * 4;
      const i10 = (y0 * srcW + x1) * 4;
      const i01 = (y1 * srcW + x0) * 4;
      const i11 = (y1 * srcW + x1) * 4;

      const r =
        srcData[i00] * w00 +
        srcData[i10] * w10 +
        srcData[i01] * w01 +
        srcData[i11] * w11;
      const g =
        srcData[i00 + 1] * w00 +
        srcData[i10 + 1] * w10 +
        srcData[i01 + 1] * w01 +
        srcData[i11 + 1] * w11;
      const b =
        srcData[i00 + 2] * w00 +
        srcData[i10 + 2] * w10 +
        srcData[i01 + 2] * w01 +
        srcData[i11 + 2] * w11;

      const [tr, tg, tb] = applyToneAdjust(r, g, b, brightness, contrast, filter);
      dstData[outIdx] = tr;
      dstData[outIdx + 1] = tg;
      dstData[outIdx + 2] = tb;
      dstData[outIdx + 3] = 255;
    }
  }

  dstCtx.putImageData(dstImage, 0, 0);
  return dstCanvas;
}

async function renderA4SlotsSheetDataUrl(
  slots: Partial<Record<DocumentSlotId, StoredDocumentSlot>>,
  slotSpecs: DocumentSlotSpec[],
): Promise<string> {
  const pageWidthPx = Math.round(A4_DOC_WIDTH_MM * PX_PER_MM); // 2480
  const pageHeightPx = Math.round(A4_DOC_HEIGHT_MM * PX_PER_MM); // 3508

  const canvas = document.createElement('canvas');
  canvas.width = pageWidthPx;
  canvas.height = pageHeightPx;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('تعذر إنشاء ورقة A4.');
  }

  // Crisp pure white background — images only, no labels, borders, or passport background on page 2
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, pageWidthPx, pageHeightPx);

  for (const slot of slotSpecs) {
    const stored = slots[slot.id];
    if (!stored) continue;

    const x = Math.round(slot.xMm * PX_PER_MM);
    const y = Math.round(slot.yMm * PX_PER_MM);
    const w = Math.round(slot.widthMm * PX_PER_MM);
    const h = Math.round(slot.heightMm * PX_PER_MM);

    // Re-warp straight from the high-res original at exact 300 DPI slot dimensions
    const img = await loadImageElement(stored.originalDataUrl);
    const rotated = buildRotatedSourceCanvas(
      img,
      stored.settings.rotateQuarter,
      stored.settings.fineAngle,
      Math.max(1600, w),
    );
    const warped = warpDocumentToCanvas(
      rotated,
      stored.settings.corners,
      w,
      h,
      stored.settings,
    );
    ctx.drawImage(warped, x, y, w, h);
  }

  return canvas.toDataURL('image/png');
}

/**
 * Single-sheet 300 DPI portrait A4 PNG (2480 × 3508 px) with all 6 card sides + Passport below.
 */
export function renderDocumentsA4SheetDataUrl(
  slots: Partial<Record<DocumentSlotId, StoredDocumentSlot>>,
): Promise<string> {
  return renderA4SlotsSheetDataUrl(slots, DOCUMENT_SLOTS);
}

/**
 * Duplex Sheet 1 (Front) — 300 DPI portrait A4 PNG:
 * Centered front faces of Unified ID, Ration Card, Residence Card + Passport below.
 */
export function renderDocumentsDuplexFrontDataUrl(
  slots: Partial<Record<DocumentSlotId, StoredDocumentSlot>>,
): Promise<string> {
  return renderA4SlotsSheetDataUrl(slots, DUPLEX_FRONT_SLOTS);
}

/**
 * Duplex Sheet 2 (Back) — 300 DPI portrait A4 PNG:
 * Centered back faces of the 3 ID cards only — passport area strictly pure white blank space.
 */
export function renderDocumentsDuplexBackDataUrl(
  slots: Partial<Record<DocumentSlotId, StoredDocumentSlot>>,
): Promise<string> {
  return renderA4SlotsSheetDataUrl(slots, DUPLEX_BACK_SLOTS);
}

