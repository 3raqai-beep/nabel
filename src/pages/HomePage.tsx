import {ArrowUpLeft, Code2, Layers, Smartphone} from 'lucide-react';
import {PortraitFrame} from '../components/PortraitFrame';
import {
  DEFAULT_SITE_PAGES,
  type PageId,
  type SiteContent,
} from '../data/portfolioData';

interface HomePageProps {
  content: SiteContent;
  onNavigate: (page: PageId) => void;
}

const TOPIC_ICON_MAP = {
  designs: Layers,
  software: Code2,
  apps: Smartphone,
} as const;

const FALLBACK_TOPICS = [
  {
    id: 'designs' as const,
    title: 'التصاميم والواجهات',
    subtitle: 'أنظمة تصميم معمارية، هويات رقمية، وتجارب مستخدم عربية متزنة.',
    meta: 'Figma · Design Systems · UI/UX',
  },
  {
    id: 'software' as const,
    title: 'البرامج والأنظمة',
    subtitle: 'برامج سطح مكتب ومنصات ويب مؤسسية للمحاسبة وإدارة الموارد.',
    meta: 'TypeScript · Electron · PostgreSQL',
  },
  {
    id: 'apps' as const,
    title: 'تطبيقات الهواتف',
    subtitle: 'تطبيقات iOS و Android سريعة الاستجابة بواجهات زجاجية عصرية.',
    meta: 'React Native · Flutter · Offline Sync',
  },
];

export function HomePage({content, onNavigate}: HomePageProps) {
  const configuredPages =
    content.pages && content.pages.length > 0
      ? content.pages
      : DEFAULT_SITE_PAGES;
  const visiblePageIds = new Set(
    configuredPages.filter((p) => p.visible).map((p) => p.id),
  );
  const showcaseTarget = visiblePageIds.has('software')
    ? 'software'
    : visiblePageIds.has('designs')
      ? 'designs'
      : visiblePageIds.has('apps')
        ? 'apps'
        : configuredPages.find(
            (p) =>
              p.visible &&
              p.id !== 'home' &&
              p.id !== 'about' &&
              p.id !== 'entertainment' &&
              p.id !== 'contact',
          )?.id;
  const hasAbout = visiblePageIds.has('about');
  const hasContact = visiblePageIds.has('contact');
  const primaryTarget = showcaseTarget || (hasContact ? 'contact' : undefined);
  const primaryLabel = showcaseTarget
    ? content.home.primaryCta
    : 'تواصل معي الآن';

  const rawTopics =
    content.home.topics && content.home.topics.length > 0
      ? content.home.topics
      : FALLBACK_TOPICS;
  const visibleTopics = rawTopics.filter((t) => visiblePageIds.has(t.id));

  return (
    <div className="space-y-6">
      {/* Split-Screen Hero inside Frosted Glass Canvas */}
      <section className="glass-surface rounded-2xl p-4 sm:p-6">
        <div className="grid items-center gap-5 lg:grid-cols-12 lg:gap-6">
          {/* Typographic Hierarchy Column */}
          <div className="flex flex-col justify-center space-y-2.5 lg:col-span-8">
            <p className="text-[11px] font-medium text-blue-300">
              {content.home.kicker}
            </p>

            <h1 className="type-hero font-display font-extrabold tracking-tight text-white [text-wrap:balance]">
              {content.home.headline}
            </h1>

            <p className="type-body max-w-xl text-slate-200">
              {content.home.lead}
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {primaryTarget && (
                <button
                  type="button"
                  onClick={() => onNavigate(primaryTarget)}
                  className="btn-glass-primary inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-[0_10px_30px_-8px_rgba(37,99,235,0.65)] hover:bg-blue-500 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                >
                  <span>{primaryLabel}</span>
                  <ArrowUpLeft className="h-3.5 w-3.5" />
                </button>
              )}

              {hasAbout && (
                <button
                  type="button"
                  onClick={() => onNavigate('about')}
                  className="btn-glass-secondary inline-flex items-center rounded-xl border border-white/20 bg-white/5 px-3.5 py-2 text-xs font-medium text-slate-100 backdrop-blur-md hover:bg-white/12 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                >
                  {content.home.secondaryCta}
                </button>
              )}
            </div>
          </div>

          {/* Curated Animated Brand Logo Container */}
          <div className="lg:col-span-4">
            <PortraitFrame
              variant="hero"
              compactFrame
              animatedVideo
              portraitImage={content.portraitImage}
              brandName={content.brandName}
              roleLabel="شعار المبرمج النخلة الذكية"
            />
          </div>
        </div>
      </section>

      {/* Full-width 4-Column KPI Strip below Hero Split */}
      <section
        aria-label="إحصائيات الخبرة"
        className="grid grid-cols-2 gap-3 lg:grid-cols-4"
      >
        {content.home.metrics.map((metric, idx) => (
          <div
            key={`${metric.label}-${idx}`}
            className="glass-card rounded-xl p-3.5 sm:p-4"
          >
            <div className="type-kpi font-mono font-bold text-white tabular-nums">
              {metric.value}
            </div>
            <div className="mt-1 text-[11px] leading-relaxed text-slate-300">
              {metric.label}
            </div>
          </div>
        ))}
      </section>

      {/* Marquee Editorial Ribbon Divider */}
      <div
        aria-hidden="true"
        className="overflow-hidden rounded-xl border border-white/10 bg-white/[0.04] py-2 backdrop-blur-md"
      >
        <div className="animate-marquee-rtl flex w-max gap-8 whitespace-nowrap text-[11px] font-medium text-slate-300">
          <span>{content.home.marqueeText}</span>
          <span>{content.home.marqueeText}</span>
        </div>
      </div>

      {/* 3-Column Specialty Gateway (adapts automatically if pages are removed) */}
      {visibleTopics.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium text-amber-200/90">
                مسارات العمل
              </p>
              <h2 className="type-section-title mt-0.5 font-display font-bold text-white">
                الأقسام الرئيسية للمعرض
              </h2>
            </div>
            {hasContact && (
              <button
                type="button"
                onClick={() => onNavigate('contact')}
                className="text-xs font-medium text-blue-300 transition-colors hover:text-white cursor-pointer whitespace-nowrap"
              >
                هل لديك فكرة مشروع؟ تواصل الآن
              </button>
            )}
          </div>

          <div
            className={`grid gap-4 ${
              visibleTopics.length === 1
                ? 'md:grid-cols-1'
                : visibleTopics.length === 2
                  ? 'md:grid-cols-2'
                  : 'md:grid-cols-3'
            }`}
          >
            {visibleTopics.map((card, idx) => {
              const Icon = TOPIC_ICON_MAP[card.id] || Layers;
              return (
                <button
                  key={`${card.id}-${idx}`}
                  type="button"
                  onClick={() => onNavigate(card.id)}
                  className="glass-card group flex flex-col justify-between gap-3.5 rounded-xl p-4 text-right cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-blue-300">
                        <Icon className="h-4 w-4" />
                      </div>
                      <ArrowUpLeft className="h-4 w-4 text-slate-400 transition-transform duration-150 group-hover:-translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white" />
                    </div>

                    <div>
                      <h3 className="type-card-title font-display font-bold text-white group-hover:text-blue-300 transition-colors">
                        {card.title}
                      </h3>
                      <p className="type-body mt-1 text-slate-300">
                        {card.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="border-t border-white/10 pt-2.5 font-mono text-[11px] text-slate-400">
                    {card.meta}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
