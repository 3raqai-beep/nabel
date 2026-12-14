import {
  ArrowLeftRight,
  Bot,
  Crown,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {useEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {ChessPieceSvg} from '../components/ChessPieceSvg';
import {PortraitFrame} from '../components/PortraitFrame';
import type {SiteContent} from '../data/portfolioData';
import {playChessSound} from '../utils/chessAudio';
import {resolvePublicUrl} from '../utils/sanitize';
import {
  applyChessMove,
  chooseBotMove,
  createInitialChessState,
  findCheckingSquares,
  findKing,
  getLegalMoves,
  getMaterialSummary,
  oppositeColor,
  undoChessMove,
  type ChessMove,
  type ChessState,
  type DifficultyLevel,
  type PieceColor,
  type PieceType,
  type PromotionType,
  type Square,
} from '../utils/chessEngine';

type PlayMode = 'bot' | 'local';
type BoardThemeId = 'glass' | 'classic' | 'emerald';

interface ChessStats {
  wins: number;
  draws: number;
  losses: number;
}

const STATS_STORAGE_KEY = 'nabel_chess_stats_v1';

const BOARD_THEMES: Record<
  BoardThemeId,
  {
    label: string;
    light: string;
    dark: string;
    coordLight: string;
    coordDark: string;
    frame: string;
  }
> = {
  glass: {
    label: 'زجاجي داكن',
    light: 'bg-slate-300/90',
    dark: 'bg-slate-700/95',
    coordLight: 'text-slate-700/75',
    coordDark: 'text-slate-300/75',
    frame: 'border-white/20 bg-slate-950/75',
  },
  classic: {
    label: 'خشبي كلاسيكي',
    light: 'bg-[#EAD9BE]',
    dark: 'bg-[#8F6544]',
    coordLight: 'text-[#6B462B]/80',
    coordDark: 'text-[#F3E5CE]/80',
    frame: 'border-amber-200/20 bg-[#2C1D14]/90',
  },
  emerald: {
    label: 'بطولات زمردي',
    light: 'bg-[#EEEED2]',
    dark: 'bg-[#5B8351]',
    coordLight: 'text-[#3F5F37]/80',
    coordDark: 'text-[#EEEED2]/85',
    frame: 'border-emerald-200/20 bg-[#142218]/90',
  },
};

const DIFFICULTY_LABELS: Record<DifficultyLevel, string> = {
  easy: 'سهل',
  medium: 'متوسط',
  hard: 'صعب',
};

const PROMOTION_CHOICES: {type: PromotionType; label: string}[] = [
  {type: 'q', label: 'وزير'},
  {type: 'r', label: 'قلعة'},
  {type: 'b', label: 'فيل'},
  {type: 'n', label: 'حصان'},
];

const PIECE_ARABIC_NAMES: Record<PieceType, string> = {
  p: 'البيدق',
  n: 'الحصان',
  b: 'الفيل',
  r: 'القلعة',
  q: 'الوزير',
  k: 'الملك',
};

function formatSquareCoord(sq: Square): string {
  return `${'abcdefgh'[sq.c]}${8 - sq.r}`;
}

function loadSavedStats(): ChessStats {
  try {
    const raw = window.localStorage.getItem(STATS_STORAGE_KEY);
    if (!raw) return {wins: 0, draws: 0, losses: 0};
    const parsed = JSON.parse(raw) as Partial<ChessStats>;
    return {
      wins: typeof parsed.wins === 'number' ? parsed.wins : 0,
      draws: typeof parsed.draws === 'number' ? parsed.draws : 0,
      losses: typeof parsed.losses === 'number' ? parsed.losses : 0,
    };
  } catch {
    return {wins: 0, draws: 0, losses: 0};
  }
}

const INTRO_DURATION_MS = 5000;
const ENTERTAINMENT_AUDIO_TITLE = 'انت ثقتي';
const ENTERTAINMENT_AUDIO_PATH = '/assets/aistudio/anta-thiqati.mp3';

function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

interface EntertainmentPageProps {
  content: SiteContent;
}

export function EntertainmentPage({content}: EntertainmentPageProps) {
  const prefersReducedMotion = useReducedMotion();
  const [showIntro, setShowIntro] = useState(true);
  const [introSecondsLeft, setIntroSecondsLeft] = useState(5);
  const [gameState, setGameState] = useState<ChessState>(() =>
    createInitialChessState(),
  );
  const [playMode, setPlayMode] = useState<PlayMode>('bot');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('medium');
  const [humanColor, setHumanColor] = useState<PieceColor>('w');
  const [boardTheme, setBoardTheme] = useState<BoardThemeId>('glass');
  const [flipped, setFlipped] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: Square;
    to: Square;
    options: ChessMove[];
  } | null>(null);
  const [botThinking, setBotThinking] = useState(false);
  const [showEndModal, setShowEndModal] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [stats, setStats] = useState<ChessStats>(() => loadSavedStats());

  // Featured audio track ("انت ثقتي") player state
  const [trackPlaying, setTrackPlaying] = useState(false);
  const [trackCurrentTime, setTrackCurrentTime] = useState(0);
  const [trackDuration, setTrackDuration] = useState(0);
  const [trackLoop, setTrackLoop] = useState(false);
  const [trackMuted, setTrackMuted] = useState(false);
  const [trackVolume, setTrackVolume] = useState(0.85);

  const recordedEndRef = useRef(false);
  const moveListRef = useRef<HTMLDivElement | null>(null);
  const trackAudioRef = useRef<HTMLAudioElement | null>(null);
  const trackSrc = resolvePublicUrl(ENTERTAINMENT_AUDIO_PATH);

  useEffect(() => {
    const audio = trackAudioRef.current;
    if (audio) {
      audio.volume = trackVolume;
    }
  }, [trackVolume]);

  const handleToggleTrackPlay = () => {
    const audio = trackAudioRef.current;
    if (!audio) return;
    if (audio.paused) {
      void audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  };

  const handleToggleTrackMute = () => {
    const audio = trackAudioRef.current;
    if (!audio) return;
    const nextMuted = !trackMuted;
    audio.muted = nextMuted;
    setTrackMuted(nextMuted);
    if (!nextMuted && trackVolume === 0) {
      audio.volume = 0.5;
      setTrackVolume(0.5);
    }
  };

  const handleTrackVolumeChange = (nextVolume: number) => {
    const clamped = Math.max(0, Math.min(1, nextVolume));
    setTrackVolume(clamped);
    const audio = trackAudioRef.current;
    if (audio) {
      audio.volume = clamped;
      if (clamped > 0 && audio.muted) {
        audio.muted = false;
      }
    }
    setTrackMuted(clamped === 0);
  };

  const handleSeekTrack = (nextTime: number) => {
    const audio = trackAudioRef.current;
    if (!audio || !Number.isFinite(nextTime)) return;
    audio.currentTime = nextTime;
    setTrackCurrentTime(nextTime);
  };

  // Show programmer portrait for 5 seconds on entry before revealing the chessboard
  useEffect(() => {
    if (!showIntro) return;

    const startedAt = Date.now();
    const tickInterval = window.setInterval(() => {
      const elapsed = Date.now() - startedAt;
      const remaining = Math.max(1, Math.ceil((INTRO_DURATION_MS - elapsed) / 1000));
      setIntroSecondsLeft(remaining);
      if (elapsed >= INTRO_DURATION_MS) {
        window.clearInterval(tickInterval);
        setShowIntro(false);
      }
    }, 100);

    const finishTimer = window.setTimeout(() => {
      setShowIntro(false);
    }, INTRO_DURATION_MS);

    return () => {
      window.clearInterval(tickInterval);
      window.clearTimeout(finishTimer);
    };
  }, [showIntro]);

  const isGameOver =
    gameState.status === 'checkmate' ||
    gameState.status === 'stalemate' ||
    gameState.status === 'draw_insufficient' ||
    gameState.status === 'draw_fifty' ||
    gameState.status === 'draw_repetition';

  const botColor: PieceColor = oppositeColor(humanColor);
  const isBotTurn = playMode === 'bot' && gameState.turn === botColor && !isGameOver;

  const legalMoves = useMemo(() => getLegalMoves(gameState), [gameState]);

  const legalTargetsForSelected = useMemo(() => {
    if (!selectedSquare) return [];
    return legalMoves.filter(
      (mv) => mv.from.r === selectedSquare.r && mv.from.c === selectedSquare.c,
    );
  }, [legalMoves, selectedSquare]);

  const checkedKingSquare = useMemo(() => {
    if (gameState.status !== 'check' && gameState.status !== 'checkmate') {
      return null;
    }
    return findKing(gameState.board, gameState.turn);
  }, [gameState.board, gameState.status, gameState.turn]);

  const checkingAttackers = useMemo(() => {
    if (gameState.status !== 'check' && gameState.status !== 'checkmate') {
      return [];
    }
    return findCheckingSquares(gameState.board, gameState.turn);
  }, [gameState.board, gameState.status, gameState.turn]);

  const lastMove =
    gameState.history.length > 0
      ? gameState.history[gameState.history.length - 1].move
      : null;

  const material = useMemo(
    () => getMaterialSummary(gameState.board, gameState.history),
    [gameState.board, gameState.history],
  );

  // Auto-scroll move list to newest move
  useEffect(() => {
    if (moveListRef.current) {
      moveListRef.current.scrollTop = moveListRef.current.scrollHeight;
    }
  }, [gameState.history.length]);

  // Persist local Bot stats once per completed match
  useEffect(() => {
    if (!isGameOver) {
      recordedEndRef.current = false;
      return;
    }
    if (recordedEndRef.current || playMode !== 'bot') return;
    recordedEndRef.current = true;

    setStats((prev) => {
      const next: ChessStats = {
        wins: prev.wins + (gameState.winner === humanColor ? 1 : 0),
        losses: prev.losses + (gameState.winner === botColor ? 1 : 0),
        draws: prev.draws + (gameState.winner === null ? 1 : 0),
      };
      try {
        window.localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors in private mode
      }
      return next;
    });
  }, [botColor, gameState.winner, humanColor, isGameOver, playMode]);

  const triggerMoveSound = (move: ChessMove, nextState: ChessState) => {
    const nextOver =
      nextState.status === 'checkmate' ||
      nextState.status === 'stalemate' ||
      nextState.status === 'draw_insufficient' ||
      nextState.status === 'draw_fifty' ||
      nextState.status === 'draw_repetition';

    if (nextOver) {
      playChessSound('end', soundEnabled);
    } else if (nextState.status === 'check') {
      playChessSound('check', soundEnabled);
    } else if (move.isCastling) {
      playChessSound('castle', soundEnabled);
    } else if (move.captured) {
      playChessSound('capture', soundEnabled);
    } else {
      playChessSound('move', soundEnabled);
    }
  };

  // Bot turn execution with smooth natural thinking delay
  useEffect(() => {
    if (!isBotTurn) {
      setBotThinking(false);
      return;
    }

    setBotThinking(true);
    const delayMs = difficulty === 'hard' ? 460 : difficulty === 'medium' ? 380 : 320;
    const timer = window.setTimeout(() => {
      const chosen = chooseBotMove(gameState, difficulty);
      if (chosen) {
        const nextState = applyChessMove(gameState, chosen);
        setGameState(nextState);
        setSelectedSquare(null);
        setPendingPromotion(null);
        setShowEndModal(true);
        triggerMoveSound(chosen, nextState);
      }
      setBotThinking(false);
    }, delayMs);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isBotTurn, gameState, difficulty]);

  const handleStartNewGame = (
    nextMode: PlayMode = playMode,
    nextHumanColor: PieceColor = humanColor,
  ) => {
    setGameState(createInitialChessState());
    setSelectedSquare(null);
    setPendingPromotion(null);
    setBotThinking(false);
    setShowEndModal(true);
    setFlipped(nextMode === 'bot' && nextHumanColor === 'b');
    recordedEndRef.current = false;
  };

  const handleModeChange = (mode: PlayMode) => {
    if (mode === playMode) return;
    setPlayMode(mode);
    handleStartNewGame(mode, humanColor);
  };

  const handleColorChange = (color: PieceColor) => {
    if (color === humanColor) return;
    setHumanColor(color);
    handleStartNewGame('bot', color);
  };

  const executeMove = (move: ChessMove) => {
    const nextState = applyChessMove(gameState, move);
    setGameState(nextState);
    setSelectedSquare(null);
    setPendingPromotion(null);
    setShowEndModal(true);
    triggerMoveSound(move, nextState);
  };

  const handleSquareClick = (r: number, c: number) => {
    if (isGameOver || isBotTurn || botThinking || pendingPromotion) return;

    const clickedPiece = gameState.board[r][c];

    if (selectedSquare) {
      if (selectedSquare.r === r && selectedSquare.c === c) {
        setSelectedSquare(null);
        return;
      }

      const matchingMoves = legalTargetsForSelected.filter(
        (mv) => mv.to.r === r && mv.to.c === c,
      );

      if (matchingMoves.length > 0) {
        if (matchingMoves.some((mv) => mv.promotion)) {
          setPendingPromotion({
            from: selectedSquare,
            to: {r, c},
            options: matchingMoves,
          });
        } else {
          executeMove(matchingMoves[0]);
        }
        return;
      }

      if (clickedPiece && clickedPiece.color === gameState.turn) {
        setSelectedSquare({r, c});
        return;
      }

      setSelectedSquare(null);
      return;
    }

    if (clickedPiece && clickedPiece.color === gameState.turn) {
      setSelectedSquare({r, c});
    }
  };

  // Sync fullscreen overlay with Escape key, native browser Fullscreen API, and body scroll lock
  useEffect(() => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      mozFullScreenElement?: Element | null;
      msFullscreenElement?: Element | null;
    };

    const handleNativeFullscreenChange = () => {
      const nativeActive = Boolean(
        doc.fullscreenElement ||
          doc.webkitFullscreenElement ||
          doc.mozFullScreenElement ||
          doc.msFullscreenElement,
      );
      if (!nativeActive) {
        setIsFullscreen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
      }
    };

    document.addEventListener('fullscreenchange', handleNativeFullscreenChange);
    document.addEventListener(
      'webkitfullscreenchange',
      handleNativeFullscreenChange,
    );
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener(
        'fullscreenchange',
        handleNativeFullscreenChange,
      );
      document.removeEventListener(
        'webkitfullscreenchange',
        handleNativeFullscreenChange,
      );
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFullscreen]);

  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isFullscreen]);

  const handleToggleFullscreen = () => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
      mozCancelFullScreen?: () => Promise<void> | void;
      msExitFullscreen?: () => Promise<void> | void;
    };

    if (!isFullscreen) {
      setIsFullscreen(true);
      const target = document.documentElement as HTMLElement & {
        webkitRequestFullscreen?: () => Promise<void> | void;
        mozRequestFullScreen?: () => Promise<void> | void;
        msRequestFullscreen?: () => Promise<void> | void;
      };

      try {
        if (target?.requestFullscreen) {
          void Promise.resolve(target.requestFullscreen()).catch(() => {});
        } else if (target?.webkitRequestFullscreen) {
          target.webkitRequestFullscreen();
        } else if (target?.mozRequestFullScreen) {
          target.mozRequestFullScreen();
        } else if (target?.msRequestFullscreen) {
          target.msRequestFullscreen();
        }
      } catch {
        // Fallback fixed full-viewport overlay already covers 100% of browsers (iOS Safari, iframes, etc.)
      }
    } else {
      setIsFullscreen(false);
      try {
        if (doc.fullscreenElement && doc.exitFullscreen) {
          void Promise.resolve(doc.exitFullscreen()).catch(() => {});
        } else if (doc.webkitFullscreenElement && doc.webkitExitFullscreen) {
          doc.webkitExitFullscreen();
        } else if (doc.mozCancelFullScreen) {
          doc.mozCancelFullScreen();
        } else if (doc.msExitFullscreen) {
          doc.msExitFullscreen();
        }
      } catch {
        // Ignore exit errors
      }
    }
  };

  const canUndo =
    gameState.history.length > 0 &&
    !botThinking &&
    !pendingPromotion &&
    !(playMode === 'bot' && humanColor === 'b' && gameState.history.length <= 1);

  const handleUndo = () => {
    if (!canUndo) return;
    const steps =
      playMode === 'bot' && gameState.turn === humanColor && gameState.history.length >= 2
        ? 2
        : 1;
    const nextState = undoChessMove(gameState, steps);
    setGameState(nextState);
    setSelectedSquare(null);
    setShowEndModal(true);
  };

  const theme = BOARD_THEMES[boardTheme];
  const displayRows = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const displayCols = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

  const topColor: PieceColor = flipped ? 'w' : 'b';
  const bottomColor: PieceColor = flipped ? 'b' : 'w';

  const getPlayerLabel = (color: PieceColor) => {
    if (playMode === 'local') {
      return color === 'w' ? 'اللاعب الأبيض' : 'اللاعب الأسود';
    }
    return color === humanColor ? 'أنت' : `الكمبيوتر (${DIFFICULTY_LABELS[difficulty]})`;
  };

  const getCapturedFor = (color: PieceColor) =>
    color === 'w' ? material.capturedByWhite : material.capturedByBlack;

  const getAdvantageFor = (color: PieceColor) => {
    if (color === 'w' && material.whiteAdvantage > 0) {
      return `+${material.whiteAdvantage}`;
    }
    if (color === 'b' && material.whiteAdvantage < 0) {
      return `+${Math.abs(material.whiteAdvantage)}`;
    }
    return null;
  };

  // Pair move history into table rows: [turnNumber, whiteSan, blackSan]
  const movePairs = useMemo(() => {
    const pairs: {num: number; white?: string; black?: string}[] = [];
    for (let i = 0; i < gameState.history.length; i += 2) {
      pairs.push({
        num: Math.floor(i / 2) + 1,
        white: gameState.history[i]?.move.san,
        black: gameState.history[i + 1]?.move.san,
      });
    }
    return pairs;
  }, [gameState.history]);

  const statusHeadline = useMemo(() => {
    switch (gameState.status) {
      case 'checkmate':
        if (playMode === 'bot') {
          return gameState.winner === humanColor
            ? 'كش مات — فوز رائع!'
            : 'كش مات — فاز الكمبيوتر';
        }
        return gameState.winner === 'w'
          ? 'كش مات — فاز الأبيض'
          : 'كش مات — فاز الأسود';
      case 'stalemate':
        return 'تعادل — طريق مسدود';
      case 'draw_insufficient':
        return 'تعادل — قطع غير كافية للمات';
      case 'draw_fifty':
        return 'تعادل — قاعدة الخمسين نقلة';
      case 'draw_repetition':
        return 'تعادل — تكرار الوضعية ثلاث مرات';
      case 'check':
        return gameState.turn === 'w'
          ? 'كش ملك! دور الأبيض'
          : 'كش ملك! دور الأسود';
      default:
        if (botThinking) return 'الكمبيوتر يفكر في النقلة...';
        return gameState.turn === 'w' ? 'دور الأبيض' : 'دور الأسود';
    }
  }, [botThinking, gameState.status, gameState.turn, gameState.winner, humanColor, playMode]);

  const gameOverReason = useMemo(() => {
    if (!isGameOver) return '';
    if (gameState.status === 'checkmate') {
      const attackerDesc = checkingAttackers
        .map(
          (a) =>
            `${PIECE_ARABIC_NAMES[a.piece.type]} في المربع ${formatSquareCoord(a.square)}`,
        )
        .join(' و');
      const kingCoord = checkedKingSquare
        ? formatSquareCoord(checkedKingSquare)
        : '';
      const moveNote = lastMove?.san ? `النقلة القاتلة (${lastMove.san})` : '';
      return `${moveNote ? `${moveNote} · ` : ''}تعرّض الملك${kingCoord ? ` (${kingCoord})` : ''} لهجوم مباشر من ${attackerDesc || 'الخصم'} دون وجود أي مربع آمن للهرب أو قطعة للتغطية.`;
    }
    if (gameState.status === 'stalemate') {
      return 'لا توجد أي نقلة قانونية متاحة والملك ليس في حالة كش، فتنتهي الجولة بالتعادل.';
    }
    if (gameState.status === 'draw_insufficient') {
      return 'القطع المتبقية على الرقعة غير كافية لتحقيق كش مات قانونياً.';
    }
    if (gameState.status === 'draw_fifty') {
      return 'تم لعب 50 نقلة متتالية دون أسر أي قطعة أو تحريك أي بيدق.';
    }
    return 'تكررت نفس وضعية الرقعة ثلاث مرات، فتنتهي الجولة بالتعادل.';
  }, [
    checkedKingSquare,
    checkingAttackers,
    gameState.status,
    isGameOver,
    lastMove?.san,
  ]);

  const arenaSection = (
      <section
        className={
          isFullscreen
            ? 'fixed inset-0 z-[120] flex h-screen supports-[height:100dvh]:h-[100dvh] w-screen flex-col overflow-y-auto overflow-x-hidden bg-[#060B16]/98 p-2.5 backdrop-blur-2xl sm:p-4'
            : 'grid items-start gap-5 lg:grid-cols-12'
        }
      >
        {/* Compact Fullscreen Top Bar */}
        {isFullscreen && (
          <div className="mx-auto mb-2 flex w-full max-w-[1280px] shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-white/15 bg-slate-950/75 px-3 py-2">
            <div className="flex items-center gap-3 min-w-0">
              <h2 className="truncate font-display text-sm font-bold text-white sm:text-base">
                {statusHeadline}
              </h2>
              <span className="font-mono text-xs text-slate-400 tabular-nums whitespace-nowrap">
                النقلة {gameState.fullmoveNumber}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <div className="flex items-center gap-1 rounded-lg border border-white/15 bg-white/8 p-0.5">
                <button
                  type="button"
                  onClick={handleToggleTrackPlay}
                  title={trackPlaying ? `إيقاف ${ENTERTAINMENT_AUDIO_TITLE}` : `تشغيل ${ENTERTAINMENT_AUDIO_TITLE}`}
                  className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    trackPlaying
                      ? 'bg-amber-400/20 text-amber-100 hover:bg-amber-400/30'
                      : 'text-slate-200 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {trackPlaying ? (
                    <Pause className="h-3.5 w-3.5" />
                  ) : (
                    <Play className="h-3.5 w-3.5" />
                  )}
                  <span className="hidden sm:inline">{ENTERTAINMENT_AUDIO_TITLE}</span>
                </button>
                <div className="hidden sm:flex items-center gap-1.5 px-1.5">
                  <button
                    type="button"
                    onClick={handleToggleTrackMute}
                    aria-label={trackMuted ? 'إلغاء كتم الصوت' : 'كتم الصوت'}
                    className="text-slate-300 hover:text-white cursor-pointer"
                  >
                    {trackMuted || trackVolume === 0 ? (
                      <VolumeX className="h-3.5 w-3.5 text-slate-400" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5 text-sky-300" />
                    )}
                  </button>
                  <input
                    type="range"
                    dir="ltr"
                    min={0}
                    max={1}
                    step={0.01}
                    value={trackMuted ? 0 : trackVolume}
                    onChange={(e) => handleTrackVolumeChange(Number(e.target.value))}
                    aria-label={`مستوى صوت ${ENTERTAINMENT_AUDIO_TITLE}`}
                    className="h-1 w-14 cursor-pointer accent-amber-300"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={handleUndo}
                disabled={!canUndo}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-white/15 bg-white/8 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/15 disabled:opacity-40 whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">تراجع</span>
              </button>

              <button
                type="button"
                onClick={() => setFlipped((prev) => !prev)}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-white/15 bg-white/8 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/15 hover:text-white whitespace-nowrap cursor-pointer"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">قلب</span>
              </button>

              <button
                type="button"
                onClick={() => setSoundEnabled((prev) => !prev)}
                aria-label={soundEnabled ? 'كتم الصوت' : 'تفعيل الصوت'}
                className="inline-flex min-h-[36px] items-center justify-center rounded-lg border border-white/15 bg-white/8 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-white/15 hover:text-white cursor-pointer"
              >
                {soundEnabled ? (
                  <Volume2 className="h-3.5 w-3.5 text-sky-300" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5 text-slate-400" />
                )}
              </button>

              <button
                type="button"
                onClick={() => handleStartNewGame()}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>جولة جديدة</span>
              </button>

              <button
                type="button"
                onClick={handleToggleFullscreen}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-amber-300/35 bg-amber-400/15 px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-amber-400/25 whitespace-nowrap cursor-pointer"
              >
                <Minimize2 className="h-3.5 w-3.5" />
                <span>تصغير</span>
              </button>
            </div>
          </div>
        )}

        <div
          className={
            isFullscreen
              ? 'mx-auto flex min-h-0 w-full max-w-[1280px] flex-1 flex-col items-center justify-center gap-4 lg:grid lg:grid-cols-12 lg:items-center'
              : 'contents'
          }
        >
          {/* Chessboard Stage */}
          <div
            className={
              isFullscreen
                ? 'flex min-h-0 w-full flex-col items-center justify-center lg:col-span-8'
                : 'glass-surface rounded-2xl p-3.5 sm:p-5 lg:col-span-7'
            }
          >
            <div className="mx-auto flex w-fit max-w-full flex-col items-center">
              {/* Top Player Strip + Quick Fullscreen Trigger */}
              <div className="mb-2.5 flex w-full items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-950/55 px-3 py-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="h-6 w-6 shrink-0 sm:h-7 sm:w-7">
                    <ChessPieceSvg type="k" color={topColor} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-white">
                      {getPlayerLabel(topColor)}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-0.5 min-h-[16px]">
                      {getCapturedFor(topColor).map((pt, idx) => (
                        <span key={idx} className="inline-block h-4 w-4">
                          <ChessPieceSvg type={pt} color={oppositeColor(topColor)} />
                        </span>
                      ))}
                      {getAdvantageFor(topColor) && (
                        <span className="mr-1 font-mono text-[11px] font-semibold text-amber-200 tabular-nums">
                          {getAdvantageFor(topColor)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`text-xs font-medium whitespace-nowrap ${
                      !isGameOver && gameState.turn === topColor
                        ? 'text-blue-300'
                        : 'text-slate-400'
                    }`}
                  >
                    {!isGameOver && gameState.turn === topColor
                      ? botThinking
                        ? 'يفكر...'
                        : 'الدور الحالي'
                      : 'في الانتظار'}
                  </span>
                  {!isFullscreen && (
                    <button
                      type="button"
                      onClick={handleToggleFullscreen}
                      aria-label="ملء الشاشة"
                      title="عرض الرقعة على كامل الشاشة"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/8 text-slate-200 transition-colors hover:bg-white/20 hover:text-white cursor-pointer"
                    >
                      <Maximize2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* 8x8 Interactive Board (viewport-safe square across Chrome/Edge/Opera/Firefox/Safari) */}
              <div
                className={`relative aspect-square overflow-hidden rounded-xl border p-1.5 shadow-[0_24px_60px_-20px_rgba(2,6,23,0.9)] ${theme.frame} ${
                  isFullscreen
                    ? 'w-[min(calc(100vw-24px),calc(100vh-195px),760px)] supports-[height:100dvh]:w-[min(calc(100vw-24px),calc(100dvh-195px),760px)] lg:w-[min(calc(100vw-400px),calc(100vh-195px),760px)] lg:supports-[height:100dvh]:w-[min(calc(100vw-400px),calc(100dvh-195px),760px)]'
                    : 'w-[min(100%,520px,calc(100vh-190px))] supports-[height:100dvh]:w-[min(100%,520px,calc(100dvh-190px))]'
                }`}
              >
                <div
                  dir="ltr"
                  role="grid"
                  aria-label="رقعة الشطرنج"
                  className="grid h-full w-full grid-cols-8 grid-rows-8 overflow-hidden rounded-lg"
                >
              {displayRows.map((r, visualRowIdx) =>
                displayCols.map((c, visualColIdx) => {
                  const isDarkSquare = (r + c) % 2 === 1;
                  const piece = gameState.board[r][c];
                  const isSelected =
                    selectedSquare?.r === r && selectedSquare?.c === c;
                  const targetMove = legalTargetsForSelected.find(
                    (mv) => mv.to.r === r && mv.to.c === c,
                  );
                  const isLastFrom =
                    lastMove?.from.r === r && lastMove?.from.c === c;
                  const isLastTo = lastMove?.to.r === r && lastMove?.to.c === c;
                  const isCheckedKing =
                    checkedKingSquare?.r === r && checkedKingSquare?.c === c;
                  const isCheckmateAttacker =
                    gameState.status === 'checkmate' &&
                    checkingAttackers.some(
                      (a) => a.square.r === r && a.square.c === c,
                    );

                  const rankLabel = visualColIdx === 0 ? String(8 - r) : null;
                  const fileLabel =
                    visualRowIdx === 7 ? 'abcdefgh'[c] : null;

                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      onClick={() => handleSquareClick(r, c)}
                      aria-label={`مربع ${'abcdefgh'[c]}${8 - r}`}
                      className={`relative flex min-h-0 min-w-0 items-center justify-center overflow-hidden select-none transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-400 ${
                        isDarkSquare ? theme.dark : theme.light
                      } ${
                        piece?.color === gameState.turn && !isBotTurn && !isGameOver
                          ? 'cursor-pointer'
                          : targetMove
                            ? 'cursor-pointer'
                            : 'cursor-default'
                      }`}
                    >
                      {/* Last Move Highlight */}
                      {(isLastFrom || isLastTo) && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 bg-amber-300/28"
                        />
                      )}

                      {/* Selected Square Highlight */}
                      {isSelected && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 bg-sky-400/35 ring-2 ring-inset ring-sky-300"
                        />
                      )}

                      {/* King in Check / Checkmate Glow */}
                      {isCheckedKing && (
                        <span
                          aria-hidden="true"
                          className={`pointer-events-none absolute inset-0 ${
                            gameState.status === 'checkmate'
                              ? 'bg-rose-500/45 ring-2 ring-inset ring-rose-300'
                              : 'bg-radial from-rose-500/80 via-rose-600/45 to-transparent'
                          }`}
                        />
                      )}

                      {/* Mating Piece Highlight on Checkmate */}
                      {isCheckmateAttacker && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 bg-amber-500/30 ring-2 ring-inset ring-amber-300"
                        />
                      )}

                      {/* Coordinate labels */}
                      {rankLabel && (
                        <span
                          aria-hidden="true"
                          className={`pointer-events-none absolute left-1 top-0.5 font-mono text-[10px] font-semibold leading-none tabular-nums ${
                            isDarkSquare ? theme.coordDark : theme.coordLight
                          }`}
                        >
                          {rankLabel}
                        </span>
                      )}
                      {fileLabel && (
                        <span
                          aria-hidden="true"
                          className={`pointer-events-none absolute bottom-0.5 right-1 font-mono text-[10px] font-semibold leading-none ${
                            isDarkSquare ? theme.coordDark : theme.coordLight
                          }`}
                        >
                          {fileLabel}
                        </span>
                      )}

                      {/* Legal Quiet Move Marker */}
                      {targetMove && !piece && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none z-10 h-3 w-3 rounded-full bg-slate-900/35 ring-2 ring-white/40 sm:h-3.5 sm:w-3.5"
                        />
                      )}

                      {/* Legal Capture Marker */}
                      {targetMove && piece && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-1 z-10 rounded-full border-[3px] border-sky-400/85"
                        />
                      )}

                      {/* Piece SVG */}
                      {piece && (
                        <span
                          className={`relative z-20 h-[82%] w-[82%] transition-transform duration-150 ${
                            isSelected ? 'scale-110 -translate-y-0.5' : ''
                          }`}
                        >
                          <ChessPieceSvg type={piece.type} color={piece.color} />
                        </span>
                      )}
                    </button>
                  );
                }),
              )}
            </div>

            {/* Checkmate Attack Trajectory Overlay (non-blocking SVG arrows showing how King was mated) */}
            {gameState.status === 'checkmate' &&
              checkedKingSquare &&
              checkingAttackers.length > 0 && (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 800 800"
                  className="pointer-events-none absolute inset-1.5 z-25 h-[calc(100%-0.75rem)] w-[calc(100%-0.75rem)]"
                >
                  <defs>
                    <marker
                      id="mate-arrowhead"
                      markerWidth="6"
                      markerHeight="6"
                      refX="4.5"
                      refY="3"
                      orient="auto"
                    >
                      <polygon
                        points="0 0.5, 5.5 3, 0 5.5"
                        fill="rgba(251, 113, 133, 0.92)"
                      />
                    </marker>
                  </defs>
                  {checkingAttackers.map((attacker, idx) => {
                    const x1 = (flipped ? 7 - attacker.square.c : attacker.square.c) * 100 + 50;
                    const y1 = (flipped ? 7 - attacker.square.r : attacker.square.r) * 100 + 50;
                    const x2 = (flipped ? 7 - checkedKingSquare.c : checkedKingSquare.c) * 100 + 50;
                    const y2 = (flipped ? 7 - checkedKingSquare.r : checkedKingSquare.r) * 100 + 50;
                    const dx = x2 - x1;
                    const dy = y2 - y1;
                    const dist = Math.hypot(dx, dy) || 1;
                    const startX = x1 + (dx / dist) * 20;
                    const startY = y1 + (dy / dist) * 20;
                    const endX = x2 - (dx / dist) * 24;
                    const endY = y2 - (dy / dist) * 24;
                    return (
                      <line
                        key={`${attacker.square.r}-${attacker.square.c}-${idx}`}
                        x1={startX}
                        y1={startY}
                        x2={endX}
                        y2={endY}
                        stroke="rgba(251, 113, 133, 0.85)"
                        strokeWidth="8"
                        strokeLinecap="round"
                        strokeDasharray="12 10"
                        markerEnd="url(#mate-arrowhead)"
                      />
                    );
                  })}
                </svg>
              )}

            {/* Pawn Promotion Modal (FIDE Rules allow promoting any pawn to any piece regardless of what is on the board) */}
            {pendingPromotion && (
              <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md">
                <div className="w-full max-w-xs rounded-2xl border border-white/20 bg-slate-900/95 p-4 text-center shadow-2xl">
                  <h2 className="font-display text-sm font-bold text-white">
                    اختر قطعة الترقية
                  </h2>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                    حسب قوانين الشطرنج الدولية (FIDE)، يحق ترقية كل بيدق لأي قطعة
                    حتى مع وجود مثيلتها على الرقعة.
                  </p>
                  <div className="mt-3 grid grid-cols-4 gap-2">
                    {PROMOTION_CHOICES.map((choice) => {
                      const moveOption = pendingPromotion.options.find(
                        (opt) => opt.promotion === choice.type,
                      );
                      if (!moveOption) return null;
                      return (
                        <button
                          key={choice.type}
                          type="button"
                          onClick={() => executeMove(moveOption)}
                          className="flex flex-col items-center gap-1 rounded-xl border border-white/15 bg-white/5 p-2.5 text-xs text-slate-200 transition-colors hover:border-blue-400 hover:bg-blue-600/25 cursor-pointer"
                        >
                          <span className="h-9 w-9">
                            <ChessPieceSvg
                              type={choice.type}
                              color={gameState.turn}
                            />
                          </span>
                          <span>{choice.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingPromotion(null)}
                    className="mt-3 inline-flex min-h-[34px] items-center justify-center rounded-lg border border-white/15 bg-white/5 px-4 py-1 text-xs text-slate-300 transition-colors hover:bg-white/15 hover:text-white cursor-pointer"
                  >
                    إلغاء الاختيار
                  </button>
                </div>
              </div>
            )}
          </div>

              {/* Bottom Player Strip */}
              <div className="mt-2.5 flex w-full items-center justify-between gap-3 rounded-xl border border-white/10 bg-slate-950/55 px-3 py-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="h-6 w-6 shrink-0 sm:h-7 sm:w-7">
                    <ChessPieceSvg type="k" color={bottomColor} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-white">
                      {getPlayerLabel(bottomColor)}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-0.5 min-h-[16px]">
                      {getCapturedFor(bottomColor).map((pt, idx) => (
                        <span key={idx} className="inline-block h-4 w-4">
                          <ChessPieceSvg type={pt} color={oppositeColor(bottomColor)} />
                        </span>
                      ))}
                      {getAdvantageFor(bottomColor) && (
                        <span className="mr-1 font-mono text-[11px] font-semibold text-amber-200 tabular-nums">
                          {getAdvantageFor(bottomColor)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <span
                  className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                    !isGameOver && gameState.turn === bottomColor
                      ? 'text-emerald-300'
                      : 'text-slate-400'
                  }`}
                >
                  {!isGameOver && gameState.turn === bottomColor
                    ? 'دورك الآن'
                    : 'في الانتظار'}
                </span>
              </div>

              {/* Non-blocking Game Over & Checkmate Cause Banner (keeps all 64 squares open and inspectable) */}
              {isGameOver && showEndModal && (
                <div className="mt-3 w-full max-w-[520px] rounded-2xl border border-amber-300/35 bg-slate-950/88 p-3.5 shadow-xl backdrop-blur-md">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-300/30 bg-amber-400/15 text-amber-200">
                        <Crown className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="font-display text-sm font-bold text-white">
                          {statusHeadline}
                        </h3>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-slate-300">
                          {gameOverReason}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {canUndo && (
                        <button
                          type="button"
                          onClick={handleUndo}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-white/15 bg-white/8 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/15 hover:text-white whitespace-nowrap cursor-pointer"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>تراجع</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleStartNewGame()}
                        className="btn-glass-primary inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-blue-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-blue-500 whitespace-nowrap cursor-pointer"
                      >
                        <Sparkles className="h-3 w-3" />
                        <span>جولة جديدة</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowEndModal(false)}
                        className="min-h-[34px] rounded-lg border border-white/15 bg-white/8 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-white/15 hover:text-white whitespace-nowrap cursor-pointer"
                      >
                        إخفاء
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right/Left Telemetry, Actions & Move Log Column */}
          <aside
            className={
              isFullscreen
                ? 'hidden lg:flex lg:col-span-4 lg:max-h-[calc(100dvh-100px)] lg:flex-col lg:gap-3 lg:overflow-y-auto'
                : 'flex flex-col gap-4 lg:col-span-5'
            }
          >
          {/* Status & Action Buttons Card */}
          <div className="glass-card rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <p className="text-[11px] text-slate-400">حالة الجولة</p>
                <h2
                  className={`mt-0.5 font-display text-base font-bold ${
                    gameState.status === 'check' || gameState.status === 'checkmate'
                      ? 'text-amber-200'
                      : 'text-white'
                  }`}
                >
                  {statusHeadline}
                </h2>
              </div>
              <span className="font-mono text-xs text-slate-300 tabular-nums">
                النقلة {gameState.fullmoveNumber}
              </span>
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleUndo}
                disabled={!canUndo}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-white/15 disabled:opacity-40 whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>تراجع عن نقلة</span>
              </button>

              <button
                type="button"
                onClick={() => handleStartNewGame()}
                className="btn-glass-primary inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-500 whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>جولة جديدة</span>
              </button>

              <button
                type="button"
                onClick={() => setFlipped((prev) => !prev)}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/15 hover:text-white whitespace-nowrap cursor-pointer"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                <span>قلب الرقعة</span>
              </button>

              <button
                type="button"
                onClick={() => setSoundEnabled((prev) => !prev)}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/15 hover:text-white whitespace-nowrap cursor-pointer"
              >
                {soundEnabled ? (
                  <>
                    <Volume2 className="h-3.5 w-3.5 text-sky-300" />
                    <span>الصوت مفعل</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="h-3.5 w-3.5 text-slate-400" />
                    <span>الصوت مكتوم</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleToggleFullscreen}
                className="col-span-2 inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-sky-400/30 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-100 transition-colors hover:bg-sky-500/25 hover:text-white whitespace-nowrap cursor-pointer"
              >
                {isFullscreen ? (
                  <>
                    <Minimize2 className="h-3.5 w-3.5" />
                    <span>تصغير العرض</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span>عرض الرقعة على كامل الشاشة</span>
                  </>
                )}
              </button>
            </div>

            {/* Board Appearance Selector */}
            <div className="space-y-2 border-t border-white/10 pt-3">
              <p className="text-[11px] font-medium text-slate-400">
                مظهر الرقعة
              </p>
              <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-white/10 bg-slate-950/60 p-1">
                {(Object.keys(BOARD_THEMES) as BoardThemeId[]).map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setBoardTheme(id)}
                    className={`min-h-[34px] rounded-lg px-2 py-1 text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      boardTheme === id
                        ? 'bg-white/18 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {BOARD_THEMES[id].label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Algebraic Move History Log */}
          <div className="glass-card rounded-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <h3 className="font-display text-sm font-bold text-white">
                سجل النقلات
              </h3>
              <span className="text-[11px] text-slate-400 tabular-nums">
                {gameState.history.length} حركة
              </span>
            </div>

            <div
              ref={moveListRef}
              dir="ltr"
              className="mt-3 h-48 overflow-y-auto pr-1 font-mono text-xs tabular-nums"
            >
              {movePairs.length === 0 ? (
                <p
                  dir="rtl"
                  className="py-14 text-center font-sans text-xs text-slate-400"
                >
                  اضغط على أي قطعة بيضاء لبدء الجولة
                </p>
              ) : (
                <div className="space-y-1">
                  {movePairs.map((pair) => (
                    <div
                      key={pair.num}
                      className="grid grid-cols-[2.2rem_1fr_1fr] items-center rounded-lg px-2 py-1 odd:bg-white/[0.03]"
                    >
                      <span className="text-slate-500">{pair.num}.</span>
                      <span className="font-medium text-slate-100">
                        {pair.white || ''}
                      </span>
                      <span className="font-medium text-slate-300">
                        {pair.black || ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Local Bot Record (quiet unboxed stats) */}
          <div className="glass-card rounded-2xl px-5 py-4">
            <div className="flex items-center justify-between gap-4 text-xs">
              <span className="text-slate-400">سجلك ضد الكمبيوتر</span>
              <div className="flex items-center gap-3 font-mono tabular-nums text-slate-200">
                <span>فوز {stats.wins}</span>
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
                <span>تعادل {stats.draws}</span>
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
                <span>خسارة {stats.losses}</span>
              </div>
            </div>
          </div>
          </aside>
        </div>
      </section>
  );

  return (
    <>
      <audio
        ref={trackAudioRef}
        src={trackSrc}
        preload="metadata"
        loop={trackLoop}
        muted={trackMuted}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration)) {
            setTrackDuration(e.currentTarget.duration);
          }
        }}
        onTimeUpdate={(e) => setTrackCurrentTime(e.currentTarget.currentTime)}
        onPlay={() => setTrackPlaying(true)}
        onPause={() => setTrackPlaying(false)}
        onEnded={() => setTrackPlaying(false)}
      />
      <AnimatePresence mode="wait">
      {showIntro ? (
        <motion.section
          key="chess-programmer-intro"
          initial={prefersReducedMotion ? {opacity: 0} : {opacity: 0, scale: 0.98, y: 12}}
          animate={prefersReducedMotion ? {opacity: 1} : {opacity: 1, scale: 1, y: 0}}
          exit={prefersReducedMotion ? {opacity: 0} : {opacity: 0, scale: 0.985, y: -10}}
          transition={{duration: 0.45, ease: [0.16, 1, 0.3, 1]}}
          className="glass-surface mx-auto flex min-h-[460px] max-w-2xl flex-col items-center justify-center rounded-2xl p-6 text-center sm:p-10"
        >
          <p className="text-xs font-medium text-amber-200/90">
            ركن الترفيه · {content.brandName}
          </p>
          <h1 className="type-page-title mt-2 font-display font-bold text-white [text-wrap:balance]">
            تحدّي الشطرنج برؤية المبرمج
          </h1>

          {/* Programmer Portrait Spotlight with Flashy Studio Effect */}
          <div className="relative mt-6 h-[270px] w-full max-w-[270px] sm:h-[310px] sm:max-w-[300px]">
            {!prefersReducedMotion && (
              <>
                {/* Ambient luminous halo */}
                <motion.div
                  aria-hidden="true"
                  initial={{opacity: 0.35, scale: 0.92}}
                  animate={{
                    opacity: [0.4, 0.85, 0.5, 0.9, 0.45],
                    scale: [0.96, 1.06, 0.99, 1.05, 0.98],
                  }}
                  transition={{
                    duration: 4.6,
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }}
                  className="pointer-events-none absolute -inset-4 rounded-3xl bg-gradient-to-tr from-blue-500/30 via-sky-300/20 to-amber-300/30 blur-2xl"
                />

                {/* Expanding outer flash shockwave ring */}
                <motion.div
                  aria-hidden="true"
                  initial={{opacity: 0.95, scale: 0.86}}
                  animate={{opacity: [0.95, 0, 0.7, 0], scale: [0.86, 1.16, 0.94, 1.15]}}
                  transition={{
                    duration: 3.2,
                    times: [0, 0.32, 0.68, 1],
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="pointer-events-none absolute -inset-2 rounded-3xl border border-amber-200/75 shadow-[0_0_32px_rgba(147,197,253,0.65)]"
                />
              </>
            )}

            <motion.div
              initial={
                prefersReducedMotion
                  ? {opacity: 0}
                  : {opacity: 0, scale: 0.9, filter: 'brightness(1.65)'}
              }
              animate={
                prefersReducedMotion
                  ? {opacity: 1}
                  : {
                      opacity: 1,
                      scale: [0.9, 1.03, 1],
                      filter: ['brightness(1.65)', 'brightness(1.15)', 'brightness(1)'],
                    }
              }
              transition={{duration: 0.85, ease: [0.16, 1, 0.3, 1]}}
              className="relative h-full w-full overflow-hidden rounded-2xl shadow-[0_0_40px_-8px_rgba(96,165,250,0.45)]"
            >
              <PortraitFrame
                variant="hero"
                portraitImage={content.portraitImage}
                brandName={content.brandName}
                roleLabel={content.about.role}
              />

              {!prefersReducedMotion && (
                <>
                  {/* Instant camera strobe flash inside the frame */}
                  <motion.div
                    aria-hidden="true"
                    initial={{opacity: 0.85}}
                    animate={{opacity: [0.85, 0, 0, 0.45, 0]}}
                    transition={{
                      duration: 3.6,
                      times: [0, 0.18, 0.62, 0.7, 1],
                      ease: 'easeOut',
                    }}
                    className="pointer-events-none absolute inset-0 rounded-2xl bg-radial from-white/90 via-sky-200/45 to-transparent"
                  />

                  {/* Diagonal glossy flash light sweep */}
                  <motion.div
                    aria-hidden="true"
                    initial={{x: '140%'}}
                    animate={{x: ['140%', '-150%']}}
                    transition={{
                      duration: 1.35,
                      delay: 0.25,
                      repeat: 1,
                      repeatDelay: 1.5,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="pointer-events-none absolute inset-y-0 -inset-x-1/2 skew-x-[-22deg] bg-gradient-to-r from-transparent via-white/45 to-transparent"
                  />
                </>
              )}
            </motion.div>
          </div>

          {/* 5-second countdown & smooth GPU progress bar */}
          <div className="mt-6 w-full max-w-xs space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>تظهر رقعة الشطرنج خلال</span>
              <span className="font-mono font-semibold text-amber-200 tabular-nums">
                {introSecondsLeft} {introSecondsLeft === 1 ? 'ثانية' : 'ثوانٍ'}
              </span>
            </div>

            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <motion.div
                initial={{scaleX: 1}}
                animate={{scaleX: 0}}
                transition={{
                  duration: INTRO_DURATION_MS / 1000,
                  ease: 'linear',
                }}
                style={{originX: 1}}
                className="h-full w-full rounded-full bg-gradient-to-r from-blue-400 via-sky-300 to-amber-200"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowIntro(false)}
              className="btn-glass-secondary mt-2 inline-flex min-h-[40px] items-center justify-center rounded-xl border border-white/15 bg-white/10 px-5 py-2 text-xs font-medium text-slate-200 hover:bg-white/20 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              دخول مباشر إلى الرقعة
            </button>
          </div>
        </motion.section>
      ) : (
        <motion.div
          key="chess-arena-main"
          initial={prefersReducedMotion ? {opacity: 0} : {opacity: 0, y: 12}}
          animate={prefersReducedMotion ? {opacity: 1} : {opacity: 1, y: 0}}
          transition={{duration: 0.4, ease: [0.16, 1, 0.3, 1]}}
          className="space-y-5"
        >
          {/* Compact Header & Setup Toolbar */}
          <section className="glass-surface rounded-2xl p-4 sm:p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-1">
                <p className="text-[11px] font-medium text-amber-200/90">
                  استراحة تفاعلية · شطرنج كلاسيكي كامل القوانين
                </p>
                <h1 className="type-page-title font-display font-bold text-white [text-wrap:balance]">
                  ترفيه — تحدّي الشطرنج
                </h1>
              </div>

              {/* Mode, Difficulty & Side Controls */}
              <div className="flex flex-wrap items-center gap-2.5">
                {/* Play Mode Switch */}
                <div className="inline-flex items-center rounded-xl border border-white/15 bg-slate-950/60 p-1">
                  <button
                    type="button"
                    onClick={() => handleModeChange('bot')}
                    className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      playMode === 'bot'
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Bot className="h-3.5 w-3.5" />
                    <span>ضد الكمبيوتر</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleModeChange('local')}
                    className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      playMode === 'local'
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Users className="h-3.5 w-3.5" />
                    <span>لاعبان</span>
                  </button>
                </div>

                {/* Difficulty selector when playing vs Bot */}
                {playMode === 'bot' && (
                  <div className="inline-flex items-center rounded-xl border border-white/15 bg-slate-950/60 p-1">
                    {(['easy', 'medium', 'hard'] as DifficultyLevel[]).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setDifficulty(lvl)}
                        className={`min-h-[36px] rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          difficulty === lvl
                            ? 'bg-white/18 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {DIFFICULTY_LABELS[lvl]}
                      </button>
                    ))}
                  </div>
                )}

                {/* Player Color selector when playing vs Bot */}
                {playMode === 'bot' && (
                  <div className="inline-flex items-center rounded-xl border border-white/15 bg-slate-950/60 p-1">
                    <button
                      type="button"
                      onClick={() => handleColorChange('w')}
                      className={`min-h-[36px] rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        humanColor === 'w'
                          ? 'bg-white/18 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      بالأبيض
                    </button>
                    <button
                      type="button"
                      onClick={() => handleColorChange('b')}
                      className={`min-h-[36px] rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        humanColor === 'b'
                          ? 'bg-white/18 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      بالأسود
                    </button>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Audio Track Player Strip ("انت ثقتي") */}
          <section
            aria-label={`مشغل الصوت ${ENTERTAINMENT_AUDIO_TITLE}`}
            className="glass-card rounded-2xl px-4 py-3 sm:px-5"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={handleToggleTrackPlay}
                  aria-label={
                    trackPlaying
                      ? `إيقاف ${ENTERTAINMENT_AUDIO_TITLE}`
                      : `تشغيل ${ENTERTAINMENT_AUDIO_TITLE}`
                  }
                  className="btn-glass-primary inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-md hover:bg-blue-500 cursor-pointer"
                >
                  {trackPlaying ? (
                    <Pause className="h-4 w-4" />
                  ) : (
                    <Play className="h-4 w-4 translate-x-[-1px]" />
                  )}
                </button>

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <Music className="h-3.5 w-3.5 shrink-0 text-amber-200" />
                    <h2 className="truncate font-display text-sm font-bold text-white">
                      {ENTERTAINMENT_AUDIO_TITLE}
                    </h2>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    مقطع صوتي · صفحة الترفيه
                  </p>
                </div>
              </div>

              <div className="flex flex-1 flex-wrap items-center gap-2.5 sm:max-w-xl">
                <div className="flex min-w-[170px] flex-1 items-center gap-2">
                  <span className="font-mono text-[11px] text-slate-300 tabular-nums shrink-0">
                    {formatAudioTime(trackCurrentTime)}
                  </span>
                  <input
                    type="range"
                    dir="ltr"
                    min={0}
                    max={trackDuration > 0 ? trackDuration : 1}
                    step={0.1}
                    value={Math.min(trackCurrentTime, trackDuration > 0 ? trackDuration : 1)}
                    onChange={(e) => handleSeekTrack(Number(e.target.value))}
                    aria-label={`شريط التقديم لمقطع ${ENTERTAINMENT_AUDIO_TITLE}`}
                    className="h-1.5 w-full cursor-pointer accent-blue-500"
                  />
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                    {formatAudioTime(trackDuration)}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setTrackLoop((prev) => !prev)}
                    aria-label="تكرار المقطع"
                    title={trackLoop ? 'إلغاء التكرار' : 'تكرار مستمر'}
                    className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                      trackLoop
                        ? 'border-amber-300/40 bg-amber-400/15 text-amber-200'
                        : 'border-white/15 bg-white/8 text-slate-300 hover:bg-white/15 hover:text-white'
                    }`}
                  >
                    <Repeat className="h-3.5 w-3.5" />
                  </button>

                  {/* Volume Level Control */}
                  <div className="inline-flex h-8 items-center gap-2 rounded-lg border border-white/15 bg-white/8 px-2.5">
                    <button
                      type="button"
                      onClick={handleToggleTrackMute}
                      aria-label={trackMuted || trackVolume === 0 ? 'إلغاء كتم المقطع' : 'كتم المقطع'}
                      title={trackMuted || trackVolume === 0 ? 'تشغيل الصوت' : 'كتم الصوت'}
                      className="inline-flex items-center justify-center text-slate-300 transition-colors hover:text-white cursor-pointer"
                    >
                      {trackMuted || trackVolume === 0 ? (
                        <VolumeX className="h-3.5 w-3.5 text-slate-400" />
                      ) : (
                        <Volume2 className="h-3.5 w-3.5 text-sky-300" />
                      )}
                    </button>
                    <input
                      type="range"
                      dir="ltr"
                      min={0}
                      max={1}
                      step={0.01}
                      value={trackMuted ? 0 : trackVolume}
                      onChange={(e) => handleTrackVolumeChange(Number(e.target.value))}
                      aria-label={`مستوى الصوت لمقطع ${ENTERTAINMENT_AUDIO_TITLE}`}
                      className="h-1.5 w-20 cursor-pointer accent-amber-300 sm:w-24"
                    />
                    <span className="w-8 text-left font-mono text-[10px] text-slate-300 tabular-nums">
                      {trackMuted ? 0 : Math.round(trackVolume * 100)}%
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {isFullscreen && typeof document !== 'undefined'
            ? createPortal(arenaSection, document.body)
            : arenaSection}
        </motion.div>
      )}
    </AnimatePresence>
    </>
  );
}
