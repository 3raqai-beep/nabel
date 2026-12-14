import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  useVelocity,
} from 'motion/react';
import {useEffect, useRef, useState} from 'react';

interface ClickPulse {
  id: number;
  x: number;
  y: number;
}

interface BurstParticle {
  angle: number;
  distance: number;
  size: number;
  color: string;
  glow: string;
  isShard: boolean;
  delay: number;
}

interface ButtonExplosion {
  id: number;
  x: number;
  y: number;
  particles: BurstParticle[];
}

const INTERACTIVE_SELECTOR =
  'button, a, [role="button"], [role="tab"], summary, label[for], input[type="checkbox"], input[type="radio"], select, .cursor-pointer';
const TEXT_INPUT_SELECTOR =
  'input:not([type="checkbox"]):not([type="radio"]), textarea, [contenteditable="true"]';

const PARTICLE_PALETTE = [
  {color: '#7DD3FC', glow: 'rgba(56, 189, 248, 0.85)'},
  {color: '#FDE68A', glow: 'rgba(251, 191, 36, 0.85)'},
  {color: '#FFFFFF', glow: 'rgba(224, 242, 254, 0.9)'},
  {color: '#60A5FA', glow: 'rgba(59, 130, 246, 0.85)'},
];

function createExplosionParticles(): BurstParticle[] {
  const count = 12;
  return Array.from({length: count}, (_, i) => {
    const baseAngle = (i / count) * Math.PI * 2;
    const jitterAngle = (Math.random() - 0.5) * 0.28;
    const palette = PARTICLE_PALETTE[i % PARTICLE_PALETTE.length];
    return {
      angle: baseAngle + jitterAngle,
      distance: 28 + Math.random() * 24,
      size: i % 3 === 0 ? 5 : 3.5,
      color: palette.color,
      glow: palette.glow,
      isShard: i % 2 === 0,
      delay: (i % 3) * 0.015,
    };
  });
}

export function GlassCursor() {
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [isInteractive, setIsInteractive] = useState(false);
  const [isTextField, setIsTextField] = useState(false);
  const [isPressed, setIsPressed] = useState(false);
  const [isExplodingHalo, setIsExplodingHalo] = useState(false);
  const [pulses, setPulses] = useState<ClickPulse[]>([]);
  const [explosions, setExplosions] = useState<ButtonExplosion[]>([]);
  const timersRef = useRef<number[]>([]);

  const rawX = useMotionValue(-120);
  const rawY = useMotionValue(-120);

  // Instantaneous precision hotspot for the modern pointer tip
  const pointerX = useSpring(rawX, {stiffness: 1800, damping: 55, mass: 0.12});
  const pointerY = useSpring(rawY, {stiffness: 1800, damping: 55, mass: 0.12});

  // Subtle trailing frosted-glass halo & magnetic reticle
  const auraX = useSpring(rawX, {stiffness: 320, damping: 28, mass: 0.45});
  const auraY = useSpring(rawY, {stiffness: 320, damping: 28, mass: 0.45});

  // Velocity-based micro-tilt for fluid modern motion
  const velX = useVelocity(rawX);
  const rawTilt = useTransform(velX, [-1600, 0, 1600], [-10, 0, 10]);
  const smoothTilt = useSpring(rawTilt, {stiffness: 280, damping: 26});

  useEffect(() => {
    const finePointer = window.matchMedia('(pointer: fine) and (hover: hover)');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      mozFullScreenElement?: Element | null;
    };

    const evaluate = () => {
      const fsEl =
        doc.fullscreenElement ||
        doc.webkitFullscreenElement ||
        doc.mozFullScreenElement;
      const blockedBySubFullscreen =
        Boolean(fsEl) && fsEl !== document.documentElement;
      const active =
        finePointer.matches && !reducedMotion.matches && !blockedBySubFullscreen;
      setEnabled(active);
      document.documentElement.classList.toggle('custom-cursor-active', active);
    };

    evaluate();
    finePointer.addEventListener('change', evaluate);
    reducedMotion.addEventListener('change', evaluate);
    document.addEventListener('fullscreenchange', evaluate);
    document.addEventListener('webkitfullscreenchange', evaluate);

    return () => {
      finePointer.removeEventListener('change', evaluate);
      reducedMotion.removeEventListener('change', evaluate);
      document.removeEventListener('fullscreenchange', evaluate);
      document.removeEventListener('webkitfullscreenchange', evaluate);
      document.documentElement.classList.remove('custom-cursor-active');
    };
  }, []);

  useEffect(() => {
    if (!enabled) return;

    const scheduleTimer = (fn: () => void, ms: number) => {
      const timerId = window.setTimeout(() => {
        timersRef.current = timersRef.current.filter((t) => t !== timerId);
        fn();
      }, ms);
      timersRef.current.push(timerId);
    };

    const handleMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') {
        return;
      }
      rawX.set(e.clientX);
      rawY.set(e.clientY);
      setVisible(true);

      const target = e.target as HTMLElement | null;
      if (target) {
        setIsTextField(Boolean(target.closest(TEXT_INPUT_SELECTOR)));
        setIsInteractive(Boolean(target.closest(INTERACTIVE_SELECTOR)));
      }
    };

    const handleDown = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') {
        return;
      }
      setIsPressed(true);
      const target = e.target as HTMLElement | null;
      const clickedButton = Boolean(target?.closest(INTERACTIVE_SELECTOR));
      const id = Date.now() + Math.random();

      if (clickedButton) {
        setIsExplodingHalo(true);
        scheduleTimer(() => setIsExplodingHalo(false), 260);

        setExplosions((prev) => [
          ...prev.slice(-2),
          {
            id,
            x: e.clientX,
            y: e.clientY,
            particles: createExplosionParticles(),
          },
        ]);
        scheduleTimer(() => {
          setExplosions((prev) => prev.filter((item) => item.id !== id));
        }, 620);
      } else {
        setPulses((prev) => [...prev.slice(-2), {id, x: e.clientX, y: e.clientY}]);
        scheduleTimer(() => {
          setPulses((prev) => prev.filter((item) => item.id !== id));
        }, 360);
      }
    };

    const handleUp = () => setIsPressed(false);
    const handleLeave = () => setVisible(false);

    window.addEventListener('pointermove', handleMove, {passive: true});
    window.addEventListener('pointerdown', handleDown, {passive: true});
    window.addEventListener('pointerup', handleUp, {passive: true});
    document.addEventListener('mouseleave', handleLeave);

    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerdown', handleDown);
      window.removeEventListener('pointerup', handleUp);
      document.removeEventListener('mouseleave', handleLeave);
      timersRef.current.forEach((timerId) => window.clearTimeout(timerId));
      timersRef.current = [];
    };
  }, [enabled, rawX, rawY]);

  if (!enabled) return null;

  const showPointer = visible && !isTextField;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden"
    >
      {/* Crisp micro-ripple on non-button click */}
      <AnimatePresence>
        {pulses.map((pulse) => (
          <motion.span
            key={pulse.id}
            initial={{
              x: pulse.x - 14,
              y: pulse.y - 14,
              scale: 0.35,
              opacity: 0.85,
            }}
            animate={{
              x: pulse.x - 14,
              y: pulse.y - 14,
              scale: 1.9,
              opacity: 0,
            }}
            exit={{opacity: 0}}
            transition={{duration: 0.34, ease: [0.16, 1, 0.3, 1]}}
            className="absolute h-7 w-7 rounded-full border border-sky-300/80 shadow-[0_0_16px_rgba(56,189,248,0.55)]"
          />
        ))}
      </AnimatePresence>

      {/* Rich Luminous Burst Explosion on Button Click */}
      <AnimatePresence>
        {explosions.map((burst) => (
          <div
            key={burst.id}
            style={{left: burst.x, top: burst.y}}
            className="fixed h-0 w-0"
          >
            {/* Central luminous flash */}
            <motion.span
              initial={{scale: 0.25, opacity: 0.95}}
              animate={{scale: 2.2, opacity: 0}}
              exit={{opacity: 0}}
              transition={{duration: 0.28, ease: [0.16, 1, 0.3, 1]}}
              className="absolute -left-3 -top-3 h-6 w-6 rounded-full bg-radial from-white via-sky-300/70 to-transparent blur-[1px]"
            />

            {/* Expanding primary glass reticle shockwave */}
            <motion.span
              initial={{scale: 0.5, rotate: 0, opacity: 0.95}}
              animate={{scale: 2.8, rotate: 75, opacity: 0}}
              exit={{opacity: 0}}
              transition={{duration: 0.44, ease: [0.16, 1, 0.3, 1]}}
              className="absolute -left-4 -top-4 h-8 w-8 rounded-xl border border-sky-300/90 shadow-[0_0_22px_rgba(56,189,248,0.75)]"
            />

            {/* Secondary expanding dashed amber orbital ring */}
            <motion.span
              initial={{scale: 0.55, rotate: 0, opacity: 0.9}}
              animate={{scale: 3.3, rotate: -135, opacity: 0}}
              exit={{opacity: 0}}
              transition={{duration: 0.52, ease: [0.16, 1, 0.3, 1]}}
              className="absolute -left-4 -top-4 h-8 w-8 rounded-full border border-dashed border-amber-200/85"
            />

            {/* 12 radial sparks & shards */}
            {burst.particles.map((particle, idx) => {
              const targetX = Math.cos(particle.angle) * particle.distance;
              const targetY = Math.sin(particle.angle) * particle.distance;
              const angleDeg = (particle.angle * 180) / Math.PI;
              return (
                <motion.span
                  key={idx}
                  initial={{
                    x: 0,
                    y: 0,
                    scale: 1,
                    opacity: 1,
                    rotate: angleDeg,
                  }}
                  animate={{
                    x: targetX,
                    y: targetY,
                    scale: 0.15,
                    opacity: 0,
                    rotate: angleDeg + (particle.isShard ? 45 : 0),
                  }}
                  exit={{opacity: 0}}
                  transition={{
                    duration: 0.48,
                    delay: particle.delay,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  style={{
                    width: particle.isShard ? particle.size * 1.9 : particle.size,
                    height: particle.isShard ? particle.size * 0.75 : particle.size,
                    marginLeft: particle.isShard
                      ? -(particle.size * 0.95)
                      : -(particle.size / 2),
                    marginTop: particle.isShard
                      ? -(particle.size * 0.375)
                      : -(particle.size / 2),
                    backgroundColor: particle.color,
                    boxShadow: `0 0 10px ${particle.glow}`,
                  }}
                  className="absolute rounded-full"
                />
              );
            })}
          </div>
        ))}
      </AnimatePresence>

      {/* Trailing Ambient Frosted Halo & Precision Reticle */}
      <motion.div
        style={{
          x: auraX,
          y: auraY,
          translateX: '-50%',
          translateY: '-50%',
        }}
        animate={{
          opacity: showPointer ? (isExplodingHalo ? 0 : 1) : 0,
          scale: isExplodingHalo
            ? 1.95
            : isPressed
              ? 0.82
              : isInteractive
                ? 1.22
                : 0.92,
        }}
        transition={{
          duration: isExplodingHalo ? 0.18 : 0.22,
          ease: [0.16, 1, 0.3, 1],
        }}
        className="fixed left-0 top-0 flex h-10 w-10 items-center justify-center"
      >
        {/* Subtle luminous glass aura */}
        <span
          className={`absolute inset-0 rounded-full transition-all duration-200 ${
            isInteractive
              ? 'bg-blue-500/20 blur-[6px] scale-110'
              : 'bg-sky-300/10 blur-[8px] scale-90'
          }`}
        />

        {/* Continuous spinning orbital ring & rounded reticle when hovering a button */}
        <motion.div
          animate={{rotate: isInteractive ? 360 : 0}}
          transition={
            isInteractive
              ? {duration: 2.6, repeat: Infinity, ease: 'linear'}
              : {duration: 0.25, ease: [0.16, 1, 0.3, 1]}
          }
          className="relative flex h-8 w-8 items-center justify-center"
        >
          <span
            className={`h-7 w-7 rounded-xl border transition-all duration-200 ${
              isInteractive
                ? 'border-sky-300/80 bg-blue-500/12 shadow-[0_0_18px_rgba(96,165,250,0.5)]'
                : 'border-white/22 bg-white/[0.03]'
            }`}
          />
          {isInteractive && (
            <span className="absolute inset-0 rounded-full border border-dashed border-amber-200/70" />
          )}
        </motion.div>
      </motion.div>

      {/* Sleek Modern Architectural Vector Cursor */}
      <motion.div
        style={{
          x: pointerX,
          y: pointerY,
          rotate: smoothTilt,
          transformOrigin: '2px 2px',
        }}
        animate={{
          opacity: showPointer ? 1 : 0,
          scale: isPressed ? 0.86 : isInteractive ? 1.08 : 1,
        }}
        transition={{duration: 0.14, ease: [0.16, 1, 0.3, 1]}}
        className="fixed left-0 top-0 drop-shadow-[0_4px_12px_rgba(15,23,42,0.75)]"
      >
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="overflow-visible"
        >
          <defs>
            <linearGradient
              id="modernCursorFill"
              x1="3"
              y1="2"
              x2="19"
              y2="20"
              gradientUnits="userSpaceOnUse"
            >
              <stop
                offset="0%"
                stopColor={isInteractive ? '#E0F2FE' : '#FFFFFF'}
              />
              <stop
                offset="55%"
                stopColor={isInteractive ? '#60A5FA' : '#CBD5E1'}
              />
              <stop
                offset="100%"
                stopColor={isInteractive ? '#3B82F6' : '#64748B'}
              />
            </linearGradient>
            <linearGradient
              id="modernCursorStroke"
              x1="2"
              y1="2"
              x2="20"
              y2="20"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#93C5FD" stopOpacity="0.7" />
            </linearGradient>
          </defs>

          {/* Sleek beveled architectural cursor silhouette */}
          <path
            d="M3.2 2.4L19.4 10.6C20.3 11.05 20.18 12.38 19.21 12.66L12.65 14.54L9.76 20.71C9.33 21.62 8.01 21.52 7.72 20.56L2.34 3.55C2.1 2.79 2.5 2.04 3.2 2.4Z"
            fill="url(#modernCursorFill)"
            stroke="url(#modernCursorStroke)"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />

          {/* Tiny crisp precision accent dot near spine */}
          <circle
            cx="8.5"
            cy="9.5"
            r={isInteractive ? '1.45' : '1.1'}
            fill={isInteractive ? '#FDE68A' : '#38BDF8'}
          />
        </svg>
      </motion.div>
    </div>
  );
}
