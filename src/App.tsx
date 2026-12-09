/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {Eye, RotateCcw, Save} from 'lucide-react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {useEffect, useMemo, useRef, useState} from 'react';
import {AnimatedWorkspaceBackdrop} from './components/AnimatedWorkspaceBackdrop';
import {Footer} from './components/Footer';
import {GlassCursor} from './components/GlassCursor';
import {HiddenAdminPanel} from './components/HiddenAdminPanel';
import {ProjectLightbox} from './components/ProjectLightbox';
import {TopBar} from './components/TopBar';
import {
  DEFAULT_SITE_CONTENT,
  DEFAULT_SITE_PAGES,
  type PageId,
  type PortfolioItem,
  type SiteContent,
} from './data/portfolioData';
import {AboutPage} from './pages/AboutPage';
import {AppsPage} from './pages/AppsPage';
import {ContactPage} from './pages/ContactPage';
import {CustomPageView} from './pages/CustomPageView';
import {DesignsPage} from './pages/DesignsPage';
import {EntertainmentPage} from './pages/EntertainmentPage';
import {HomePage} from './pages/HomePage';
import {SoftwarePage} from './pages/SoftwarePage';

function getInitialHashPage(): PageId {
  return window.location.hash.replace('#', '').trim() || 'home';
}

export default function App() {
  const [activePage, setActivePage] = useState<PageId>(getInitialHashPage);
  const [direction, setDirection] = useState<number>(1);
  const previousPageRef = useRef<PageId>(activePage);
  const prefersReducedMotion = useReducedMotion();

  const [siteContent, setSiteContent] = useState<SiteContent>(
    DEFAULT_SITE_CONTENT,
  );
  const [draftContent, setDraftContent] = useState<SiteContent>(
    DEFAULT_SITE_CONTENT,
  );
  const [isPreviewingDraft, setIsPreviewingDraft] = useState(false);
  const [publishingPreview, setPublishingPreview] = useState(false);

  const [selectedProject, setSelectedProject] = useState<PortfolioItem | null>(
    null,
  );
  const [contactSubject, setContactSubject] = useState('');

  // Hidden owner panel state & in-memory-only session token
  const [adminOpen, setAdminOpen] = useState(false);
  const [authToken, setAuthToken] = useState<string | null>(null);

  const displayContent = isPreviewingDraft ? draftContent : siteContent;

  const visiblePages = useMemo(() => {
    const pages =
      displayContent.pages && displayContent.pages.length > 0
        ? displayContent.pages
        : DEFAULT_SITE_PAGES;
    return pages.filter((p) => p.visible);
  }, [displayContent.pages]);

  const validPageIds = useMemo(
    () => visiblePages.map((p) => p.id),
    [visiblePages],
  );
  const validPageIdsRef = useRef<string[]>(validPageIds);
  validPageIdsRef.current = validPageIds;

  useEffect(() => {
    const loadPersistedContent = async () => {
      const tryFetchJson = async (url: string): Promise<SiteContent | null> => {
        try {
          const res = await fetch(url, {cache: 'no-store'});
          if (!res.ok) return null;
          const ct = res.headers.get('content-type') || '';
          if (!ct.includes('application/json') && !url.endsWith('.json')) {
            return null;
          }
          const data = (await res.json()) as SiteContent;
          if (data && data.home && Array.isArray(data.projects)) {
            return data;
          }
          return null;
        } catch {
          return null;
        }
      };

      const apiData = await tryFetchJson('/api/content');
      if (apiData) {
        setSiteContent(apiData);
        setDraftContent(apiData);
        return;
      }

      const baseUrl = import.meta.env.BASE_URL || '/';
      const staticData = await tryFetchJson(
        `${baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`}data/cms-content.json`,
      );
      if (staticData) {
        setSiteContent(staticData);
        setDraftContent(staticData);
      }
    };
    void loadPersistedContent();
  }, []);

  // Ensure activePage always stays on an existing/visible page
  useEffect(() => {
    if (!validPageIds.includes(activePage)) {
      previousPageRef.current = 'home';
      setActivePage('home');
      if (window.location.hash !== '#home') {
        window.history.replaceState(null, '', '#home');
      }
    }
  }, [activePage, validPageIds]);

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace('#', '').trim();
      const allowed = validPageIdsRef.current;
      if (allowed.includes(hash)) {
        const prevIdx = allowed.indexOf(previousPageRef.current);
        const nextIdx = allowed.indexOf(hash);
        setDirection(nextIdx >= prevIdx ? 1 : -1);
        previousPageRef.current = hash;
        setActivePage(hash);
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Secret triggers to toggle hidden owner control panel:
  // F9, Ctrl+Shift+X, Ctrl+Shift+E, Alt+Shift+N, or 5 rapid clicks on footer copyright
  useEffect(() => {
    const handleSecretShortcut = (event: KeyboardEvent) => {
      const isF9 = event.key === 'F9' || event.code === 'F9';
      const isCtrlShiftX =
        (event.ctrlKey || event.metaKey) &&
        event.shiftKey &&
        event.code === 'KeyX';
      const isAltShiftN =
        event.altKey && event.shiftKey && event.code === 'KeyN';
      const isCtrlShiftE =
        (event.ctrlKey || event.metaKey) &&
        event.shiftKey &&
        event.code === 'KeyE';

      if (isF9 || isCtrlShiftX || isAltShiftN || isCtrlShiftE) {
        event.preventDefault();
        setIsPreviewingDraft(false);
        setAdminOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleSecretShortcut);
    return () => window.removeEventListener('keydown', handleSecretShortcut);
  }, []);

  const handleNavigate = (page: PageId) => {
    const targetPage = validPageIdsRef.current.includes(page) ? page : 'home';
    if (targetPage !== 'contact') {
      setContactSubject('');
    }
    if (targetPage !== activePage) {
      const prevIdx = validPageIdsRef.current.indexOf(activePage);
      const nextIdx = validPageIdsRef.current.indexOf(targetPage);
      setDirection(nextIdx >= prevIdx ? 1 : -1);
      previousPageRef.current = targetPage;
      setActivePage(targetPage);
    }
    if (window.location.hash !== `#${targetPage}`) {
      window.history.pushState(null, '', `#${targetPage}`);
    }
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  const handleRequestSimilarProject = (projectTitle: string) => {
    setSelectedProject(null);
    setContactSubject(projectTitle);
    handleNavigate(validPageIds.includes('contact') ? 'contact' : 'home');
  };

  const handlePublishFromPreviewBar = async () => {
    if (!authToken) return;
    setPublishingPreview(true);
    try {
      const res = await fetch('/api/admin/content', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(draftContent),
      });
      if (res.status === 401) {
        setAuthToken(null);
        setIsPreviewingDraft(false);
        setAdminOpen(true);
        return;
      }
      if (res.ok) {
        const saved = (await res.json()) as SiteContent;
        setSiteContent(saved);
        setDraftContent(saved);
        setIsPreviewingDraft(false);
      }
    } finally {
      setPublishingPreview(false);
    }
  };

  const activeCustomPage = (displayContent.customPages || []).find(
    (cp) => cp.id === activePage,
  );

  const pageVariants = prefersReducedMotion
    ? {
        initial: {opacity: 0},
        animate: {opacity: 1},
        exit: {opacity: 0},
      }
    : {
        initial: (dir: number) => ({
          opacity: 0,
          x: dir * -44,
          y: 10,
          scale: 0.985,
          filter: 'blur(8px)',
        }),
        animate: {
          opacity: 1,
          x: 0,
          y: 0,
          scale: 1,
          filter: 'blur(0px)',
        },
        exit: (dir: number) => ({
          opacity: 0,
          x: dir * 38,
          y: -8,
          scale: 0.99,
          filter: 'blur(6px)',
        }),
      };

  return (
    <div className="relative flex min-h-screen flex-col text-slate-100">
      <GlassCursor />

      <AnimatedWorkspaceBackdrop
        activePage={activePage}
        backdropImage={displayContent.backdropImage}
      />

      <div className="relative z-10 flex min-h-screen flex-col">
        {/* Luminous glass transition flash line at top of viewport on page change */}
        {!prefersReducedMotion && (
          <motion.div
            key={`flash-${activePage}`}
            aria-hidden="true"
            initial={{scaleX: 0, opacity: 0.95}}
            animate={{scaleX: 1, opacity: 0}}
            transition={{duration: 0.65, ease: [0.16, 1, 0.3, 1]}}
            style={{originX: direction > 0 ? 1 : 0}}
            className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2px] bg-gradient-to-r from-blue-400 via-white to-amber-200 shadow-[0_0_16px_rgba(96,165,250,0.9)]"
          />
        )}

        <TopBar
          activePage={activePage}
          onNavigate={handleNavigate}
          brandName={displayContent.brandName}
          pages={visiblePages}
        />

        {/* Pre-Publish Full-Site Preview Banner (visible only to owner while previewing) */}
        {isPreviewingDraft && (
          <div className="sticky top-[53px] z-30 border-b border-amber-300/30 bg-amber-950/75 px-4 py-2 backdrop-blur-xl">
            <div className="mx-auto flex max-w-[1040px] flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
              <Eye className="h-4 w-4 shrink-0" />
              <span>
                وضع المعاينة الحية قبل النشر — التعديلات الظاهرة الآن خاصة بك ولم تُنشر بعد
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsPreviewingDraft(false);
                  setAdminOpen(true);
                }}
                className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20 cursor-pointer"
              >
                العودة للوحة التعديل
              </button>
              <button
                type="button"
                onClick={handlePublishFromPreviewBar}
                disabled={publishingPreview}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" />
                <span>
                  {publishingPreview ? 'جارٍ النشر...' : 'نشر وحفظ التعديلات'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraftContent(siteContent);
                  setIsPreviewingDraft(false);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-400/30 bg-rose-500/15 px-3 py-1.5 text-xs text-rose-200 hover:bg-rose-500/25 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>إلغاء المسودة</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-[1040px] flex-1 px-4 py-5 sm:px-6 sm:py-6 lg:py-7">
        <AnimatePresence mode="wait" custom={direction}>
          <motion.div
            key={activePage}
            custom={direction}
            variants={pageVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            transition={{duration: 0.38, ease: [0.16, 1, 0.3, 1]}}
            className="will-change-transform"
          >
            {activePage === 'home' && (
              <HomePage content={displayContent} onNavigate={handleNavigate} />
            )}
            {activePage === 'designs' && (
              <DesignsPage
                content={displayContent}
                onSelectProject={setSelectedProject}
              />
            )}
            {activePage === 'software' && (
              <SoftwarePage
                content={displayContent}
                onSelectProject={setSelectedProject}
              />
            )}
            {activePage === 'apps' && (
              <AppsPage
                content={displayContent}
                onSelectProject={setSelectedProject}
              />
            )}
            {activePage === 'about' && (
              <AboutPage content={displayContent} onNavigate={handleNavigate} />
            )}
            {activePage === 'entertainment' && (
              <EntertainmentPage content={displayContent} />
            )}
            {activePage === 'contact' && (
              <ContactPage
                content={displayContent}
                initialSubject={contactSubject}
              />
            )}
            {activeCustomPage && (
              <CustomPageView
                page={activeCustomPage}
                content={displayContent}
                onSelectProject={setSelectedProject}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <Footer
        onNavigate={handleNavigate}
        brandName={displayContent.brandName}
        pages={visiblePages}
        onSecretTrigger={() => {
          setIsPreviewingDraft(false);
          setAdminOpen(true);
        }}
      />
      </div>

      <ProjectLightbox
        project={selectedProject}
        onClose={() => setSelectedProject(null)}
        onRequestProject={handleRequestSimilarProject}
      />

      <HiddenAdminPanel
        isOpen={adminOpen}
        onClose={() => setAdminOpen(false)}
        content={siteContent}
        draft={draftContent}
        onDraftChange={setDraftContent}
        onContentSaved={(saved) => {
          setSiteContent(saved);
          setDraftContent(saved);
          setIsPreviewingDraft(false);
        }}
        onStartSitePreview={(targetPage) => {
          setAdminOpen(false);
          setIsPreviewingDraft(true);
          if (targetPage) {
            previousPageRef.current = targetPage;
            setActivePage(targetPage);
            if (window.location.hash !== `#${targetPage}`) {
              window.history.pushState(null, '', `#${targetPage}`);
            }
          }
        }}
        activeSitePage={activePage}
        onNavigateSitePage={handleNavigate}
        authToken={authToken}
        onAuthTokenChange={setAuthToken}
      />
    </div>
  );
}
