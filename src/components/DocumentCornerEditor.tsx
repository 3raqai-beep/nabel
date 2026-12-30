import {
  Check,
  Maximize2,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  buildRotatedSourceCanvas,
  cloneDefaultCorners,
  createDefaultSettings,
  loadImageElement,
  warpDocumentToCanvas,
  type DocumentEditSettings,
  type DocumentFilterMode,
  type DocumentSlotSpec,
  type QuadCorners,
} from '../utils/documentProcessor';

interface DocumentCornerEditorProps {
  slot: DocumentSlotSpec;
  originalDataUrl: string;
  initialSettings: DocumentEditSettings;
  onCancel: () => void;
  onApply: (settings: DocumentEditSettings, previewDataUrl: string) => void;
}

const CORNER_LABELS = [
  'الزاوية العلوية اليسرى',
  'الزاوية العلوية اليمنى',
  'الزاوية السفلية اليمنى',
  'الزاوية السفلية اليسرى',
];

const FILTER_OPTIONS: {id: DocumentFilterMode; label: string}[] = [
  {id: 'original', label: 'أصلي'},
  {id: 'enhanced', label: 'تحسين للطباعة'},
  {id: 'bw', label: 'أبيض وأسود'},
];

function clamp01(val: number): number {
  return Math.max(0, Math.min(1, val));
}

export function DocumentCornerEditor({
  slot,
  originalDataUrl,
  initialSettings,
  onCancel,
  onApply,
}: DocumentCornerEditorProps) {
  const [settings, setSettings] = useState<DocumentEditSettings>(() => ({
    ...initialSettings,
    corners: initialSettings.corners.map((p) => ({...p})) as QuadCorners,
  }));
  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null);
  const [rotatedPreviewUrl, setRotatedPreviewUrl] = useState<string>('');
  const [warpedPreviewUrl, setWarpedPreviewUrl] = useState<string>('');
  const [aspect, setAspect] = useState<number>(1.5);
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);
  const [applying, setApplying] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const rotatedCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let active = true;
    void loadImageElement(originalDataUrl)
      .then((img) => {
        if (active) setSourceImg(img);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [originalDataUrl]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onCancel]);

  // Rebuild rotated source canvas only when image or rotation changes
  useEffect(() => {
    if (!sourceImg) return;
    const rotated = buildRotatedSourceCanvas(
      sourceImg,
      settings.rotateQuarter,
      settings.fineAngle,
      1000,
    );
    rotatedCanvasRef.current = rotated;
    setAspect(rotated.width / rotated.height);
    setRotatedPreviewUrl(rotated.toDataURL('image/jpeg', 0.86));
  }, [settings.fineAngle, settings.rotateQuarter, sourceImg]);

  // Update rectified live preview cleanly with light debounce while dragging
  useEffect(() => {
    const rotated = rotatedCanvasRef.current;
    if (!rotated || !rotatedPreviewUrl) return;

    const timer = window.setTimeout(() => {
      const previewW = 420;
      const previewH = Math.max(1, Math.round(previewW / slot.aspectRatio));
      const warped = warpDocumentToCanvas(
        rotated,
        settings.corners,
        previewW,
        previewH,
        {
          brightness: settings.brightness,
          contrast: settings.contrast,
          filter: settings.filter,
        },
      );
      setWarpedPreviewUrl(warped.toDataURL('image/jpeg', 0.88));
    }, draggingIdx !== null ? 90 : 30);

    return () => window.clearTimeout(timer);
  }, [
    draggingIdx,
    rotatedPreviewUrl,
    settings.brightness,
    settings.contrast,
    settings.corners,
    settings.filter,
    slot.aspectRatio,
  ]);

  const updateCornerFromPointer = (
    idx: number,
    clientX: number,
    clientY: number,
  ) => {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const nx = clamp01((clientX - rect.left) / rect.width);
    const ny = clamp01((clientY - rect.top) / rect.height);

    setSettings((prev) => {
      const next = prev.corners.map((p) => ({...p})) as QuadCorners;
      next[idx] = {x: nx, y: ny};
      return {...prev, corners: next};
    });
  };

  const handleCornerPointerDown = (
    idx: number,
    e: ReactPointerEvent<HTMLButtonElement>,
  ) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingIdx(idx);
    updateCornerFromPointer(idx, e.clientX, e.clientY);
  };

  const handleCornerPointerMove = (
    idx: number,
    e: ReactPointerEvent<HTMLButtonElement>,
  ) => {
    if (draggingIdx !== idx) return;
    e.preventDefault();
    updateCornerFromPointer(idx, e.clientX, e.clientY);
  };

  const handleCornerPointerUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDraggingIdx(null);
  };

  const polygonPoints = useMemo(
    () =>
      settings.corners
        .map((pt) => `${pt.x * 100},${pt.y * 100}`)
        .join(' '),
    [settings.corners],
  );

  const handleRotate = (delta: 1 | -1) => {
    setSettings((prev) => ({
      ...prev,
      rotateQuarter: (((prev.rotateQuarter + delta + 4) % 4) as 0 | 1 | 2 | 3),
    }));
  };

  const handleResetCorners = () => {
    setSettings((prev) => ({
      ...prev,
      corners: cloneDefaultCorners(),
    }));
  };

  const handleResetAll = () => {
    setSettings(createDefaultSettings());
  };

  const handleSave = async () => {
    if (!sourceImg || applying) return;
    setApplying(true);
    try {
      const rotated = buildRotatedSourceCanvas(
        sourceImg,
        settings.rotateQuarter,
        settings.fineAngle,
        1400,
      );
      const outW = slot.id === 'passport' ? 1100 : 760;
      const outH = Math.max(1, Math.round(outW / slot.aspectRatio));
      const warped = warpDocumentToCanvas(rotated, settings.corners, outW, outH, {
        brightness: settings.brightness,
        contrast: settings.contrast,
        filter: settings.filter,
      });
      onApply(settings, warped.toDataURL('image/jpeg', 0.92));
    } finally {
      setApplying(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`تعديل وقص ${slot.fullLabel}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/88 p-3 backdrop-blur-md sm:p-5"
    >
      <div className="flex max-h-[94vh] w-full max-w-[1040px] flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0B1222] shadow-[0_32px_90px_-16px_rgba(0,0,0,0.85)]">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-5">
          <div>
            <h2 className="font-display text-sm font-bold text-white sm:text-base">
              تعديل وقص: {slot.fullLabel}
            </h2>
            <p className="text-[11px] text-slate-400">
              اسحب النقاط الأربع في الزوايا لمطابقة حدود المستمسك، ثم عدّل التدوير والإضاءة.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="إغلاق نافذة التعديل"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/8 text-slate-200 transition-colors hover:bg-white/15 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Workspace Split */}
        <div className="grid flex-1 gap-4 overflow-y-auto p-4 lg:grid-cols-12 sm:p-5">
          {/* Interactive 4-Corner Drag Canvas */}
          <div className="flex flex-col items-center justify-center rounded-xl border border-white/10 bg-slate-950/70 p-6 lg:col-span-7">
            <div
              ref={stageRef}
              dir="ltr"
              style={{aspectRatio: `${aspect}`}}
              className="relative w-full max-h-[54vh] max-w-full select-none touch-none rounded-lg bg-slate-900 shadow-inner"
            >
              {rotatedPreviewUrl && (
                <img
                  src={rotatedPreviewUrl}
                  alt="صورة المستمسك للتعديل"
                  draggable={false}
                  className="pointer-events-none h-full w-full rounded-lg object-fill"
                />
              )}

              {/* SVG Polygon Overlay showing selected perspective quadrilateral */}
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
              >
                <polygon
                  points={polygonPoints}
                  fill="rgba(59, 130, 246, 0.12)"
                  stroke="#38BDF8"
                  strokeWidth="0.7"
                />
              </svg>

              {/* Draggable 4 Corner Handles */}
              {settings.corners.map((pt, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-label={CORNER_LABELS[idx]}
                  onPointerDown={(e) => handleCornerPointerDown(idx, e)}
                  onPointerMove={(e) => handleCornerPointerMove(idx, e)}
                  onPointerUp={handleCornerPointerUp}
                  onPointerCancel={handleCornerPointerUp}
                  style={{
                    left: `${pt.x * 100}%`,
                    top: `${pt.y * 100}%`,
                  }}
                  className="group absolute -translate-x-1/2 -translate-y-1/2 flex h-9 w-9 touch-none items-center justify-center rounded-full cursor-grab active:cursor-grabbing focus-visible:outline-none"
                >
                  <span
                    className={`h-4 w-4 rounded-full border-2 border-white shadow-[0_0_0_3px_rgba(14,165,233,0.45),0_4px_12px_rgba(0,0,0,0.65)] transition-transform ${
                      draggingIdx === idx
                        ? 'scale-125 bg-amber-400'
                        : 'bg-sky-500 group-hover:scale-110'
                    }`}
                  />
                </button>
              ))}
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => handleRotate(-1)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/8 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-white/15 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>تدوير يسار 90°</span>
              </button>
              <button
                type="button"
                onClick={() => handleRotate(1)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/8 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-white/15 cursor-pointer"
              >
                <RotateCw className="h-3.5 w-3.5" />
                <span>تدوير يمين 90°</span>
              </button>
              <button
                type="button"
                onClick={handleResetCorners}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/8 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/15 cursor-pointer"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                <span>كامل الصورة</span>
              </button>
            </div>
          </div>

          {/* Right Column: Live Rectified Preview + Adjustments */}
          <div className="flex flex-col gap-4 lg:col-span-5">
            <div className="rounded-xl border border-white/10 bg-slate-950/55 p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-white">
                  معاينة النتيجة بعد القص
                </span>
                <span className="text-[11px] font-mono text-slate-400" dir="ltr">
                  {slot.widthMm} × {slot.heightMm} mm
                </span>
              </div>
              <div
                style={{aspectRatio: `${slot.aspectRatio}`}}
                className="w-full overflow-hidden rounded-lg border border-white/15 bg-white"
              >
                {warpedPreviewUrl ? (
                  <img
                    src={warpedPreviewUrl}
                    alt="معاينة بعد القص والتعديل"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-xs text-slate-500">
                    جارٍ تجهيز المعاينة...
                  </div>
                )}
              </div>
            </div>

            {/* Adjustments */}
            <div className="rounded-xl border border-white/10 bg-slate-950/55 p-3.5 space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-blue-300" />
                  <span>التعديلات والتحسين للطباعة</span>
                </div>
                <button
                  type="button"
                  onClick={handleResetAll}
                  className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
                >
                  إعادة ضبط
                </button>
              </div>

              {/* Quick Filter Mode */}
              <div className="grid grid-cols-3 gap-1 rounded-lg border border-white/10 bg-slate-950/70 p-1">
                {FILTER_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      setSettings((prev) => ({...prev, filter: opt.id}))
                    }
                    className={`min-h-[32px] rounded-md px-2 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      settings.filter === opt.id
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-300 hover:bg-white/8 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {/* Fine Tilt */}
              <label className="block space-y-1">
                <div className="flex items-center justify-between text-[11px] text-slate-300">
                  <span>ضبط الميلان الدقيق</span>
                  <span className="font-mono tabular-nums" dir="ltr">
                    {settings.fineAngle > 0 ? `+${settings.fineAngle}` : settings.fineAngle}°
                  </span>
                </div>
                <input
                  type="range"
                  min={-15}
                  max={15}
                  step={0.5}
                  value={settings.fineAngle}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      fineAngle: Number(e.target.value),
                    }))
                  }
                  className="h-1.5 w-full cursor-pointer accent-blue-500"
                />
              </label>

              {/* Brightness */}
              <label className="block space-y-1">
                <div className="flex items-center justify-between text-[11px] text-slate-300">
                  <span>السطوع</span>
                  <span className="font-mono tabular-nums" dir="ltr">
                    {Math.round(settings.brightness * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.6}
                  max={1.6}
                  step={0.02}
                  value={settings.brightness}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      brightness: Number(e.target.value),
                    }))
                  }
                  className="h-1.5 w-full cursor-pointer accent-blue-500"
                />
              </label>

              {/* Contrast */}
              <label className="block space-y-1">
                <div className="flex items-center justify-between text-[11px] text-slate-300">
                  <span>التباين</span>
                  <span className="font-mono tabular-nums" dir="ltr">
                    {Math.round(settings.contrast * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.6}
                  max={1.9}
                  step={0.02}
                  value={settings.contrast}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      contrast: Number(e.target.value),
                    }))
                  }
                  className="h-1.5 w-full cursor-pointer accent-blue-500"
                />
              </label>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-white/10 px-4 py-3 sm:px-5">
          <button
            type="button"
            onClick={onCancel}
            className="btn-glass-secondary inline-flex min-h-[40px] items-center justify-center rounded-xl border border-white/15 bg-white/8 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-white/15 cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={!sourceImg || applying}
            className="btn-glass-primary inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
          >
            <Check className="h-4 w-4" />
            <span>{applying ? 'جارٍ التطبيق...' : 'تطبيق ووضع في الورقة'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
