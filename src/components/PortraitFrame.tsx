import {useEffect, useRef, useState, type SyntheticEvent} from 'react';
import {resolvePublicUrl} from '../utils/sanitize';

interface PortraitFrameProps {
  variant?: 'hero' | 'compact';
  portraitImage?: string;
  brandName?: string;
  roleLabel?: string;
  compactFrame?: boolean;
}

const DEFAULT_PORTRAIT = '/assets/aistudio/Nabel_logo_2b3305ee.png';

function detectImageTransparency(img: HTMLImageElement): boolean {
  if (!img.naturalWidth || !img.naturalHeight) return false;
  try {
    const size = 48;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d', {willReadFrequently: true});
    if (!ctx) return false;
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(img, 0, 0, size, size);
    const {data} = ctx.getImageData(0, 0, size, size);

    let transparentTotal = 0;
    let transparentPerimeter = 0;
    let perimeterTotal = 0;
    const totalPixels = size * size;

    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const alpha = data[(y * size + x) * 4 + 3];
        const isTransparent = alpha < 240;
        if (isTransparent) transparentTotal += 1;
        if (x === 0 || x === size - 1 || y === 0 || y === size - 1) {
          perimeterTotal += 1;
          if (isTransparent) transparentPerimeter += 1;
        }
      }
    }

    return (
      transparentPerimeter / perimeterTotal >= 0.15 ||
      transparentTotal / totalPixels >= 0.04
    );
  } catch {
    return false;
  }
}

export function PortraitFrame({
  variant = 'hero',
  portraitImage = DEFAULT_PORTRAIT,
  brandName = 'نبيل الخفاجي',
  roleLabel = 'تطوير البرامج والتطبيقات',
  compactFrame = false,
}: PortraitFrameProps) {
  const [imgError, setImgError] = useState(false);
  const [hasTransparentBg, setHasTransparentBg] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const safePortrait =
    resolvePublicUrl(portraitImage) || resolvePublicUrl(DEFAULT_PORTRAIT);

  useEffect(() => {
    setImgError(false);
    setHasTransparentBg(false);
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setHasTransparentBg(detectImageTransparency(el));
    }
  }, [safePortrait]);

  const handleImageLoad = (e: SyntheticEvent<HTMLImageElement>) => {
    setHasTransparentBg(detectImageTransparency(e.currentTarget));
  };

  if (variant === 'compact') {
    return (
      <div className="relative shrink-0 overflow-hidden rounded-xl border border-white/20 bg-white/10 p-1.5 backdrop-blur-xl shadow-lg">
        <div
          className={`flex h-20 w-20 items-center justify-center overflow-hidden rounded-lg ${
            hasTransparentBg ? 'bg-transparent' : 'bg-[#FCFBF8]'
          }`}
        >
          {!imgError ? (
            <img
              ref={imgRef}
              src={safePortrait}
              alt={brandName}
              decoding="async"
              referrerPolicy="no-referrer"
              onLoad={handleImageLoad}
              onError={() => setImgError(true)}
              className="max-h-full max-w-full object-contain object-center p-0.5"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-slate-800 text-lg font-bold text-slate-200">
              ن خ
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`group relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-white/20 bg-white/[0.06] backdrop-blur-xl shadow-[0_20px_50px_-16px_rgba(0,0,0,0.6)] transition-transform duration-300 ease-out ${
        compactFrame ? 'p-2' : 'p-3'
      }`}
    >
      {/* Subtle top glass specular edge */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/45 to-transparent"
      />

      {/* Portrait container: omits solid mat background when image has transparency and centers image */}
      <div
        className={`relative flex flex-1 items-center justify-center overflow-hidden rounded-xl ${
          compactFrame ? 'min-h-[155px] sm:min-h-[175px]' : 'min-h-[220px]'
        } ${
          hasTransparentBg
            ? 'bg-transparent'
            : 'border border-stone-200/80 bg-[#FCFBF8] shadow-inner'
        }`}
      >
        {!imgError ? (
          <img
            ref={imgRef}
            src={safePortrait}
            alt={`صورة المبرمج ${brandName}`}
            decoding="async"
            referrerPolicy="no-referrer"
            onLoad={handleImageLoad}
            onError={() => setImgError(true)}
            className={`max-w-full object-contain object-center transition-transform duration-500 ease-out group-hover:scale-[1.02] ${
              compactFrame ? 'max-h-[175px]' : 'max-h-full'
            } ${hasTransparentBg ? '' : 'p-1.5'}`}
          />
        ) : (
          <div className="flex h-full min-h-[220px] w-full flex-col items-center justify-center bg-gradient-to-br from-slate-800 to-slate-900 p-6 text-center">
            <span className="font-display text-2xl font-bold text-white">
              {brandName}
            </span>
            <span className="mt-2 text-xs text-slate-300">{roleLabel}</span>
          </div>
        )}
        {/* Delicate inner frame border only when archival ivory mat is active */}
        {!hasTransparentBg && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-2 rounded-lg border border-amber-900/10"
          />
        )}
      </div>

      {/* Caption footer inside the glass bezel */}
      <div className="mt-2.5 flex items-center justify-between gap-3 px-1 text-[11px] text-slate-300">
        <span className="font-display text-xs font-semibold text-white">
          {brandName}
        </span>
        <span className="text-slate-300/80 truncate">{roleLabel}</span>
      </div>
    </div>
  );
}
