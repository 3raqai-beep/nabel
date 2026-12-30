import {useRef} from 'react';
import {
  DEFAULT_SITE_PAGES,
  type PageId,
  type SitePageConfig,
} from '../data/portfolioData';

interface FooterProps {
  onNavigate: (page: PageId) => void;
  onPrefetch?: (page: PageId) => void;
  brandName: string;
  pages?: SitePageConfig[];
  onSecretTrigger?: () => void;
}

export function Footer({
  onNavigate,
  onPrefetch,
  brandName,
  pages,
  onSecretTrigger,
}: FooterProps) {
  const tapTimestamps = useRef<number[]>([]);
  const visiblePages = (pages && pages.length > 0 ? pages : DEFAULT_SITE_PAGES).filter(
    (p) => p.visible,
  );

  const handleCopyrightTap = () => {
    if (!onSecretTrigger) return;
    const now = Date.now();
    const recent = tapTimestamps.current.filter((t) => now - t < 2500);
    recent.push(now);
    tapTimestamps.current = recent;

    if (recent.length >= 5) {
      tapTimestamps.current = [];
      onSecretTrigger();
    }
  };

  return (
    <footer className="mt-8 border-t border-white/10 bg-slate-950/45 backdrop-blur-lg">
      <div className="mx-auto flex max-w-[1040px] flex-col items-center justify-between gap-3 px-4 py-4 text-xs text-slate-400 sm:flex-row sm:px-6">
        <div onClick={handleCopyrightTap} className="select-none">
          © 2026 {brandName} · جميع الحقوق محفوظة
        </div>

        <nav
          aria-label="روابط التذييل"
          className="flex flex-wrap items-center justify-center gap-5"
        >
          {visiblePages.map((link) => (
            <button
              key={link.id}
              type="button"
              onClick={() => onNavigate(link.id)}
              onMouseEnter={() => onPrefetch?.(link.id)}
              onTouchStart={() => onPrefetch?.(link.id)}
              className="whitespace-nowrap cursor-pointer text-slate-300 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded-sm"
            >
              {link.navLabel}
            </button>
          ))}
        </nav>
      </div>
    </footer>
  );
}
