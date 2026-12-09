import {ArrowUpLeft} from 'lucide-react';
import {useMemo, useState} from 'react';
import type {
  CustomPageData,
  PortfolioItem,
  SiteContent,
} from '../types/cms';
import {resolvePublicUrl} from '../utils/sanitize';
import {ProjectVisualFallback} from '../components/ProjectLightbox';

interface CustomPageViewProps {
  page: CustomPageData;
  content: SiteContent;
  onSelectProject: (item: PortfolioItem) => void;
}

export function CustomPageView({
  page,
  content,
  onSelectProject,
}: CustomPageViewProps) {
  const items = useMemo(
    () => content.projects.filter((p) => p.section === page.id),
    [content.projects, page.id],
  );

  const categories = useMemo(() => {
    const unique = Array.from(new Set(items.map((item) => item.category)));
    return ['الكل', ...unique];
  }, [items]);

  const [activeCategory, setActiveCategory] = useState('الكل');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [failedCoverUrl, setFailedCoverUrl] = useState<string>('');

  const filteredItems = useMemo(() => {
    if (activeCategory === 'الكل') return items;
    return items.filter((item) => item.category === activeCategory);
  }, [activeCategory, items]);

  const safeCover = resolvePublicUrl(page.coverImage);
  const showCover = Boolean(safeCover) && failedCoverUrl !== safeCover;
  const paragraphs = (page.bodyText || '')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <section className="space-y-5">
      {/* Page Header & Optional Cover Image */}
      <div className="glass-surface rounded-2xl p-4 sm:p-6">
        <div
          className={`grid items-center gap-4 ${
            showCover ? 'lg:grid-cols-12' : ''
          }`}
        >
          <div className={showCover ? 'space-y-1.5 lg:col-span-7' : 'max-w-3xl space-y-1.5'}>
            <p className="text-xs font-medium text-blue-300">{page.kicker}</p>
            <h1 className="type-page-title font-display font-bold tracking-tight text-white [text-wrap:balance]">
              {page.title}
            </h1>
            {page.description && (
              <p className="type-body text-slate-300">{page.description}</p>
            )}
          </div>

          {showCover && (
            <div className="lg:col-span-5">
              <div className="flex w-full items-center justify-center overflow-hidden rounded-xl border border-white/15 bg-slate-950/60">
                <img
                  src={safeCover}
                  alt={page.title}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setFailedCoverUrl(safeCover)}
                  className="block max-h-[340px] w-full object-contain"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Optional Body Article / Details */}
      {paragraphs.length > 0 && (
        <article className="glass-card rounded-2xl p-4 sm:p-6">
          <div className="type-lead space-y-3 text-slate-200">
            {paragraphs.map((para, idx) => (
              <p key={idx} className="whitespace-pre-line">
                {para}
              </p>
            ))}
          </div>
        </article>
      )}

      {/* Associated Topics / Showcase Cards */}
      {items.length > 0 ? (
        <div className="space-y-4">
          {categories.length > 2 && (
            <div
              role="tablist"
              aria-label="تصفية المواضيع"
              className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-white/15 bg-slate-950/60 p-1.5 backdrop-blur-md"
            >
              {categories.map((cat) => {
                const selected = activeCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveCategory(cat)}
                    className={`rounded-lg px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-all duration-150 ${
                      selected
                        ? 'btn-glass-primary bg-blue-600 text-white shadow-[0_0_20px_rgba(59,130,246,0.45)]'
                        : 'btn-glass-secondary text-slate-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredItems.map((item) => {
              const isFeatured =
                Boolean(item.featured) && activeCategory === 'الكل';
              const safeImg = resolvePublicUrl(item.image);
              const imgKey = `${item.id}:${safeImg}`;
              const showImage = Boolean(safeImg) && !failedImages[imgKey];

              return (
                <article
                  key={item.id}
                  className={`glass-card group flex flex-col overflow-hidden rounded-2xl ${
                    isFeatured ? 'md:col-span-2 lg:col-span-2' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectProject(item)}
                    className="flex h-full w-full flex-col text-right cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                  >
                    <div
                      className={`relative flex w-full items-center justify-center overflow-hidden border-b border-white/10 bg-slate-950/60 ${
                        showImage
                          ? ''
                          : isFeatured
                            ? 'aspect-[16/9]'
                            : 'aspect-[4/3]'
                      }`}
                    >
                      {showImage ? (
                        <img
                          src={safeImg}
                          alt={item.title}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((prev) => ({
                              ...prev,
                              [imgKey]: true,
                            }))
                          }
                          className="block max-h-[380px] w-full object-contain transition-transform duration-500 ease-out group-hover:scale-[1.02]"
                        />
                      ) : (
                        <ProjectVisualFallback project={item} />
                      )}

                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/45 via-transparent to-transparent"
                      />
                    </div>

                    <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                          <span>{item.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{item.year}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.client}</span>
                        </div>

                        <h2 className="type-card-title font-display font-bold text-white transition-colors group-hover:text-blue-300">
                          {item.title}
                        </h2>

                        <p className="type-body text-slate-300">
                          {item.subtitle}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-3 text-xs">
                        <span className="truncate font-mono text-slate-400">
                          {item.stack.slice(0, 3).join(' · ')}
                        </span>
                        <span className="inline-flex items-center gap-1 font-medium text-blue-300 whitespace-nowrap shrink-0">
                          عرض التفاصيل
                          <ArrowUpLeft className="h-3.5 w-3.5 transition-transform duration-150 group-hover:-translate-x-0.5 group-hover:-translate-y-0.5" />
                        </span>
                      </div>
                    </div>
                  </button>
                </article>
              );
            })}
          </div>
        </div>
      ) : (
        paragraphs.length === 0 && (
          <div className="glass-card rounded-2xl p-7 text-center text-sm text-slate-300">
            لا توجد مواضيع مضافة في هذه الصفحة حالياً.
          </div>
        )
      )}
    </section>
  );
}
