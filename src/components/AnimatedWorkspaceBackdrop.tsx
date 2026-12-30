import {useEffect, useState} from 'react';
import {motion, useMotionValue, useSpring, useTransform} from 'motion/react';
import {
  DEFAULT_CUSTOM_PAGE_POSE,
  PAGE_BACKDROP_POSES,
  type PageId,
} from '../data/portfolioData';
import {resolvePublicUrl, sanitizeSafeUrl} from '../utils/sanitize';
import workspaceBackdropAsset from '../assets/images/male_programmer_workspace_1796637800876.jpg';

interface AnimatedWorkspaceBackdropProps {
  activePage: PageId;
  backdropImage: string;
}

const LEGACY_DEFAULT_WORKSPACE_PATH =
  '/src/assets/images/programmer_workspace_backdrop_1796104867257.jpg';
const DEFAULT_WORKSPACE_PATH =
  '/src/assets/images/male_programmer_workspace_1796637800876.jpg';

function detectMobileBackdropMode(): boolean {
  if (typeof window === 'undefined') return false;
  const narrowViewport = window.matchMedia('(max-width: 767px)').matches;
  const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
  return narrowViewport || coarsePointer;
}

export function AnimatedWorkspaceBackdrop({
  activePage,
  backdropImage,
}: AnimatedWorkspaceBackdropProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [isMobileBackdrop, setIsMobileBackdrop] = useState<boolean>(() =>
    detectMobileBackdropMode(),
  );
  const [sweepKey, setSweepKey] = useState(0);

  const sanitized = sanitizeSafeUrl(backdropImage);
  const isDefaultWorkspace =
    !sanitized ||
    sanitized === DEFAULT_WORKSPACE_PATH ||
    sanitized === LEGACY_DEFAULT_WORKSPACE_PATH;
  const safeImageUrl = isDefaultWorkspace
    ? workspaceBackdropAsset
    : resolvePublicUrl(backdropImage);

  useEffect(() => {
    setImageFailed(false);
  }, [safeImageUrl]);

  // Raw pointer values normalized around viewport center (-0.5 .. 0.5)
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const sheenPercentX = useMotionValue(50);
  const sheenPercentY = useMotionValue(35);

  const smoothX = useSpring(pointerX, {stiffness: 65, damping: 22, mass: 0.8});
  const smoothY = useSpring(pointerY, {stiffness: 65, damping: 22, mass: 0.8});
  const smoothSheenX = useSpring(sheenPercentX, {stiffness: 85, damping: 24});
  const smoothSheenY = useSpring(sheenPercentY, {stiffness: 85, damping: 24});

  // Responsive 3D parallax translation & tilt driven by pointer movement (desktop only)
  const parallaxX = useTransform(smoothX, [-0.5, 0.5], [40, -40]);
  const parallaxY = useTransform(smoothY, [-0.5, 0.5], [26, -26]);
  const rotateY = useTransform(smoothX, [-0.5, 0.5], [-2.5, 2.5]);
  const rotateX = useTransform(smoothY, [-0.5, 0.5], [1.9, -1.9]);

  const glassLightBackground = useTransform(
    [smoothSheenX, smoothSheenY],
    ([gx, gy]) =>
      `radial-gradient(620px circle at ${gx}% ${gy}%, rgba(147, 197, 253, 0.14), rgba(59, 130, 246, 0.05) 38%, transparent 70%)`,
  );

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const narrowQuery = window.matchMedia('(max-width: 767px)');
    const coarseQuery = window.matchMedia('(pointer: coarse)');

    const syncEnvironment = () => {
      setPrefersReducedMotion(media.matches);
      setIsMobileBackdrop(narrowQuery.matches || coarseQuery.matches);
    };

    syncEnvironment();
    media.addEventListener('change', syncEnvironment);
    narrowQuery.addEventListener('change', syncEnvironment);
    coarseQuery.addEventListener('change', syncEnvironment);
    return () => {
      media.removeEventListener('change', syncEnvironment);
      narrowQuery.removeEventListener('change', syncEnvironment);
      coarseQuery.removeEventListener('change', syncEnvironment);
    };
  }, []);

  useEffect(() => {
    setSweepKey((prev) => prev + 1);
  }, [activePage]);

  useEffect(() => {
    if (prefersReducedMotion || isMobileBackdrop) {
      return;
    }

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType && event.pointerType !== 'mouse') return;
      const vw = window.innerWidth || 1;
      const vh = window.innerHeight || 1;
      const nx = event.clientX / vw - 0.5;
      const ny = event.clientY / vh - 0.5;
      pointerX.set(nx);
      pointerY.set(ny);
      sheenPercentX.set((event.clientX / vw) * 100);
      sheenPercentY.set((event.clientY / vh) * 100);
    };

    window.addEventListener('pointermove', handlePointerMove, {passive: true});
    return () => window.removeEventListener('pointermove', handlePointerMove);
  }, [
    isMobileBackdrop,
    prefersReducedMotion,
    pointerX,
    pointerY,
    sheenPercentX,
    sheenPercentY,
  ]);

  const pose = PAGE_BACKDROP_POSES[activePage] || DEFAULT_CUSTOM_PAGE_POSE;
  const animateSceneDetails =
    isDefaultWorkspace && !imageFailed && !prefersReducedMotion && !isMobileBackdrop;

  const cameraAnimate = prefersReducedMotion
    ? {x: 0, y: 0, scale: 1.04, rotate: 0}
    : isMobileBackdrop
      ? {
          x: Math.max(-14, Math.min(14, pose.x * 0.3)),
          y: Math.max(-10, Math.min(10, pose.y * 0.3)),
          scale: Math.max(1.06, Math.min(1.12, pose.scale * 0.94)),
          rotate: 0,
        }
      : {
          x: pose.x,
          y: pose.y,
          scale: pose.scale,
          rotate: pose.rotate,
        };

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-screen supports-[height:100lvh]:h-[100lvh] w-full overflow-hidden bg-[#060910] print:hidden"
      style={isMobileBackdrop ? undefined : {perspective: '1200px'}}
    >
      {/* Camera pose container: safe bleed (-inset-8 mobile, -inset-16 desktop) */}
      <motion.div
        className={`absolute will-change-transform ${
          isMobileBackdrop ? '-inset-8' : '-inset-16'
        }`}
        animate={cameraAnimate}
        transition={{
          duration: 0.85,
          ease: [0.16, 1, 0.3, 1],
        }}
      >
        {/* Continuous subtle ambient camera breathing */}
        <motion.div
          className="h-full w-full will-change-transform"
          animate={
            prefersReducedMotion
              ? undefined
              : isMobileBackdrop
                ? {
                    scale: [1, 1.03, 1],
                  }
                : {
                    scale: [1, 1.04, 1],
                    x: [-8, 8, -8],
                    y: [-5, 5, -5],
                  }
          }
          transition={{
            duration: 18,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        >
          {/* Mouse parallax layer (desktop pointer only) */}
          <motion.div
            className="flex h-full w-full items-center justify-center will-change-transform"
            style={
              prefersReducedMotion || isMobileBackdrop
                ? undefined
                : {
                    x: parallaxX,
                    y: parallaxY,
                    rotateX,
                    rotateY,
                    transformStyle: 'preserve-3d',
                  }
            }
          >
            {!imageFailed ? (
              isMobileBackdrop ? (
                /* Mobile-optimized full-bleed cover layer: avoids 16:9 horizontal stretch & GPU mask/filter artifacts */
                <div className="relative h-full w-full overflow-hidden">
                  <img
                    src={safeImageUrl}
                    alt=""
                    decoding="async"
                    fetchPriority="high"
                    referrerPolicy="no-referrer"
                    onError={() => setImageFailed(true)}
                    className="h-full w-full object-cover object-[58%_center] brightness-105 contrast-105 saturate-110 select-none"
                  />
                </div>
              ) : (
                <motion.div
                  className="relative flex shrink-0 items-center justify-center overflow-hidden"
                  style={{
                    width: 'max(100%, calc((100lvh + 140px) * 16 / 9))',
                    aspectRatio: '16 / 9',
                  }}
                  animate={{
                    filter: `blur(${pose.blur}px) brightness(1.08) saturate(1.14) contrast(1.06)`,
                  }}
                  transition={{duration: 0.75, ease: [0.16, 1, 0.3, 1]}}
                >
                  {/* Base Workspace Scene */}
                  <img
                    src={safeImageUrl}
                    alt=""
                    decoding="async"
                    fetchPriority="high"
                    referrerPolicy="no-referrer"
                    onError={() => setImageFailed(true)}
                    className="h-full w-full object-cover object-center select-none"
                  />

                  {/* Synchronized Regional Animations over Monitors, Body, Hands & Desk Lamp */}
                  {animateSceneDetails && (
                    <>
                      {/* 1. Programmer Upper Body & Head subtle natural breathing / attentive focus */}
                      <motion.img
                        src={safeImageUrl}
                        alt=""
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center select-none will-change-transform"
                        style={{
                          WebkitMaskImage:
                            'radial-gradient(ellipse 14% 30% at 67% 43%, black 42%, transparent 80%)',
                          maskImage:
                            'radial-gradient(ellipse 14% 30% at 67% 43%, black 42%, transparent 80%)',
                          transformOrigin: '68% 72%',
                        }}
                        animate={{
                          y: [0, -3.5, 0.8, -2.5, 0],
                          x: [0, -1.5, 0.5, -1, 0],
                          rotate: [0, -0.45, 0.2, -0.3, 0],
                          scale: [1, 1.007, 1, 1.005, 1],
                        }}
                        transition={{
                          duration: 5.4,
                          repeat: Infinity,
                          ease: 'easeInOut',
                        }}
                      />

                      {/* 2. Hands & Forearms typing / mouse motion on keyboard */}
                      <motion.img
                        src={safeImageUrl}
                        alt=""
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center select-none will-change-transform"
                        style={{
                          WebkitMaskImage:
                            'radial-gradient(ellipse 12% 10% at 54% 66%, black 45%, transparent 80%)',
                          maskImage:
                            'radial-gradient(ellipse 12% 10% at 54% 66%, black 45%, transparent 80%)',
                          transformOrigin: '60% 68%',
                        }}
                        animate={{
                          x: [0, -2.4, 1.6, -2.0, 1.0, 0],
                          y: [0, -2.0, 1.0, -2.2, 0.7, 0],
                          rotate: [0, -0.65, 0.4, -0.5, 0.25, 0],
                        }}
                        transition={{
                          duration: 2.2,
                          repeat: Infinity,
                          ease: 'easeInOut',
                        }}
                      />

                      {/* 3. Left Code Monitor: scrolling code stream, active typing highlight & cursor pulse */}
                      <div
                        className="pointer-events-none absolute overflow-hidden"
                        style={{
                          left: '25%',
                          top: '32.8%',
                          width: '17.8%',
                          height: '28.7%',
                          clipPath: 'polygon(0% 0%, 100% 6%, 100% 88%, 0% 100%)',
                        }}
                      >
                        <motion.div
                          className="absolute inset-x-0 -top-full h-[200%] opacity-65 mix-blend-screen"
                          animate={{y: ['0%', '-50%']}}
                          transition={{
                            duration: 9,
                            repeat: Infinity,
                            ease: 'linear',
                          }}
                        >
                          <div className="space-y-[5px] px-[18%] py-[10%]">
                            {[
                              {w: '48%', c: 'bg-sky-300/60'},
                              {w: '72%', c: 'bg-blue-400/50'},
                              {w: '36%', c: 'bg-amber-200/55'},
                              {w: '64%', c: 'bg-cyan-300/45'},
                              {w: '54%', c: 'bg-sky-200/50'},
                              {w: '80%', c: 'bg-blue-300/45'},
                              {w: '42%', c: 'bg-emerald-300/50'},
                              {w: '68%', c: 'bg-sky-300/55'},
                              {w: '30%', c: 'bg-amber-300/50'},
                              {w: '58%', c: 'bg-blue-400/45'},
                              {w: '76%', c: 'bg-cyan-200/50'},
                              {w: '46%', c: 'bg-sky-300/55'},
                              {w: '48%', c: 'bg-sky-300/60'},
                              {w: '72%', c: 'bg-blue-400/50'},
                              {w: '36%', c: 'bg-amber-200/55'},
                              {w: '64%', c: 'bg-cyan-300/45'},
                              {w: '54%', c: 'bg-sky-200/50'},
                              {w: '80%', c: 'bg-blue-300/45'},
                              {w: '42%', c: 'bg-emerald-300/50'},
                              {w: '68%', c: 'bg-sky-300/55'},
                            ].map((line, i) => (
                              <div
                                key={i}
                                className={`h-[2px] rounded-full ${line.c}`}
                                style={{width: line.w}}
                              />
                            ))}
                          </div>
                        </motion.div>

                        <motion.div
                          className="absolute inset-x-[12%] h-[10%] rounded-sm bg-sky-400/20"
                          animate={{
                            top: ['28%', '46%', '38%', '60%', '28%'],
                            opacity: [0.35, 0.75, 0.45, 0.7, 0.35],
                          }}
                          transition={{
                            duration: 4.4,
                            repeat: Infinity,
                            ease: 'easeInOut',
                          }}
                        >
                          <motion.span
                            className="absolute top-1/2 left-[52%] h-[60%] w-[2px] -translate-y-1/2 bg-amber-200"
                            animate={{opacity: [1, 0, 1]}}
                            transition={{duration: 0.75, repeat: Infinity}}
                          />
                        </motion.div>
                      </div>

                      {/* 4. Right UI Design Monitor: live wireframe cards pulse & interactive cursor sweep */}
                      <div
                        className="pointer-events-none absolute overflow-hidden"
                        style={{
                          left: '43.3%',
                          top: '34.5%',
                          width: '16.7%',
                          height: '23.1%',
                          clipPath: 'polygon(0% 0%, 100% 5%, 100% 88%, 0% 100%)',
                        }}
                      >
                        <motion.div
                          className="absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-blue-400/22 to-transparent"
                          animate={{x: ['-80%', '220%']}}
                          transition={{
                            duration: 5.5,
                            repeat: Infinity,
                            ease: 'easeInOut',
                          }}
                        />

                        <motion.div
                          className="absolute h-[26%] w-[26%] rounded border border-blue-500/45 bg-blue-400/12"
                          animate={{
                            left: ['18%', '48%', '48%', '20%', '18%'],
                            top: ['26%', '26%', '54%', '54%', '26%'],
                          }}
                          transition={{
                            duration: 6.6,
                            repeat: Infinity,
                            ease: 'easeInOut',
                          }}
                        />
                      </div>

                      {/* 5. Warm Desk Edison Lamp subtle ambient glow */}
                      <motion.div
                        className="pointer-events-none absolute rounded-full bg-amber-300/25 blur-xl mix-blend-screen"
                        style={{
                          left: '12.5%',
                          top: '52%',
                          width: '7%',
                          height: '14%',
                        }}
                        animate={{
                          opacity: [0.45, 0.85, 0.55, 0.9, 0.45],
                          scale: [0.95, 1.08, 0.98, 1.06, 0.95],
                        }}
                        transition={{
                          duration: 4.8,
                          repeat: Infinity,
                          ease: 'easeInOut',
                        }}
                      />
                    </>
                  )}
                </motion.div>
              )
            ) : (
              <div className="h-full w-full bg-[radial-gradient(ellipse_at_top_right,#1e3a8a_0%,#0b1428_55%,#050810_100%)]" />
            )}
          </motion.div>
        </motion.div>
      </motion.div>

      {/* Page-specific atmospheric tint */}
      <motion.div
        className="absolute inset-0"
        animate={{backgroundColor: pose.tintColor}}
        transition={{duration: 0.75, ease: [0.16, 1, 0.3, 1]}}
      />

      {/* Balanced translucent contrast scrim preserving vivid background photography */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#060910]/45 via-[#070b14]/20 to-[#05080f]/60" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgba(4,7,14,0.45)_100%)]" />

      {/* Subtle frosted glass architectural grid texture */}
      <div
        className="absolute inset-0 opacity-[0.055]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.4) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.4) 1px, transparent 1px)',
          backgroundSize: '72px 72px',
        }}
      />

      {/* Mouse-tracking glass specular reflection (desktop only) */}
      {!prefersReducedMotion && !isMobileBackdrop && (
        <motion.div
          className="absolute inset-0"
          style={{background: glassLightBackground}}
        />
      )}

      {/* Frosted glass refraction sweep triggered on page change */}
      {!prefersReducedMotion && !isMobileBackdrop && (
        <motion.div
          key={sweepKey}
          initial={{opacity: 0.5, x: '110%'}}
          animate={{opacity: 0, x: '-110%'}}
          transition={{duration: 0.85, ease: [0.16, 1, 0.3, 1]}}
          className="absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/14 to-transparent blur-xl"
        />
      )}
    </div>
  );
}
