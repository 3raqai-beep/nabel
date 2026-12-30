import {
  Check,
  Copy,
  Image as ImageIcon,
  Layers,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  UserSquare2,
  X,
} from 'lucide-react';
import {useState, type ChangeEvent, type DragEvent} from 'react';
import {
  formatFileSize,
  type UploadedMediaItem,
} from '../utils/imageUpload';
import {resolvePublicUrl} from '../utils/sanitize';
import maleWorkspaceImg from '../assets/images/male_programmer_workspace_1796637800876.jpg';
import showcaseUiImg from '../assets/images/showcase_ui_designs_1796104868653.jpg';
import showcaseSoftwareImg from '../assets/images/showcase_desktop_software_1796104868582.jpg';
import showcaseAppsImg from '../assets/images/showcase_mobile_apps_1796104868891.jpg';

interface BuiltInAsset {
  label: string;
  url: string;
  previewSrc: string;
}

const BUILT_IN_ASSETS: BuiltInAsset[] = [
  {
    label: 'خلفية مكتب المبرمج (الأساسية)',
    url: '/src/assets/images/male_programmer_workspace_1796637800876.jpg',
    previewSrc: maleWorkspaceImg,
  },
  {
    label: 'الصورة الشخصية للمبرمج',
    url: '/assets/aistudio/Nabel_logo_2b3305ee.png',
    previewSrc: resolvePublicUrl('/assets/aistudio/Nabel_logo_2b3305ee.png'),
  },
  {
    label: 'عرض تصاميم الواجهات',
    url: '/src/assets/images/showcase_ui_designs_1796104868653.jpg',
    previewSrc: showcaseUiImg,
  },
  {
    label: 'عرض برامج سطح المكتب',
    url: '/src/assets/images/showcase_desktop_software_1796104868582.jpg',
    previewSrc: showcaseSoftwareImg,
  },
  {
    label: 'عرض تطبيقات الهواتف',
    url: '/src/assets/images/showcase_mobile_apps_1796104868891.jpg',
    previewSrc: showcaseAppsImg,
  },
];

interface MediaLibraryViewProps {
  uploads: UploadedMediaItem[];
  loading: boolean;
  uploadingCount: number;
  currentBackdrop: string;
  currentPortrait: string;
  onUploadFiles: (files: FileList | File[]) => Promise<void>;
  onDeleteUpload: (filename: string) => Promise<void>;
  onSetBackdrop?: (url: string) => void;
  onSetPortrait?: (url: string) => void;
  onCreateProjectWithImage?: (url: string) => void;
  onSelectUrl?: (url: string) => void;
  onClosePicker?: () => void;
}

export function MediaLibraryView({
  uploads,
  loading,
  uploadingCount,
  currentBackdrop,
  currentPortrait,
  onUploadFiles,
  onDeleteUpload,
  onSetBackdrop,
  onSetPortrait,
  onCreateProjectWithImage,
  onSelectUrl,
  onClosePicker,
}: MediaLibraryViewProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState('');
  const [confirmDeleteName, setConfirmDeleteName] = useState<string | null>(
    null,
  );
  const [brokenUrls, setBrokenUrls] = useState<Record<string, boolean>>({});

  const isPickerMode = Boolean(onSelectUrl);

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void onUploadFiles(e.dataTransfer.files);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      void onUploadFiles(files);
    }
    e.target.value = '';
  };

  const handleCopy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(url);
      setTimeout(() => setCopiedUrl(''), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  return (
    <div className="space-y-5">
      {isPickerMode && (
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <h3 className="font-display text-base font-bold text-white">
              اختيار صورة أو رفع صورة جديدة
            </h3>
            <p className="text-xs text-slate-400">
              اختر من الصور المرفوعة مسبقاً أو اسحب وأفلت صورة جديدة للرفع الفوري.
            </p>
          </div>
          {onClosePicker && (
            <button
              type="button"
              onClick={onClosePicker}
              aria-label="إغلاق مكتبة الصور"
              className="rounded-lg border border-white/15 bg-white/10 p-2 text-slate-200 hover:bg-white/20 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      {/* Drag & Drop Multi-File Upload Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
          isDragging
            ? 'border-blue-400 bg-blue-500/15'
            : 'border-white/15 bg-slate-950/45 hover:border-white/30'
        }`}
      >
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-blue-400/30 bg-blue-600/20 text-blue-300">
          <Upload className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <div className="font-display text-sm font-bold text-white">
            {uploadingCount > 0
              ? `جارٍ معالجة ورفع (${uploadingCount}) صورة...`
              : 'اسحب الصور وأفلتها هنا أو اختر من جهازك'}
          </div>
          <p className="text-xs text-slate-400">
            يدعم جميع صور الويب والهاتف (PNG، JPG، WebP، GIF، AVIF، SVG) مع ضغط تلقائي ذكي للصور الكبيرة.
          </p>
        </div>

        <label className="btn-glass-primary inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer">
          <Plus className="h-3.5 w-3.5" />
          <span>{uploadingCount > 0 ? 'جارٍ الرفع...' : 'اختيار صورة أو أكثر'}</span>
          <input
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            onChange={handleFileChange}
          />
        </label>
      </div>

      {/* Uploaded Images Gallery */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="font-display text-sm font-bold text-white">
            الصور المرفوعة على الخادم ({uploads.length})
          </h4>
          {loading && (
            <span className="text-xs text-slate-400">جارٍ التحديث...</span>
          )}
        </div>

        {uploads.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-slate-950/40 p-6 text-center text-xs text-slate-400">
            لم يتم رفع صور إضافية بعد. استخدم منطقة الرفع أعلاه لإضافة صورك الخاصة.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {uploads.map((item) => {
              const safeUrl = resolvePublicUrl(item.url);
              const isBroken = brokenUrls[item.url];
              const isBackdrop = currentBackdrop === item.url;
              const isPortrait = currentPortrait === item.url;

              return (
                <div
                  key={item.filename}
                  className="group overflow-hidden rounded-xl border border-white/12 bg-slate-950/55"
                >
                  <div className="relative flex h-44 w-full items-center justify-center overflow-hidden border-b border-white/10 bg-slate-900/90 p-2">
                    {safeUrl && !isBroken ? (
                      <img
                        src={safeUrl}
                        alt={item.filename}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setBrokenUrls((prev) => ({...prev, [item.url]: true}))
                        }
                        className="max-h-full max-w-full rounded object-contain"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-slate-500">
                        <ImageIcon className="h-5 w-5" />
                      </div>
                    )}

                    {(isBackdrop || isPortrait) && (
                      <div className="absolute top-2 right-2 flex gap-1">
                        {isBackdrop && (
                          <span className="rounded-md bg-blue-600/90 px-2 py-0.5 text-[10px] font-semibold text-white">
                            خلفية الموقع
                          </span>
                        )}
                        {isPortrait && (
                          <span className="rounded-md bg-emerald-600/90 px-2 py-0.5 text-[10px] font-semibold text-white">
                            الصورة الشخصية
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2.5 p-3">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                      <span className="truncate font-mono" dir="ltr">
                        {item.filename}
                      </span>
                      <span className="shrink-0 font-mono">
                        {formatFileSize(item.size)}
                      </span>
                    </div>

                    {isPickerMode ? (
                      <button
                        type="button"
                        onClick={() => onSelectUrl?.(item.url)}
                        className="w-full rounded-lg bg-blue-600 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
                      >
                        اختيار هذه الصورة
                      </button>
                    ) : (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {onSetBackdrop && (
                          <button
                            type="button"
                            onClick={() => onSetBackdrop(item.url)}
                            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[11px] text-slate-200 hover:bg-white/15 cursor-pointer"
                          >
                            <Layers className="h-3 w-3 text-blue-300" />
                            <span>كخلفية</span>
                          </button>
                        )}
                        {onSetPortrait && (
                          <button
                            type="button"
                            onClick={() => onSetPortrait(item.url)}
                            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[11px] text-slate-200 hover:bg-white/15 cursor-pointer"
                          >
                            <UserSquare2 className="h-3 w-3 text-emerald-300" />
                            <span>شخصية</span>
                          </button>
                        )}
                        {onCreateProjectWithImage && (
                          <button
                            type="button"
                            onClick={() => onCreateProjectWithImage(item.url)}
                            className="inline-flex items-center gap-1 rounded-lg border border-blue-400/30 bg-blue-500/15 px-2 py-1 text-[11px] text-blue-200 hover:bg-blue-500/25 cursor-pointer"
                          >
                            <Sparkles className="h-3 w-3" />
                            <span>كمشروع</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleCopy(item.url)}
                          title="نسخ مسار الصورة"
                          className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[11px] text-slate-300 hover:bg-white/15 cursor-pointer"
                        >
                          {copiedUrl === item.url ? (
                            <Check className="h-3 w-3 text-emerald-300" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </button>

                        {confirmDeleteName === item.filename ? (
                          <div className="mr-auto flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                void onDeleteUpload(item.filename);
                                setConfirmDeleteName(null);
                              }}
                              className="rounded-md bg-rose-600 px-2 py-1 text-[10px] font-semibold text-white hover:bg-rose-500 cursor-pointer"
                            >
                              تأكيد
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteName(null)}
                              className="rounded-md bg-white/10 px-2 py-1 text-[10px] text-slate-300 cursor-pointer"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteName(item.filename)}
                            aria-label={`حذف ${item.filename}`}
                            className="mr-auto rounded-lg p-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Built-in Studio Assets */}
      <div className="space-y-3 border-t border-white/10 pt-4">
        <h4 className="font-display text-sm font-bold text-white">
          صور الاستوديو الجاهزة
        </h4>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {BUILT_IN_ASSETS.map((asset) => (
            <div
              key={asset.url}
              className="overflow-hidden rounded-xl border border-white/10 bg-slate-950/50"
            >
              <div className="flex h-28 w-full items-center justify-center bg-slate-900/90 p-1.5">
                <img
                  src={asset.previewSrc}
                  alt={asset.label}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="max-h-full max-w-full rounded object-contain"
                />
              </div>
              <div className="space-y-2 p-2.5">
                <div className="truncate text-[11px] font-medium text-slate-200">
                  {asset.label}
                </div>
                {isPickerMode ? (
                  <button
                    type="button"
                    onClick={() => onSelectUrl?.(asset.url)}
                    className="w-full rounded-lg border border-blue-400/35 bg-blue-600/20 py-1 text-[11px] font-medium text-blue-200 hover:bg-blue-600/35 cursor-pointer"
                  >
                    استخدام
                  </button>
                ) : (
                  <div className="flex flex-wrap gap-1">
                    {onSetBackdrop && (
                      <button
                        type="button"
                        onClick={() => onSetBackdrop(asset.url)}
                        className="rounded-md border border-white/15 bg-white/5 px-2 py-1 text-[10px] text-slate-200 hover:bg-white/15 cursor-pointer"
                      >
                        كخلفية
                      </button>
                    )}
                    {onSetPortrait && (
                      <button
                        type="button"
                        onClick={() => onSetPortrait(asset.url)}
                        className="rounded-md border border-white/15 bg-white/5 px-2 py-1 text-[10px] text-slate-200 hover:bg-white/15 cursor-pointer"
                      >
                        شخصية
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
