export interface UploadedMediaItem {
  filename: string;
  url: string;
  size: number;
  createdAt: string;
}

export type ImageUploadTarget = 'backdrop' | 'portrait' | 'card';

export class UploadUnauthorizedError extends Error {
  constructor() {
    super('UNAUTHORIZED');
    this.name = 'UploadUnauthorizedError';
  }
}

const TARGET_PROFILES: Record<
  ImageUploadTarget,
  {maxDimension: number; targetBase64Bytes: number}
> = {
  portrait: {maxDimension: 640, targetBase64Bytes: 190 * 1024},
  card: {maxDimension: 1080, targetBase64Bytes: 300 * 1024},
  backdrop: {maxDimension: 1440, targetBase64Bytes: 480 * 1024},
};

const MAX_ALREADY_OPTIMIZED_WEBP_BYTES = 70 * 1024;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () =>
      reject(new Error('تعذر قراءة ملف الصورة من الجهاز.'));
    reader.readAsDataURL(file);
  });
}

async function decodeImageSource(file: File): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  // Prefer createImageBitmap for off-main-thread decoding + EXIF orientation
  if (
    typeof createImageBitmap === 'function' &&
    file.type !== 'image/svg+xml'
  ) {
    try {
      const bitmap = await createImageBitmap(file, {
        imageOrientation: 'from-image',
      });
      return {
        source: bitmap,
        width: bitmap.width || 1080,
        height: bitmap.height || 720,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fallback to HTMLImageElement below
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () =>
        reject(
          new Error(
            'صيغة الملف غير صالحة أو غير مدعومة. يرجى اختيار صورة صالحة.',
          ),
        );
      img.src = objectUrl;
    });
    if (typeof image.decode === 'function') {
      await image.decode().catch(() => {});
    }
    return {
      source: image,
      width: image.naturalWidth || image.width || 1080,
      height: image.naturalHeight || image.height || 720,
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

function drawStepDownCanvas(
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  targetW: number,
  targetH: number,
): HTMLCanvasElement {
  let currCanvas = document.createElement('canvas');
  let currW = srcW;
  let currH = srcH;
  currCanvas.width = currW;
  currCanvas.height = currH;
  const initCtx = currCanvas.getContext('2d');
  if (!initCtx) {
    throw new Error('تعذر تجهيز الصورة للتحويل في المتصفح.');
  }
  initCtx.drawImage(source, 0, 0, currW, currH);

  // Halve iteratively when shrinking significantly for crisp, stutter-free output
  while (currW * 0.5 > targetW && currH * 0.5 > targetH) {
    const nextW = Math.max(targetW, Math.round(currW * 0.5));
    const nextH = Math.max(targetH, Math.round(currH * 0.5));
    const stepCanvas = document.createElement('canvas');
    stepCanvas.width = nextW;
    stepCanvas.height = nextH;
    const stepCtx = stepCanvas.getContext('2d');
    if (!stepCtx) break;
    stepCtx.imageSmoothingEnabled = true;
    stepCtx.imageSmoothingQuality = 'high';
    stepCtx.drawImage(currCanvas, 0, 0, currW, currH, 0, 0, nextW, nextH);
    currCanvas = stepCanvas;
    currW = nextW;
    currH = nextH;
  }

  if (currW === targetW && currH === targetH) {
    return currCanvas;
  }

  const finalCanvas = document.createElement('canvas');
  finalCanvas.width = targetW;
  finalCanvas.height = targetH;
  const finalCtx = finalCanvas.getContext('2d');
  if (!finalCtx) return currCanvas;
  finalCtx.imageSmoothingEnabled = true;
  finalCtx.imageSmoothingQuality = 'high';
  finalCtx.drawImage(currCanvas, 0, 0, currW, currH, 0, 0, targetW, targetH);
  return finalCanvas;
}

function encodeCanvasFast(canvas: HTMLCanvasElement, quality: number): string {
  const webp = canvas.toDataURL('image/webp', quality);
  if (webp.startsWith('data:image/webp')) {
    return webp;
  }
  return canvas.toDataURL('image/jpeg', quality);
}

async function optimizeImageToDataUrl(
  file: File,
  target: ImageUploadTarget = 'card',
  maxDimensionOverride?: number,
): Promise<{dataUrl: string; wasOptimized: boolean}> {
  const profile = TARGET_PROFILES[target] || TARGET_PROFILES.card;
  const maxDimension = maxDimensionOverride ?? profile.maxDimension;
  const decoded = await decodeImageSource(file);

  try {
    const naturalW = decoded.width;
    const naturalH = decoded.height;
    const normalizedType = file.type.toLowerCase();

    // Only skip conversion if the file is ALREADY a compact WebP within dimension budget
    if (
      normalizedType === 'image/webp' &&
      file.size <= MAX_ALREADY_OPTIMIZED_WEBP_BYTES &&
      Math.max(naturalW, naturalH) <= maxDimension
    ) {
      const directUrl = await readFileAsDataUrl(file);
      return {dataUrl: directUrl, wasOptimized: false};
    }

    // Preserve exact original aspect ratio with zero cropping
    const initialScale = Math.min(1, maxDimension / Math.max(naturalW, naturalH));
    let targetW = Math.max(1, Math.round(naturalW * initialScale));
    let targetH = Math.max(1, Math.round(naturalH * initialScale));

    let canvas = drawStepDownCanvas(
      decoded.source,
      naturalW,
      naturalH,
      targetW,
      targetH,
    );

    const qualities = [0.84, 0.74, 0.64, 0.54];
    let result = encodeCanvasFast(canvas, qualities[0]);

    for (let pass = 1; pass < qualities.length; pass += 1) {
      if (result.length <= profile.targetBase64Bytes) break;

      if (pass >= 2 && Math.max(targetW, targetH) > 560) {
        targetW = Math.max(1, Math.round(targetW * 0.85));
        targetH = Math.max(1, Math.round(targetH * 0.85));
        canvas = drawStepDownCanvas(
          decoded.source,
          naturalW,
          naturalH,
          targetW,
          targetH,
        );
      }

      result = encodeCanvasFast(canvas, qualities[pass]);
    }

    return {dataUrl: result, wasOptimized: true};
  } finally {
    decoded.cleanup();
  }
}

export async function prepareImageDataUrl(
  file: File,
  options?: {maxDimension?: number; target?: ImageUploadTarget},
): Promise<{dataUrl: string; wasOptimized: boolean}> {
  if (file.size === 0) {
    throw new Error('ملف الصورة المختار فارغ.');
  }
  if (file.size > 30 * 1024 * 1024) {
    throw new Error('حجم الصورة كبير جداً (الحد الأقصى قبل التحويل 30 ميغابايت).');
  }

  return optimizeImageToDataUrl(
    file,
    options?.target ?? 'card',
    options?.maxDimension,
  );
}

export async function uploadImageToServer(
  file: File,
  authToken: string,
  options?: {maxDimension?: number; target?: ImageUploadTarget},
): Promise<{
  url: string;
  filename?: string;
  size?: number;
  originalSize: number;
  wasOptimized: boolean;
}> {
  const target: ImageUploadTarget = options?.target ?? 'card';
  // Always convert and compress BEFORE uploading/displaying
  const {dataUrl, wasOptimized} = await prepareImageDataUrl(file, {
    ...options,
    target,
  });

  const res = await fetch('/api/admin/upload', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${authToken}`,
    },
    body: JSON.stringify({dataUrl, target}),
  });

  if (res.status === 401) {
    throw new UploadUnauthorizedError();
  }

  const rawText = await res.text();
  let parsed: {
    url?: string;
    filename?: string;
    size?: number;
    optimized?: boolean;
    error?: string;
  } = {};
  try {
    parsed = JSON.parse(rawText);
  } catch {
    if (res.status === 413) {
      throw new Error('حجم الصورة يتجاوز الحد المسموح على الخادم.');
    }
    throw new Error('استجابة غير متوقعة من الخادم أثناء تحويل ورفع الصورة.');
  }

  if (!res.ok || !parsed.url) {
    throw new Error(parsed.error || 'تعذر تحويل ورفع الصورة.');
  }

  return {
    url: parsed.url,
    filename: parsed.filename,
    size: parsed.size,
    originalSize: file.size,
    wasOptimized: wasOptimized || Boolean(parsed.optimized),
  };
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
