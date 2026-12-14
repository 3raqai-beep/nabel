import {ExternalLink, X} from 'lucide-react';
import {useEffect, useState} from 'react';
import type {PortfolioItem} from '../data/portfolioData';
import {resolvePublicUrl, sanitizeSafeUrl} from '../utils/sanitize';

interface ProjectLightboxProps {
  project: PortfolioItem | null;
  onClose: () => void;
  onRequestProject: (projectTitle: string) => void;
}

export function ProjectLightbox({
  project,
  onClose,
  onRequestProject,
}: ProjectLightboxProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [project?.id, project?.image]);

  useEffect(() => {
    if (!project) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [project, onClose]);

  if (!project) return null;

  const safeImage = resolvePublicUrl(project.image);
  const safeLiveUrl = sanitizeSafeUrl(project.liveUrl);
  const safeRepoUrl = sanitizeSafeUrl(project.repoUrl);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lightbox-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md sm:p-6"
      onClick={onClose}
    >
      <div
        className="glass-surface relative max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl p-6 sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
              <span>{project.category}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{project.year}</span>
              <span aria-hidden="true">·</span>
              <span>{project.client}</span>
            </div>
            <h2
              id="lightbox-title"
              className="type-section-title mt-1.5 font-display font-bold text-white"
            >
              {project.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق المعاينة"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-slate-200 transition-colors hover:bg-white/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          {/* Media preview */}
          <div className="lg:col-span-6">
            <div className="flex items-center justify-center overflow-hidden rounded-xl border border-white/15 bg-slate-950/75">
              {safeImage && !imgFailed ? (
                <img
                  src={safeImage}
                  alt={project.title}
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="max-h-[70vh] w-full object-contain"
                />
              ) : (
                <ProjectVisualFallback project={project} />
              )}
            </div>
          </div>

          {/* Details */}
          <div className="flex flex-col justify-between gap-5 lg:col-span-6">
            <div className="space-y-4">
              <p className="type-body text-slate-200">
                {project.summary}
              </p>

              {project.deliverables.length > 0 && (
                <div className="border-t border-white/10 pt-4">
                  <h3 className="text-xs font-semibold text-slate-300">
                    المخرجات والحلول البرمجية
                  </h3>
                  <ul className="mt-2.5 space-y-2 text-sm text-slate-200">
                    {project.deliverables.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <span
                          aria-hidden="true"
                          className="mt-2 h-1 w-1 shrink-0 rounded-full bg-blue-400"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {project.outcome && (
                <div className="border-t border-white/10 pt-4">
                  <h3 className="text-xs font-semibold text-slate-300">النتيجة</h3>
                  <p className="mt-1.5 text-sm font-medium text-amber-200/95">
                    {project.outcome}
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-4">
              <div className="font-mono text-xs text-slate-300">
                {project.stack.join(' · ')}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {safeLiveUrl && (
                  <a
                    href={safeLiveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-glass-secondary inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/20 whitespace-nowrap shrink-0"
                  >
                    <span>معاينة الرابط</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}

                {safeRepoUrl && (
                  <a
                    href={safeRepoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-glass-secondary inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/20 whitespace-nowrap shrink-0"
                  >
                    <span>المصدر</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => onRequestProject(project.title)}
                  className="btn-glass-primary rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                >
                  اطلب مشروعاً مشابهاً
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ProjectVisualFallback({project}: {project: PortfolioItem}) {
  const accentMap = {
    blue: 'from-blue-950/80 via-slate-900/90 to-slate-950',
    amber: 'from-amber-950/55 via-slate-900/90 to-slate-950',
    slate: 'from-slate-800/80 via-slate-900/90 to-slate-950',
  };

  return (
    <div
      className={`relative flex aspect-[4/3] w-full flex-col justify-between overflow-hidden bg-gradient-to-br ${accentMap[project.accentTone]} p-6`}
    >
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
        viewBox="0 0 400 300"
        fill="none"
      >
        <rect
          x="28"
          y="32"
          width="344"
          height="236"
          rx="10"
          stroke="white"
          strokeOpacity="0.35"
        />
        <line
          x1="28"
          y1="68"
          x2="372"
          y2="68"
          stroke="white"
          strokeOpacity="0.25"
        />
        {project.visualType === 'mobile-ui' ? (
          <>
            <rect
              x="135"
              y="84"
              width="130"
              height="168"
              rx="14"
              stroke="white"
              strokeOpacity="0.45"
            />
            <line
              x1="158"
              y1="118"
              x2="242"
              y2="118"
              stroke="white"
              strokeOpacity="0.35"
            />
            <rect
              x="155"
              y="138"
              width="90"
              height="48"
              rx="6"
              stroke="white"
              strokeOpacity="0.25"
            />
          </>
        ) : project.visualType === 'architecture' ? (
          <>
            <rect
              x="52"
              y="92"
              width="120"
              height="145"
              rx="6"
              stroke="white"
              strokeOpacity="0.35"
            />
            <rect
              x="192"
              y="92"
              width="156"
              height="66"
              rx="6"
              stroke="white"
              strokeOpacity="0.35"
            />
            <rect
              x="192"
              y="172"
              width="156"
              height="65"
              rx="6"
              stroke="white"
              strokeOpacity="0.25"
            />
          </>
        ) : (
          <>
            <rect
              x="52"
              y="90"
              width="92"
              height="150"
              rx="6"
              stroke="white"
              strokeOpacity="0.35"
            />
            <rect
              x="162"
              y="90"
              width="186"
              height="90"
              rx="6"
              stroke="white"
              strokeOpacity="0.35"
            />
            <line
              x1="162"
              y1="204"
              x2="310"
              y2="204"
              stroke="white"
              strokeOpacity="0.3"
            />
            <line
              x1="162"
              y1="224"
              x2="270"
              y2="224"
              stroke="white"
              strokeOpacity="0.2"
            />
          </>
        )}
      </svg>

      <div className="relative z-10 flex items-center justify-between text-xs text-slate-300">
        <span>{project.category}</span>
        <span className="font-mono tabular-nums">{project.year}</span>
      </div>

      <div className="relative z-10">
        <div className="font-display text-lg font-bold text-white">
          {project.title}
        </div>
        <div className="mt-1 text-xs text-slate-300">{project.client}</div>
      </div>
    </div>
  );
}
