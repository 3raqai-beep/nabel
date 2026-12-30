import {ExternalLink} from 'lucide-react';
import {PortraitFrame} from '../components/PortraitFrame';
import type {PageId, SiteContent} from '../data/portfolioData';
import {sanitizeSafeUrl} from '../utils/sanitize';

interface AboutPageProps {
  content: SiteContent;
  onNavigate: (page: PageId) => void;
}

export function AboutPage({content, onNavigate}: AboutPageProps) {
  return (
    <div className="space-y-6">
      {/* Profile Hero Card */}
      <section className="glass-surface rounded-2xl p-4 sm:p-6">
        <div className="grid items-stretch gap-5 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <PortraitFrame
              variant="hero"
              compactFrame
              portraitImage={content.portraitImage}
              brandName={content.brandName}
              roleLabel={content.about.role}
            />
          </div>

          <div className="flex flex-col justify-between gap-4 lg:col-span-8">
            <div className="space-y-2.5">
              <p className="text-[11px] font-medium text-blue-300">
                {content.about.kicker}
              </p>
              <h1 className="type-page-title font-display font-bold text-white [text-wrap:balance]">
                {content.about.title}
              </h1>

              <div className="type-lead space-y-2.5 pt-1 text-slate-200">
                {content.about.bioParagraphs.map((paragraph, idx) => (
                  <p key={idx}>{paragraph}</p>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5">
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
                <span>{content.about.location}</span>
                {content.contact.socialLinks.map((lnk) => {
                  const safeUrl = sanitizeSafeUrl(lnk.url);
                  if (!safeUrl) return null;
                  return (
                    <a
                      key={lnk.id}
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-blue-300 hover:text-white transition-colors"
                    >
                      <span>{lnk.label}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => onNavigate('contact')}
                className="btn-glass-primary rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-500 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
              >
                ناقش مشروعك مع {content.brandName}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Experience Timeline & Capabilities Split */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Timeline */}
        <section className="glass-card rounded-2xl p-4 sm:p-5 lg:col-span-5">
          <p className="text-[11px] font-medium text-amber-200/90">المسار المهني</p>
          <h2 className="type-section-title mt-0.5 font-display font-bold text-white">
            محطات الخبرة البرمجية
          </h2>

          <div className="mt-4 divide-y divide-white/10">
            {content.about.timeline.map((item, idx) => (
              <div
                key={`${item.period}-${idx}`}
                className="py-3 first:pt-0 last:pb-0"
              >
                <div className="font-mono text-xs text-blue-300 tabular-nums">
                  {item.period}
                </div>
                <h3 className="type-card-title mt-0.5 font-display font-bold text-white">
                  {item.title}
                </h3>
                <p className="type-body mt-0.5 text-slate-300">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Technical Capabilities Matrix */}
        <section className="glass-card rounded-2xl p-4 sm:p-5 lg:col-span-7">
          <p className="text-[11px] font-medium text-blue-300">الأدوات والتقنيات</p>
          <h2 className="type-section-title mt-0.5 font-display font-bold text-white">
            المهارات والمنظومة التقنية
          </h2>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {content.about.capabilities.map((group, idx) => (
              <div
                key={`${group.area}-${idx}`}
                className="border-t border-white/10 pt-4"
              >
                <h3 className="font-display text-base font-semibold text-white">
                  {group.area}
                </h3>
                <ul className="mt-3 space-y-1.5 text-sm text-slate-300">
                  {group.items.map((tech) => (
                    <li key={tech} className="font-mono text-xs sm:text-sm">
                      {tech}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
