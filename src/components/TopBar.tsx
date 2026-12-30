import {Menu, X} from 'lucide-react';
import {motion, useScroll, useSpring} from 'motion/react';
import {useState} from 'react';
import {
  DEFAULT_SITE_PAGES,
  type PageId,
  type SitePageConfig,
} from '../data/portfolioData';

interface TopBarProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  onPrefetch?: (page: PageId) => void;
  brandName: string;
  pages?: SitePageConfig[];
}

export function TopBar({
  activePage,
  onNavigate,
  onPrefetch,
  brandName,
  pages,
}: TopBarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const {scrollYProgress} = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 260,
    damping: 32,
    mass: 0.25,
  });

  const visiblePages = (pages && pages.length > 0 ? pages : DEFAULT_SITE_PAGES).filter(
    (p) => p.visible,
  );

  const handleSelect = (page: PageId) => {
    onNavigate(page);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 glass-nav print:hidden">
      <div className="mx-auto flex max-w-[1040px] items-center justify-between gap-4 px-4 py-2.5 sm:px-6 md:grid md:grid-cols-[auto_1fr] lg:grid-cols-[1fr_auto_1fr]">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleSelect('home')}
          className="justify-self-start font-display text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer rounded-md px-1 py-0.5 transition-colors hover:text-blue-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
        >
          {brandName}
        </button>

        {/* Zone 2: Centered visible nav links */}
        <nav
          aria-label="التنقل الرئيسي"
          className="hidden md:flex justify-self-end lg:justify-self-center flex-nowrap items-center justify-center gap-x-3 lg:gap-x-5 text-[13px] lg:text-[14px] font-medium"
        >
          {visiblePages.map((item) => {
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                onMouseEnter={() => onPrefetch?.(item.id)}
                onFocus={() => onPrefetch?.(item.id)}
                onTouchStart={() => onPrefetch?.(item.id)}
                className={`relative py-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded-sm ${
                  isActive ? 'text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                {item.navLabel}
                {isActive && (
                  <motion.span
                    layoutId="nav-active-underline"
                    transition={{duration: 0.2, ease: [0.16, 1, 0.3, 1]}}
                    className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-gradient-to-r from-blue-400 via-sky-200 to-blue-400 shadow-[0_0_10px_rgba(96,165,250,0.8)]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Mobile menu toggle */}
        <button
          type="button"
          aria-label={mobileOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((prev) => !prev)}
          className="inline-flex md:hidden h-11 w-11 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white backdrop-blur-md transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="border-t border-white/10 bg-[#080D18]/92 px-4 py-3 backdrop-blur-2xl md:hidden">
          <nav aria-label="قائمة الجوال" className="flex flex-col gap-1">
            {visiblePages.map((item) => {
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  onTouchStart={() => onPrefetch?.(item.id)}
                  className={`flex min-h-[44px] items-center justify-between rounded-lg px-3.5 text-sm font-medium whitespace-nowrap transition-colors ${
                    isActive
                      ? 'bg-blue-600/25 text-white border border-blue-400/35'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span>{item.navLabel}</span>
                  {isActive && (
                    <span className="text-xs text-blue-300">الصفحة الحالية</span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      )}

      {/* Subtle luminous scroll progress hairline */}
      <motion.div
        aria-hidden="true"
        style={{scaleX, transformOrigin: 'right'}}
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] bg-gradient-to-l from-blue-400/90 via-sky-200/85 to-amber-200/80 shadow-[0_0_10px_rgba(96,165,250,0.75)]"
      />
    </header>
  );
}
