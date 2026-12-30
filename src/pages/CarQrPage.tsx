import {
  Car,
  Check,
  Copy,
  Download,
  FileDown,
  Phone,
  Printer,
  QrCode,
  RotateCcw,
  Scissors,
  Sparkles,
} from 'lucide-react';
import {useEffect, useMemo, useState} from 'react';
import carQrHeroImg from '../assets/images/corolla_cross_iraq_plate_1798623100270.jpg';
import type {SiteContent} from '../data/portfolioData';
import {
  A4_ROW5_STICKER_WIDTH_MM,
  buildCarQrPayload,
  buildOrganizedArabicLines,
  DEFAULT_CAR_CAPTION,
  downloadDataUrl,
  EMPTY_CAR_QR_DATA,
  getStickerPhysicalDimensions,
  hasQrInput,
  normalizePhoneForDial,
  renderA4CutSheetDataUrl,
  renderCarStickerDataUrl,
  SAMPLE_CAR_QR_DATA,
  type CarQrFormData,
  type QrPayloadMode,
  type StickerTheme,
} from '../utils/carQrBuilder';

interface CarQrPageProps {
  content: SiteContent;
}

const MODE_OPTIONS: {id: QrPayloadMode; label: string; hint: string}[] = [
  {
    id: 'vcard',
    label: 'بطاقة اتصال (موصى به)',
    hint: 'يعمل أوفلاين ويعرض بطاقة تحتوي اسم صاحب السيارة ورقم الموبايل فقط — عند الضغط على الرقم يفتح الاتصال مباشرة.',
  },
  {
    id: 'text',
    label: 'نص منظم',
    hint: 'يعرض اسم صاحب السيارة ورقم الموبايل كنص عربي واضح، وتتعرف كاميرا الهاتف تلقائياً على الرقم للاتصال به.',
  },
  {
    id: 'tel',
    label: 'اتصال مباشر',
    hint: 'يفتح تطبيق الاتصال مباشرة برقم صاحب السيارة فور المسح (أصغر حجم رمز وأسرع مسح عن بُعد).',
  },
];

async function copyTextSafe(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = value;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function CarQrPage({content}: CarQrPageProps) {
  const [form, setForm] = useState<CarQrFormData>(EMPTY_CAR_QR_DATA);
  const [mode, setMode] = useState<QrPayloadMode>('vcard');
  const [theme, setTheme] = useState<StickerTheme>('light');
  const [showPhoneOnSticker, setShowPhoneOnSticker] = useState(false);

  const [stickerDataUrl, setStickerDataUrl] = useState<string>('');
  const [rendering, setRendering] = useState(false);
  const [renderError, setRenderError] = useState('');
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [downloadedNotice, setDownloadedNotice] = useState(false);

  const [generatingA4, setGeneratingA4] = useState(false);
  const [downloadedA4Notice, setDownloadedA4Notice] = useState<string>('');

  const dialPhone = useMemo(
    () => normalizePhoneForDial(form.phone),
    [form.phone],
  );
  const canGenerate = useMemo(() => hasQrInput(form, mode), [form, mode]);
  const payload = useMemo(
    () => (canGenerate ? buildCarQrPayload(form, mode) : ''),
    [canGenerate, form, mode],
  );
  const organizedLines = useMemo(
    () => buildOrganizedArabicLines(form),
    [form],
  );

  const activeModeMeta =
    MODE_OPTIONS.find((opt) => opt.id === mode) ?? MODE_OPTIONS[0];

  const physicalDims = useMemo(
    () =>
      getStickerPhysicalDimensions(
        form,
        {showPhoneOnSticker},
        A4_ROW5_STICKER_WIDTH_MM,
      ),
    [form, showPhoneOnSticker],
  );

  const printWidthClass = 'print:w-[36.4mm]';

  useEffect(() => {
    if (!canGenerate || !payload) {
      setStickerDataUrl('');
      setRenderError('');
      setRendering(false);
      return;
    }

    let cancelled = false;
    setRendering(true);
    setRenderError('');

    const timer = window.setTimeout(() => {
      void renderCarStickerDataUrl(form, payload, {
        theme,
        mode,
        showPhoneOnSticker,
        brandName: content.brandName,
      })
        .then((url) => {
          if (!cancelled) {
            setStickerDataUrl(url);
            setRendering(false);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setRenderError('تعذر توليد صورة الباركود. حاول مرة أخرى.');
            setRendering(false);
          }
        });
    }, 140);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    canGenerate,
    content.brandName,
    form,
    mode,
    payload,
    showPhoneOnSticker,
    theme,
  ]);

  const updateField = <K extends keyof CarQrFormData>(
    key: K,
    value: CarQrFormData[K],
  ) => {
    setForm((prev) => ({...prev, [key]: value}));
  };

  const handleDownload = () => {
    if (!stickerDataUrl) return;
    downloadDataUrl(stickerDataUrl, 'car-contact-qr.png');
    setDownloadedNotice(true);
    window.setTimeout(() => setDownloadedNotice(false), 2600);
  };

  const handleDownloadA4 = async () => {
    if (!canGenerate || !payload || generatingA4) return;
    setGeneratingA4(true);
    setRenderError('');
    try {
      const result = await renderA4CutSheetDataUrl(form, payload, {
        theme,
        mode,
        showPhoneOnSticker,
        brandName: content.brandName,
      });
      downloadDataUrl(
        result.dataUrl,
        'car-contact-qr-A4-portrait-5cols-1row.png',
      );
      setDownloadedA4Notice('تم تحميل ورقة A4 (5 أعمدة × صف واحد)');
      window.setTimeout(() => setDownloadedA4Notice(''), 3200);
    } catch {
      setRenderError('تعذر تجهيز ورقة A4 للطباعة. حاول مرة أخرى.');
    } finally {
      setGeneratingA4(false);
    }
  };

  const handlePrint = () => {
    if (!stickerDataUrl) return;
    window.print();
  };

  const handleCopyPayload = async () => {
    if (!payload) return;
    const ok = await copyTextSafe(payload);
    if (ok) {
      setCopiedPayload(true);
      window.setTimeout(() => setCopiedPayload(false), 2400);
    }
  };

  const handleFillSample = () => {
    setForm({...SAMPLE_CAR_QR_DATA});
  };

  const handleReset = () => {
    setForm({...EMPTY_CAR_QR_DATA, caption: DEFAULT_CAR_CAPTION});
    setRenderError('');
  };

  const inputClass =
    'min-h-[42px] w-full rounded-xl border border-white/15 bg-slate-950/60 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-400/80 transition-colors focus:border-blue-400 focus:bg-slate-950/80 focus:outline-none focus:ring-2 focus:ring-blue-400/30';
  const labelClass = 'block text-xs font-medium text-slate-200 mb-1.5';

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <section className="glass-surface rounded-2xl p-5 sm:p-6 print:hidden">
        <div className="grid items-center gap-5 md:grid-cols-12 md:gap-6">
          {/* Right side (RTL start): Balanced Arabic copy */}
          <div className="flex flex-col justify-center space-y-3 md:col-span-7">
            <p className="text-xs font-medium text-amber-200/90">
              أداة مباشرة · خصوصية كاملة دون حفظ أو تسجيل
            </p>
            <h1 className="type-page-title font-display font-extrabold tracking-tight text-white [text-wrap:balance]">
              مولد باركود السيارات
            </h1>
            <p className="type-body max-w-xl leading-relaxed text-slate-200/95">
              أنشئ ملصق باركود جاهز للطباعة والتثبيت على الزجاج الأمامي للسيارة،
              ليتمكن أي شخص من التواصل معك بسرعة عند الرغبة بالشراء، أو التبليغ
              عن حادث، أو الحاجة لتحريك السيارة — يعمل تماماً أوفلاين من كاميرا
              الهاتف.
            </p>
            <p className="rounded-xl border border-emerald-400/20 bg-emerald-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-emerald-200">
              خصوصيتك مضمونة: يتم التوليد مباشرة داخل متصفحك فقط، ولا يتم حفظ أي
              باركود أو تسجيل أو إرسال أي معلومات إلى أي خادم أو ذاكرة.
            </p>
          </div>

          {/* Left side (RTL end): White 2024 Corolla Cross with small windshield QR & flashing headlights */}
          <div className="md:col-span-5">
            <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-white/15 bg-slate-950/60 shadow-[0_18px_40px_-14px_rgba(0,0,0,0.75)] ring-1 ring-sky-300/15">
              <img
                src={carQrHeroImg}
                alt="سيارة تويوتا كورولا كروس 2024 بيضاء تحمل لوحة عراقية 11 Z 1000 مع ملصق باركود صغير على الزجاج الأمامي"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-center"
              />
              {/* Flashing front LED headlight glow overlays */}
              <span aria-hidden="true" className="car-headlight-flash car-headlight-main" />
              <span aria-hidden="true" className="car-headlight-flash car-headlight-secondary" />
              <span aria-hidden="true" className="car-headlight-flash car-headlight-floor" />
            </div>
          </div>
        </div>
      </section>

      {/* Main Workspace Split */}
      <div className="grid items-start gap-5 lg:grid-cols-12 print:block">
        {/* Form Column */}
        <section className="glass-surface rounded-2xl p-5 sm:p-6 space-y-5 lg:col-span-7 print:hidden">
          {/* Payload Mode Segmented Control */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-white">
                صيغة قراءة الباركود أوفلاين
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleFillSample}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/8 px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:bg-white/15 hover:text-white cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="h-3.5 w-3.5 text-amber-200" />
                  <span>مثال تجريبي</span>
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-medium text-slate-300 transition-colors hover:bg-white/15 hover:text-white cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>مسح</span>
                </button>
              </div>
            </div>

            <div
              role="tablist"
              aria-label="صيغة الباركود"
              className="grid grid-cols-1 gap-1 rounded-xl border border-white/12 bg-slate-950/60 p-1 sm:grid-cols-3"
            >
              {MODE_OPTIONS.map((opt) => {
                const isActive = mode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setMode(opt.id)}
                    className={`min-h-[40px] rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
                      isActive
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'text-slate-300 hover:bg-white/8 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <p className="text-[11px] leading-relaxed text-slate-400">
              {activeModeMeta.hint}
            </p>
          </div>

          <div className="h-px bg-white/10" aria-hidden="true" />

          {/* Owner Contact Details Form (Name & Mobile Only) */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="car-owner-name" className={labelClass}>
                اسم صاحب السيارة
              </label>
              <input
                id="car-owner-name"
                type="text"
                autoComplete="off"
                value={form.ownerName}
                onChange={(e) => updateField('ownerName', e.target.value)}
                placeholder="مثال: نبيل الخفاجي"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="car-owner-phone" className={labelClass}>
                رقم الموبايل (يفتح الاتصال عند الضغط)
              </label>
              <input
                id="car-owner-phone"
                type="tel"
                dir="ltr"
                inputMode="tel"
                autoComplete="off"
                value={form.phone}
                onChange={(e) => updateField('phone', e.target.value)}
                placeholder="+964 770 123 4567"
                className={`${inputClass} text-left font-mono tabular-nums`}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="car-caption" className={labelClass}>
                الكتابة الظاهرة أسفل الباركود
              </label>
              <input
                id="car-caption"
                type="text"
                value={form.caption}
                onChange={(e) => updateField('caption', e.target.value)}
                placeholder={DEFAULT_CAR_CAPTION}
                className={inputClass}
              />
            </div>
          </div>

          <div className="h-px bg-white/10" aria-hidden="true" />

          {/* Sticker Design & Privacy Options */}
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-semibold text-white">
                مظهر ملصق الزجاج الأمامي
              </span>
              <div className="inline-flex items-center rounded-xl border border-white/12 bg-slate-950/60 p-1">
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    theme === 'light'
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  أبيض للطباعة
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    theme === 'dark'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  داكن أنيق
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:gap-5">
              <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-2.5 text-xs text-slate-200 select-none">
                <input
                  type="checkbox"
                  checked={showPhoneOnSticker}
                  onChange={(e) => setShowPhoneOnSticker(e.target.checked)}
                  className="h-4 w-4 rounded border-white/30 bg-slate-900 accent-blue-500 cursor-pointer"
                />
                <span>طباعة رقم الموبايل ظاهرًا على الملصق</span>
              </label>
            </div>
          </div>

          {/* Clickable Preview of Encoded Offline Details */}
          {canGenerate && (
            <div className="border-t border-white/10 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <h2 className="text-xs font-semibold text-white">
                  معاينة البيانات المخزنة أوفلاين داخل الباركود
                </h2>
                {dialPhone && (
                  <a
                    href={`tel:${dialPhone}`}
                    dir="ltr"
                    className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-blue-400/35 bg-blue-500/15 px-3 py-1 font-mono text-xs font-semibold text-blue-200 transition-colors hover:bg-blue-500/25 hover:text-white tabular-nums"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>{dialPhone}</span>
                  </a>
                )}
              </div>

              <div className="rounded-xl bg-slate-950/55 px-4 py-3 text-xs leading-relaxed text-slate-200 space-y-1">
                {mode === 'tel' ? (
                  <p className="font-mono text-sky-200" dir="ltr">
                    {payload}
                  </p>
                ) : (
                  organizedLines.map((line, idx) => (
                    <p
                      key={`${line}-${idx}`}
                      className={
                        idx === 0
                          ? 'font-display font-bold text-amber-200'
                          : 'text-slate-200'
                      }
                    >
                      {line}
                    </p>
                  ))
                )}
              </div>
            </div>
          )}
        </section>

        {/* Live Windshield Sticker Preview & Download Column */}
        <aside className="space-y-4 lg:col-span-5 lg:sticky lg:top-[76px] print:w-full print:static">
          <div className="glass-surface rounded-2xl p-5 sm:p-6 print:border-0 print:bg-transparent print:p-0 print:shadow-none">
            <div className="flex items-center justify-between gap-2 mb-4 print:hidden">
              <div className="flex items-center gap-2">
                <Car className="h-4 w-4 text-blue-300" />
                <h2 className="font-display text-sm font-bold text-white">
                  معاينة ملصق السيارة
                </h2>
              </div>
              <span className="text-[11px] text-slate-400">
                دقة عالية PNG
              </span>
            </div>

            {canGenerate && stickerDataUrl ? (
              <div className="car-qr-print-area flex flex-col items-center">
                <img
                  src={stickerDataUrl}
                  alt={form.caption.trim() || DEFAULT_CAR_CAPTION}
                  className={`w-full max-w-[360px] rounded-2xl object-contain shadow-[0_24px_54px_-16px_rgba(0,0,0,0.7)] transition-opacity duration-150 ${printWidthClass} print:max-w-none print:shadow-none print:rounded-none print:border print:border-dashed print:border-slate-400 print:p-[1.5mm] ${
                    rendering ? 'opacity-75' : 'opacity-100'
                  }`}
                />
              </div>
            ) : (
              <div className="flex aspect-[4/5] w-full max-w-[360px] mx-auto flex-col items-center justify-center rounded-2xl border border-dashed border-white/20 bg-slate-950/45 p-6 text-center print:hidden">
                <QrCode className="h-14 w-14 text-slate-500" />
                <p className="mt-4 font-display text-sm font-bold text-white">
                  {rendering
                    ? 'جارٍ تجهيز الباركود...'
                    : 'أدخل بيانات السيارة لإنشاء الباركود'}
                </p>
                <p className="mt-1.5 max-w-[240px] text-xs leading-relaxed text-slate-400">
                  {mode === 'tel'
                    ? 'في وضع الاتصال المباشر، أدخل رقم الموبايل لتوليد الرمز فوراً.'
                    : 'أدخل اسم صاحب السيارة ورقم الموبايل وسيظهر الملصق الجاهز فوراً.'}
                </p>
                <p className="mt-4 text-xs font-semibold text-amber-200/90">
                  {form.caption.trim() || DEFAULT_CAR_CAPTION}
                </p>
                <button
                  type="button"
                  onClick={handleFillSample}
                  className="btn-glass-secondary mt-5 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-xs font-medium text-white hover:bg-white/18 cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5 text-amber-200" />
                  <span>تجربة بمثال جاهز</span>
                </button>
              </div>
            )}

            {renderError && (
              <p className="mt-3 text-center text-xs text-rose-300 print:hidden">
                {renderError}
              </p>
            )}

            {/* A4 Portrait Cut-and-Stick Print Sheet Options */}
            <div className="mt-5 rounded-xl border border-white/12 bg-slate-950/45 p-3.5 space-y-3 print:hidden">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                  <Scissors className="h-3.5 w-3.5 text-amber-200" />
                  <span>طباعة A4 عمودي للقص واللصق</span>
                </div>
                <span className="text-[11px] text-slate-400 tabular-nums" dir="ltr">
                  300 DPI
                </span>
              </div>

              <p className="text-[11px] leading-relaxed text-slate-300">
                5 أعمدة في صف واحد أعلى ورقة A4 عمودية — الحجم الفعلي لكل ملصق:{' '}
                <span className="font-mono font-semibold text-white tabular-nums" dir="ltr">
                  {(physicalDims.widthMm / 10).toFixed(1)} × {(physicalDims.heightMm / 10).toFixed(1)} cm
                </span>{' '}
                (الباركود الداخلي{' '}
                <span className="font-mono text-amber-200 tabular-nums" dir="ltr">
                  {(physicalDims.qrBoxMm / 10).toFixed(1)} cm
                </span>
                ) مع خطوط قص متقطعة لإعادة استخدام باقي الورقة.
              </p>

              <button
                type="button"
                onClick={handleDownloadA4}
                disabled={!canGenerate || !payload || rendering || generatingA4}
                className="btn-glass-secondary inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-amber-300/35 bg-amber-400/12 px-3.5 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-400/20 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                {downloadedA4Notice ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-300" />
                    <span>{downloadedA4Notice}</span>
                  </>
                ) : (
                  <>
                    <FileDown className="h-4 w-4 text-amber-200" />
                    <span>
                      {generatingA4
                        ? 'جارٍ تجهيز ورقة A4...'
                        : 'تحميل ورقة A4 — 5 باركودات في صف واحد (PNG)'}
                    </span>
                  </>
                )}
              </button>
            </div>

            {/* Primary Download & Secondary Actions */}
            <div className="mt-3 space-y-2.5 print:hidden">
              <button
                type="button"
                onClick={handleDownload}
                disabled={!canGenerate || !stickerDataUrl || rendering}
                className="btn-glass-primary inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_10px_28px_-8px_rgba(37,99,235,0.65)] hover:bg-blue-500 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                {downloadedNotice ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-200" />
                    <span>تم تحميل صورة الباركود</span>
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4" />
                    <span>تحميل صورة الباركود المفردة (PNG)</span>
                  </>
                )}
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handlePrint}
                  disabled={!canGenerate || !stickerDataUrl || rendering}
                  className="btn-glass-secondary inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-3 py-2 text-xs font-medium text-slate-100 hover:bg-white/15 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>طباعة مباشرة</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyPayload}
                  disabled={!canGenerate || !payload}
                  className="btn-glass-secondary inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-3 py-2 text-xs font-medium text-slate-100 hover:bg-white/15 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                >
                  {copiedPayload ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-300" />
                      <span>تم النسخ</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>نسخ البيانات</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
