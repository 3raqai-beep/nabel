/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {Eye, RotateCcw, Save} from 'lucide-react';
import {motion, useReducedMotion} from 'motion/react';
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {AnimatedWorkspaceBackdrop} from './components/AnimatedWorkspaceBackdrop';
import {Footer} from './components/Footer';
import {GlassCursor} from './components/GlassCursor';
import {TopBar} from './components/TopBar';
import {
  DEFAULT_SITE_CONTENT,
  DEFAULT_SITE_PAGES,
  type PageId,
  type PortfolioItem,
  type SiteContent,
} from './data/portfolioData';
import {HomePage} from './pages/HomePage';

const loadAboutPage = () => import('./pages/AboutPage');
const loadAppsPage = () => import('./pages/AppsPage');
const loadCarQrPage = () => import('./pages/CarQrPage');
const loadContactPage = () => import('./pages/ContactPage');
const loadCustomPageView = () => import('./pages/CustomPageView');
const loadDesignsPage = () => import('./pages/DesignsPage');
const loadDocumentsPage = () => import('./pages/DocumentsPage');
const loadEntertainmentPage = () => import('./pages/EntertainmentPage');
const loadSoftwarePage = () => import('./pages/SoftwarePage');
const loadProjectLightbox = () => import('./components/ProjectLightbox');
const loadHiddenAdminPanel = () => import('./components/HiddenAdminPanel');

const AboutPage = lazy(() =>
  loadAboutPage().then((m) => ({default: m.AboutPage})),
);
const AppsPage = lazy(() =>
  loadAppsPage().then((m) => ({default: m.AppsPage})),
);
const CarQrPage = lazy(() =>
  loadCarQrPage().then((m) => ({default: m.CarQrPage})),
);
const ContactPage = lazy(() =>
  loadContactPage().then((m) => ({default: m.ContactPage})),
);
const CustomPageView = lazy(() =>
  loadCustomPageView().then((m) => ({default: m.CustomPageView})),
);
const DesignsPage = lazy(() =>
  loadDesignsPage().then((m) => ({default: m.DesignsPage})),
);
const DocumentsPage = lazy(() =>
  loadDocumentsPage().then((m) => ({default: m.DocumentsPage})),
);
const EntertainmentPage = lazy(() =>
  loadEntertainmentPage().then((m) => ({default: m.EntertainmentPage})),
);
const SoftwarePage = lazy(() =>
  loadSoftwarePage().then((m) => ({default: m.SoftwarePage})),
);
const ProjectLightbox = lazy(() =>
  loadProjectLightbox().then((m) => ({default: m.ProjectLightbox})),
);
const HiddenAdminPanel = lazy(() =>
  loadHiddenAdminPanel().then((m) => ({default: m.HiddenAdminPanel})),
);

function getInitialHashPage(): PageId {
  return window.location.hash.replace('#', '').trim() || 'home';
}

function prefetchPageChunk(pageId: PageId) {
  const safePrefetch = (loader: () => Promise<unknown>) => {
    void loader().catch(() => {
      // Ignore transient prefetch errors; actual navigation handles rendering directly.
    });
  };
  switch (pageId) {
    case 'about':
      safePrefetch(loadAboutPage);
      break;
    case 'entertainment':
      safePrefetch(loadEntertainmentPage);
      break;
    case 'car-qr':
      safePrefetch(loadCarQrPage);
      break;
    case 'documents':
      safePrefetch(loadDocumentsPage);
      break;
    case 'contact':
      safePrefetch(loadContactPage);
      break;
    case 'designs':
      safePrefetch(loadDesignsPage);
      break;
    case 'software':
      safePrefetch(loadSoftwarePage);
      break;
    case 'apps':
      safePrefetch(loadAppsPage);
      break;
    case 'home':
      break;
    default:
      safePrefetch(loadCustomPageView);
      break;
  }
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

  // Warm up visible navigation chunks smoothly during browser idle time
  useEffect(() => {
    const warmUp = () => {
      visiblePages.forEach((p) => prefetchPageChunk(p.id));
    };
    const timer = window.setTimeout(warmUp, 900);
    return () => window.clearTimeout(timer);
  }, [visiblePages]);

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

  const handleNavigate = useCallback(
    (page: PageId) => {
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
      window.scrollTo({top: 0, behavior: 'auto'});
    },
    [activePage],
  );

  const handleRequestSimilarProject = useCallback(
    (projectTitle: string) => {
      setSelectedProject(null);
      setContactSubject(projectTitle);
      handleNavigate(validPageIds.includes('contact') ? 'contact' : 'home');
    },
    [handleNavigate, validPageIds],
  );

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

  const pageInitial = prefersReducedMotion
    ? {opacity: 0}
    : {opacity: 0, x: direction * -18, y: 6};

  return (
    <div className="relative flex min-h-screen supports-[min-height:100dvh]:min-h-[100dvh] flex-col overflow-x-clip text-slate-100">
      <GlassCursor />

      <AnimatedWorkspaceBackdrop
        activePage={activePage}
        backdropImage={displayContent.backdropImage}
      />

      <div className="relative z-10 flex min-h-screen flex-col">
        <TopBar
          activePage={activePage}
          onNavigate={handleNavigate}
          onPrefetch={prefetchPageChunk}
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
          <Suspense
            fallback={
              <div className="glass-surface min-h-[320px] rounded-2xl p-6" />
            }
          >
            <motion.div
              key={activePage}
              initial={pageInitial}
              animate={{opacity: 1, x: 0, y: 0}}
              transition={{duration: 0.16, ease: [0.16, 1, 0.3, 1]}}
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
              {activePage === 'car-qr' && (
                <CarQrPage content={displayContent} />
              )}
              {activePage === 'documents' && <DocumentsPage />}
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
          </Suspense>
        </main>

        <Footer
          onNavigate={handleNavigate}
          onPrefetch={prefetchPageChunk}
          brandName={displayContent.brandName}
          pages={visiblePages}
          onSecretTrigger={() => {
            setIsPreviewingDraft(false);
            setAdminOpen(true);
          }}
        />
      </div>

      {selectedProject && (
        <Suspense fallback={null}>
          <ProjectLightbox
            project={selectedProject}
            onClose={() => setSelectedProject(null)}
            onRequestProject={handleRequestSimilarProject}
          />
        </Suspense>
      )}

      {adminOpen && (
        <Suspense fallback={null}>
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
        </Suspense>
      )}
    </div>
  );
}
