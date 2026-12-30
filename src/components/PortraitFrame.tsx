import {Volume2, VolumeX} from 'lucide-react';
import {useEffect, useRef, useState, type SyntheticEvent} from 'react';
import {resolvePublicUrl} from '../utils/sanitize';

interface PortraitFrameProps {
  variant?: 'hero' | 'compact';
  portraitImage?: string;
  brandName?: string;
  roleLabel?: string;
  compactFrame?: boolean;
  animatedVideo?: boolean;
}

const DEFAULT_PORTRAIT = '/assets/aistudio/Nabel_logo_2b3305ee.png';
const BRAND_VIDEO_WEBM = '/assets/aistudio/brand-intro.webm';
const BRAND_VIDEO_MP4 = '/assets/aistudio/brand-intro.mp4';
const BRAND_VIDEO_POSTER = '/assets/aistudio/brand-intro-poster.webp';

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
  animatedVideo = false,
}: PortraitFrameProps) {
  const [imgError, setImgError] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [videoMuted, setVideoMuted] = useState(true);
  const [hasTransparentBg, setHasTransparentBg] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const safePortrait =
    resolvePublicUrl(portraitImage) || resolvePublicUrl(DEFAULT_PORTRAIT);
  const webmSrc = resolvePublicUrl(BRAND_VIDEO_WEBM);
  const mp4Src = resolvePublicUrl(BRAND_VIDEO_MP4);
  const posterSrc = resolvePublicUrl(BRAND_VIDEO_POSTER);

  useEffect(() => {
    setImgError(false);
    setHasTransparentBg(false);
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setHasTransparentBg(detectImageTransparency(el));
    }
  }, [safePortrait]);

  useEffect(() => {
    if (!animatedVideo || videoError) return;
    const video = videoRef.current;
    if (!video) return;
    video.muted = true;
    video.defaultMuted = true;
    void video.play().catch(() => {
      // Ignore if low-power mode defers playback until first user interaction
    });
  }, [animatedVideo, videoError]);

  const handleImageLoad = (e: SyntheticEvent<HTMLImageElement>) => {
    setHasTransparentBg(detectImageTransparency(e.currentTarget));
  };

  const handleToggleVideoSound = () => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !videoMuted;
    video.muted = nextMuted;
    setVideoMuted(nextMuted);
    if (video.paused) {
      void video.play().catch(() => {});
    }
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

  const showVideo = animatedVideo && !videoError;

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

      {/* Media container: continuous looping logo video or programmer portrait */}
      <div
        className={`relative flex flex-1 items-center justify-center overflow-hidden rounded-xl ${
          showVideo
            ? 'aspect-video w-full border border-white/15 bg-[#04070E] shadow-[0_14px_36px_-12px_rgba(0,0,0,0.75)] ring-1 ring-sky-300/15'
            : `${
                compactFrame ? 'min-h-[155px] sm:min-h-[175px]' : 'min-h-[220px]'
              } ${
                hasTransparentBg
                  ? 'bg-transparent'
                  : 'border border-stone-200/80 bg-[#FCFBF8] shadow-inner'
              }`
        }`}
      >
        {showVideo ? (
          <>
            <video
              ref={videoRef}
              autoPlay
              loop
              muted={videoMuted}
              playsInline
              preload="auto"
              poster={posterSrc}
              aria-label={`الشعار المتحرك - ${brandName}`}
              onError={() => setVideoError(true)}
              className="h-full w-full object-cover object-center"
            >
              <source src={webmSrc} type="video/webm" />
              <source src={mp4Src} type="video/mp4" />
            </video>

            <button
              type="button"
              onClick={handleToggleVideoSound}
              aria-label={videoMuted ? 'تشغيل صوت المقطع' : 'كتم صوت المقطع'}
              title={videoMuted ? 'تشغيل الصوت' : 'كتم الصوت'}
              className="absolute bottom-3 left-3 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-black/55 text-slate-100 backdrop-blur-md transition-colors hover:bg-black/80 hover:text-white cursor-pointer"
            >
              {videoMuted ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4 text-amber-200" />
              )}
            </button>
          </>
        ) : !imgError ? (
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
        {!showVideo && !hasTransparentBg && (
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
