import {
  Check,
  Crop,
  FileDown,
  ImagePlus,
  Layers,
  Printer,
  RefreshCw,
  ShieldCheck,
  Square,
  Trash2,
} from 'lucide-react';
import {useRef, useState, type ChangeEvent} from 'react';
import {DocumentCornerEditor} from '../components/DocumentCornerEditor';
import {downloadDataUrl} from '../utils/carQrBuilder';
import {
  A4_DOC_HEIGHT_MM,
  A4_DOC_WIDTH_MM,
  createDefaultSettings,
  DOCUMENT_SLOTS,
  DUPLEX_BACK_SLOTS,
  DUPLEX_FRONT_SLOTS,
  readFileAsBoundedDataUrl,
  renderDocumentsA4SheetDataUrl,
  renderDocumentsDuplexBackDataUrl,
  renderDocumentsDuplexFrontDataUrl,
  type DocumentEditSettings,
  type DocumentLayoutMode,
  type DocumentSlotId,
  type DocumentSlotSpec,
  type StoredDocumentSlot,
} from '../utils/documentProcessor';

interface PendingEdit {
  slotId: DocumentSlotId;
  originalDataUrl: string;
  initialSettings: DocumentEditSettings;
}

export function DocumentsPage() {
  const [slots, setSlots] = useState<
    Partial<Record<DocumentSlotId, StoredDocumentSlot>>
  >({});
  const [layoutMode, setLayoutMode] = useState<DocumentLayoutMode>('single');
  const [pendingEdit, setPendingEdit] = useState<PendingEdit | null>(null);
  const [uploadTargetId, setUploadTargetId] = useState<DocumentSlotId | null>(
    null,
  );
  const [generatingSide, setGeneratingSide] = useState<
    null | 'single' | 'front' | 'back'
  >(null);
  const [busySlotId, setBusySlotId] = useState<DocumentSlotId | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [downloadedNotice, setDownloadedNotice] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filledCount = DOCUMENT_SLOTS.reduce(
    (acc, slot) => (slots[slot.id] ? acc + 1 : acc),
    0,
  );
  const frontFilledCount = DUPLEX_FRONT_SLOTS.reduce(
    (acc, slot) => (slots[slot.id] ? acc + 1 : acc),
    0,
  );
  const backFilledCount = DUPLEX_BACK_SLOTS.reduce(
    (acc, slot) => (slots[slot.id] ? acc + 1 : acc),
    0,
  );

  const activeEditSpec: DocumentSlotSpec | null = pendingEdit
    ? DOCUMENT_SLOTS.find((s) => s.id === pendingEdit.slotId) || null
    : null;

  const triggerUpload = (slotId: DocumentSlotId) => {
    setErrorMsg('');
    setDownloadedNotice('');
    setUploadTargetId(slotId);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = uploadTargetId;
    if (!file || !targetId) return;

    if (!file.type.startsWith('image/')) {
      setErrorMsg('يرجى اختيار ملف صورة صالح (JPG أو PNG أو WEBP).');
      return;
    }

    setBusySlotId(targetId);
    setErrorMsg('');
    try {
      const dataUrl = await readFileAsBoundedDataUrl(file, 1800);
      setPendingEdit({
        slotId: targetId,
        originalDataUrl: dataUrl,
        initialSettings: createDefaultSettings(),
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'تعذر تحميل الصورة المختارة.',
      );
    } finally {
      setBusySlotId(null);
      setUploadTargetId(null);
    }
  };

  const handleOpenExistingEditor = (slotId: DocumentSlotId) => {
    const stored = slots[slotId];
    if (!stored) return;
    setErrorMsg('');
    setDownloadedNotice('');
    setPendingEdit({
      slotId,
      originalDataUrl: stored.originalDataUrl,
      initialSettings: stored.settings,
    });
  };

  const handleApplyEdit = (
    settings: DocumentEditSettings,
    previewDataUrl: string,
  ) => {
    if (!pendingEdit) return;
    setSlots((prev) => ({
      ...prev,
      [pendingEdit.slotId]: {
        originalDataUrl: pendingEdit.originalDataUrl,
        previewDataUrl,
        settings,
      },
    }));
    setPendingEdit(null);
    setDownloadedNotice('');
  };

  const handleRemoveSlot = (slotId: DocumentSlotId) => {
    setSlots((prev) => {
      const next = {...prev};
      delete next[slotId];
      return next;
    });
    setDownloadedNotice('');
  };

  const handleClearAll = () => {
    setSlots({});
    setPendingEdit(null);
    setErrorMsg('');
    setDownloadedNotice('');
  };

  const handleDownloadSinglePng = async () => {
    if (filledCount === 0 || generatingSide) return;
    setGeneratingSide('single');
    setErrorMsg('');
    setDownloadedNotice('');
    try {
      const dataUrl = await renderDocumentsA4SheetDataUrl(slots);
      downloadDataUrl(dataUrl, 'documents-A4-300dpi.png');
      setDownloadedNotice('تم تحميل ورقة A4 بدقة 300 DPI بنجاح.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'تعذر إنشاء صورة ورقة A4.',
      );
    } finally {
      setGeneratingSide(null);
    }
  };

  const handleDownloadDuplexSide = async (side: 'front' | 'back') => {
    const count = side === 'front' ? frontFilledCount : backFilledCount;
    if (count === 0 || generatingSide) return;
    setGeneratingSide(side);
    setErrorMsg('');
    setDownloadedNotice('');
    try {
      const dataUrl =
        side === 'front'
          ? await renderDocumentsDuplexFrontDataUrl(slots)
          : await renderDocumentsDuplexBackDataUrl(slots);
      downloadDataUrl(
        dataUrl,
        side === 'front'
          ? 'documents-A4-front-300dpi.png'
          : 'documents-A4-back-300dpi.png',
      );
      setDownloadedNotice(
        side === 'front'
          ? 'تم حفظ الوجه الأول (الأمامي + الجواز) بصيغة PNG عالية الوضوح.'
          : 'تم حفظ الوجه الثاني (الخلفي فقط بدون خلفية للجواز) بصيغة PNG عالية الوضوح.',
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : side === 'front'
            ? 'تعذر حفظ صورة الوجه الأول.'
            : 'تعذر حفظ صورة الوجه الثاني.',
      );
    } finally {
      setGeneratingSide(null);
    }
  };

  const handlePrint = () => {
    if (filledCount === 0) return;
    window.print();
  };

  const renderSlotList = (slotSpecs: DocumentSlotSpec[]) =>
    slotSpecs.map((slot) => {
      const stored = slots[slot.id];
      const leftPct = (slot.xMm / A4_DOC_WIDTH_MM) * 100;
      const topPct = (slot.yMm / A4_DOC_HEIGHT_MM) * 100;
      const widthPct = (slot.widthMm / A4_DOC_WIDTH_MM) * 100;
      const heightPct = (slot.heightMm / A4_DOC_HEIGHT_MM) * 100;
      const labelText =
        slot.id === 'passport' ? slot.groupTitle : slot.fullLabel;
      const isLoading = busySlotId === slot.id;

      return (
        <div
          key={slot.id}
          className="absolute"
          style={{
            left: `${leftPct}%`,
            top: `${topPct}%`,
            width: `${widthPct}%`,
            height: `${heightPct}%`,
          }}
        >
          {/* Screen-only guidance label — hidden on print/export */}
          <div
            className="pointer-events-none absolute inset-x-0 bottom-full mb-[3px] truncate text-center font-semibold text-slate-700 print:hidden"
            style={{
              fontSize:
                layoutMode === 'duplex'
                  ? 'clamp(6px, 0.72vw, 9.5px)'
                  : 'clamp(7px, 0.95vw, 11px)',
            }}
          >
            {labelText}
          </div>

          {stored ? (
            <div className="group relative h-full w-full overflow-hidden bg-white ring-1 ring-slate-300 print:ring-0">
              <img
                src={stored.previewDataUrl}
                alt={slot.fullLabel}
                className="h-full w-full object-cover"
              />

              {/* Action bar (visible on hover on desktop, always on touch; hidden when printing) */}
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-slate-950/75 px-1 py-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 print:hidden">
                <button
                  type="button"
                  onClick={() => handleOpenExistingEditor(slot.id)}
                  className="inline-flex items-center gap-0.5 rounded bg-blue-600 px-1.5 py-0.5 text-[9.5px] font-semibold text-white cursor-pointer hover:bg-blue-500"
                >
                  <Crop className="h-2.5 w-2.5" />
                  <span>تعديل</span>
                </button>
                <button
                  type="button"
                  onClick={() => triggerUpload(slot.id)}
                  aria-label={`تبديل ${slot.fullLabel}`}
                  className="inline-flex items-center gap-0.5 rounded bg-white/15 px-1.5 py-0.5 text-[9.5px] text-white cursor-pointer hover:bg-white/25"
                >
                  <RefreshCw className="h-2.5 w-2.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleRemoveSlot(slot.id)}
                  aria-label={`حذف ${slot.fullLabel}`}
                  className="inline-flex items-center justify-center rounded bg-rose-600/85 p-1 text-white cursor-pointer hover:bg-rose-500"
                >
                  <Trash2 className="h-2.5 w-2.5" />
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => triggerUpload(slot.id)}
              disabled={isLoading}
              className="flex h-full w-full flex-col items-center justify-center gap-1 border border-dashed border-slate-300 bg-slate-50 text-slate-500 transition-colors hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700 cursor-pointer print:hidden"
            >
              <ImagePlus className="h-4 w-4 opacity-75" />
              <span
                className="px-1.5 text-center font-medium leading-tight"
                style={{
                  fontSize:
                    layoutMode === 'duplex'
                      ? 'clamp(6px, 0.68vw, 9px)'
                      : 'clamp(7px, 0.9vw, 11px)',
                }}
              >
                {isLoading ? 'جارٍ القراءة...' : 'اضغط للرفع'}
              </span>
            </button>
          )}
        </div>
      );
    });

  return (
    <div className="space-y-5">
      {/* Hidden shared file input for zero-storage local image selection */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
        aria-hidden="true"
      />

      {/* Page Header */}
      <section className="glass-surface rounded-2xl p-5 sm:p-6 print:hidden">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1.5">
            <h1 className="type-page-title font-display font-extrabold text-white">
              طباعة المستمسكات وتعديلها
            </h1>
            <p className="type-body max-w-2xl text-slate-300">
              حمّل صور البطاقة الموحدة والبطاقة التموينية وبطاقة السكن (وجه أمامي
              وخلفي) وجواز السفر، واضبط الأركان والتدوير والإضاءة، ثم احفظها
              بصيغة PNG عالية الوضوح على ورقة واحدة أو على وجهين.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2 rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-200">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-300" />
            <span>لا تُحفظ أي صورة أو معلومة — المعالجة محلية في جهازك فقط</span>
          </div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-12 items-start">
        {/* Controls Sidebar */}
        <aside className="space-y-4 lg:col-span-4 print:hidden">
          <div className="glass-surface rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="type-card-title font-display font-bold text-white">
                تجهيز الطباعة
              </h2>
              <span className="font-mono text-xs text-sky-300">
                {filledCount} / {DOCUMENT_SLOTS.length}
              </span>
            </div>

            {/* Compact visual slot progress bar */}
            <div className="grid grid-cols-7 gap-1.5" aria-hidden="true">
              {DOCUMENT_SLOTS.map((slot) => (
                <div
                  key={slot.id}
                  className={`h-1.5 rounded-full transition-colors ${
                    slots[slot.id] ? 'bg-blue-400' : 'bg-white/15'
                  }`}
                />
              ))}
            </div>

            {/* Layout Mode Selector: Single Sheet vs Duplex (2-Page PDF) */}
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-slate-200">
                وضع الطباعة والتصدير
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setLayoutMode('single');
                    setDownloadedNotice('');
                  }}
                  className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                    layoutMode === 'single'
                      ? 'border-blue-400/70 bg-blue-600/25 text-white shadow-[0_0_0_1px_rgba(96,165,250,0.3)]'
                      : 'border-white/12 bg-white/[0.04] text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Square className="h-3.5 w-3.5 shrink-0" />
                  <span>ورقة واحدة</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLayoutMode('duplex');
                    setDownloadedNotice('');
                  }}
                  className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                    layoutMode === 'duplex'
                      ? 'border-blue-400/70 bg-blue-600/25 text-white shadow-[0_0_0_1px_rgba(96,165,250,0.3)]'
                      : 'border-white/12 bg-white/[0.04] text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5 shrink-0" />
                  <span>على وجهين</span>
                </button>
              </div>
              {layoutMode === 'duplex' && (
                <p className="rounded-xl border border-sky-400/20 bg-sky-500/10 px-3 py-2 text-[11px] leading-relaxed text-sky-200">
                  الوجه الأول: أمامي البطاقات الثلاث في المنتصف + جواز السفر.
                  الوجه الثاني: خلفي البطاقات الثلاث فقط بمحاذاة متطابقة تماماً
                  عند قلب الورقة (بدون أي خلفية للجواز).
                </p>
              )}
            </div>

            {/* Primary Actions */}
            <div className="space-y-2.5">
              {layoutMode === 'single' ? (
                <button
                  type="button"
                  onClick={handleDownloadSinglePng}
                  disabled={filledCount === 0 || generatingSide !== null}
                  className="btn-glass-primary flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-bold text-white cursor-pointer hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <FileDown className="h-4 w-4" />
                  <span>
                    {generatingSide === 'single'
                      ? 'جارٍ تجهيز ورقة A4...'
                      : 'تحميل ورقة A4 (PNG عالية الوضوح)'}
                  </span>
                </button>
              ) : (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => handleDownloadDuplexSide('front')}
                    disabled={frontFilledCount === 0 || generatingSide !== null}
                    className="btn-glass-primary flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-bold text-white cursor-pointer hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <FileDown className="h-4 w-4" />
                    <span>
                      {generatingSide === 'front'
                        ? 'جارٍ تجهيز الوجه الأول...'
                        : 'حفظ الوجه الأول (PNG عالي الوضوح)'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadDuplexSide('back')}
                    disabled={backFilledCount === 0 || generatingSide !== null}
                    className="btn-glass-secondary flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-600/20 px-4 text-sm font-bold text-emerald-100 cursor-pointer hover:bg-emerald-600/30 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <FileDown className="h-4 w-4" />
                    <span>
                      {generatingSide === 'back'
                        ? 'جارٍ تجهيز الوجه الثاني...'
                        : 'حفظ الوجه الثاني (PNG عالي الوضوح)'}
                    </span>
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handlePrint}
                  disabled={filledCount === 0}
                  className="btn-glass-secondary flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 text-xs font-medium text-white cursor-pointer hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>طباعة مباشرة</span>
                </button>
                <button
                  type="button"
                  onClick={handleClearAll}
                  disabled={filledCount === 0}
                  className="btn-glass-secondary flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 text-xs font-medium text-rose-200 cursor-pointer hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>مسح الكل</span>
                </button>
              </div>
            </div>

            {downloadedNotice && (
              <p className="flex items-start gap-1.5 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-200">
                <Check className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{downloadedNotice}</span>
              </p>
            )}

            {errorMsg && (
              <p className="rounded-xl border border-rose-400/35 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                {errorMsg}
              </p>
            )}

            <p className="text-[11px] leading-relaxed text-slate-400">
              البطاقات مرتّبة بمقياس الطباعة الحقيقي (86×54 ملم) وجواز السفر بحجم
              أكبر في الأسفل (125×88 ملم) بدقة 300 DPI — وتُحفظ وتُطبع الصور فقط
              بدون أي كتابة.
            </p>
          </div>

          {/* Quick Slot Picker List */}
          <div className="glass-surface rounded-2xl p-4 space-y-2.5">
            <h3 className="text-xs font-bold text-slate-200">
              الأقسام المتاحة
            </h3>
            <div className="space-y-1.5">
              {DOCUMENT_SLOTS.map((slot) => {
                const filled = Boolean(slots[slot.id]);
                const loading = busySlotId === slot.id;
                return (
                  <div
                    key={slot.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-white">
                        {slot.groupTitle}
                      </p>
                      <p className="truncate text-[11px] text-slate-400">
                        {slot.sideLabel}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {filled ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleOpenExistingEditor(slot.id)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-blue-400/30 bg-blue-500/15 px-2.5 text-[11px] font-medium text-blue-200 cursor-pointer hover:bg-blue-500/25"
                          >
                            <Crop className="h-3 w-3" />
                            <span>تعديل</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => triggerUpload(slot.id)}
                            aria-label={`تبديل ${slot.fullLabel}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-200 cursor-pointer hover:bg-white/15"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => triggerUpload(slot.id)}
                          disabled={loading}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2.5 text-[11px] font-medium text-white cursor-pointer hover:bg-white/20 disabled:opacity-50"
                        >
                          <ImagePlus className="h-3.5 w-3.5" />
                          <span>{loading ? '...' : 'تحميل'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Live Portrait A4 Sheet Preview */}
        <section className="lg:col-span-8">
          <div className="glass-surface rounded-2xl p-3 sm:p-5 print:border-0 print:bg-transparent print:p-0 print:shadow-none print:backdrop-blur-none">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 print:hidden">
              <span>
                {layoutMode === 'duplex'
                  ? 'معاينة الورقتين للطباعة على وجهين (A4 — 210 × 297 ملم)'
                  : 'معاينة حية لورقة A4 (210 × 297 ملم)'}
              </span>
              <span>اضغط على أي خانة لإضافة الصورة أو تعديل الأركان</span>
            </div>

            {layoutMode === 'single' ? (
              <div className="documents-print-sheet relative mx-auto w-full max-w-[650px] aspect-[210/297] overflow-hidden rounded-lg bg-white text-slate-900 shadow-[0_24px_60px_-16px_rgba(0,0,0,0.65)] ring-1 ring-white/30 print:max-w-none print:rounded-none print:shadow-none print:ring-0">
                {/* Screen-only guidance header */}
                <div
                  className="pointer-events-none absolute inset-x-0 flex items-center justify-center font-display font-bold text-slate-900 print:hidden"
                  style={{
                    top: `${(2.5 / A4_DOC_HEIGHT_MM) * 100}%`,
                    height: `${(8 / A4_DOC_HEIGHT_MM) * 100}%`,
                    fontSize: 'clamp(9px, 1.35vw, 14px)',
                  }}
                >
                  نسخة المستمسكات الرسمية — A4
                </div>

                {/* Screen-only subtle divider above passport row */}
                <div
                  className="pointer-events-none absolute bg-slate-300 print:hidden"
                  style={{
                    left: `${(14 / A4_DOC_WIDTH_MM) * 100}%`,
                    right: `${(14 / A4_DOC_WIDTH_MM) * 100}%`,
                    top: `${(197.5 / A4_DOC_HEIGHT_MM) * 100}%`,
                    height: '1px',
                  }}
                />

                {renderSlotList(DOCUMENT_SLOTS)}
              </div>
            ) : (
              <div className="documents-print-duplex grid grid-cols-1 gap-4 md:grid-cols-2 print:block">
                {/* Sheet 1: Front Faces + Passport */}
                <div className="space-y-2 print:space-y-0">
                  <div className="text-center text-xs font-semibold text-sky-200 print:hidden">
                    الورقة 1 — الوجه الأمامي + جواز السفر
                  </div>
                  <div className="documents-print-page relative mx-auto w-full max-w-[380px] aspect-[210/297] overflow-hidden rounded-lg bg-white text-slate-900 shadow-[0_20px_50px_-14px_rgba(0,0,0,0.65)] ring-1 ring-white/30 print:max-w-none print:rounded-none print:shadow-none print:ring-0">
                    {/* Screen-only sheet header */}
                    <div
                      className="pointer-events-none absolute inset-x-0 flex items-center justify-center font-display font-bold text-slate-900 print:hidden"
                      style={{
                        top: `${(2.5 / A4_DOC_HEIGHT_MM) * 100}%`,
                        height: `${(8 / A4_DOC_HEIGHT_MM) * 100}%`,
                        fontSize: 'clamp(8px, 0.95vw, 11px)',
                      }}
                    >
                      الورقة الأولى — الوجه الأمامي
                    </div>

                    <div
                      className="pointer-events-none absolute bg-slate-300 print:hidden"
                      style={{
                        left: `${(14 / A4_DOC_WIDTH_MM) * 100}%`,
                        right: `${(14 / A4_DOC_WIDTH_MM) * 100}%`,
                        top: `${(197.5 / A4_DOC_HEIGHT_MM) * 100}%`,
                        height: '1px',
                      }}
                    />

                    {renderSlotList(DUPLEX_FRONT_SLOTS)}
                  </div>
                </div>

                {/* Sheet 2: Back Faces ONLY — ZERO passport & ZERO background */}
                <div className="space-y-2 print:space-y-0">
                  <div className="text-center text-xs font-semibold text-emerald-200 print:hidden">
                    الورقة 2 — الوجه الخلفي (بدون خلفية للجواز)
                  </div>
                  <div className="documents-print-page relative mx-auto w-full max-w-[380px] aspect-[210/297] overflow-hidden rounded-lg bg-white text-slate-900 shadow-[0_20px_50px_-14px_rgba(0,0,0,0.65)] ring-1 ring-white/30 print:max-w-none print:rounded-none print:shadow-none print:ring-0">
                    {/* Screen-only sheet header */}
                    <div
                      className="pointer-events-none absolute inset-x-0 flex items-center justify-center font-display font-bold text-slate-900 print:hidden"
                      style={{
                        top: `${(2.5 / A4_DOC_HEIGHT_MM) * 100}%`,
                        height: `${(8 / A4_DOC_HEIGHT_MM) * 100}%`,
                        fontSize: 'clamp(8px, 0.95vw, 11px)',
                      }}
                    >
                      الورقة الثانية — الوجه الخلفي
                    </div>

                    {renderSlotList(DUPLEX_BACK_SLOTS)}

                    {/* Pure screen-only reminder note in the empty passport region — hidden completely in PNG and print */}
                    <div
                      className="pointer-events-none absolute inset-x-0 flex items-center justify-center px-6 text-center text-slate-400 print:hidden"
                      style={{
                        top: `${(204 / A4_DOC_HEIGHT_MM) * 100}%`,
                        height: `${(88 / A4_DOC_HEIGHT_MM) * 100}%`,
                        fontSize: 'clamp(8px, 0.8vw, 11px)',
                      }}
                    >
                      مساحة فارغة تماماً (لا يُطبع أي شيء خلف جواز السفر)
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Interactive 4-Corner Perspective Editor Modal */}
      {pendingEdit && activeEditSpec && (
        <DocumentCornerEditor
          slot={activeEditSpec}
          originalDataUrl={pendingEdit.originalDataUrl}
          initialSettings={pendingEdit.initialSettings}
          onCancel={() => setPendingEdit(null)}
          onApply={handleApplyEdit}
        />
      )}
    </div>
  );
}
