import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  FilePlus2,
  FolderOpen,
  Image as ImageIcon,
  KeyRound,
  LogOut,
  Mail,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type Dispatch,
  type DragEvent,
  type FormEvent,
  type SetStateAction,
} from 'react';
import {
  DEFAULT_SITE_CONTENT,
  DEFAULT_SITE_PAGES,
} from '../data/portfolioData';
import type {
  ContactMessage,
  CustomPageData,
  PageId,
  PortfolioItem,
  SiteContent,
  SitePageConfig,
} from '../types/cms';
import {
  formatFileSize,
  UploadUnauthorizedError,
  uploadImageToServer,
  type UploadedMediaItem,
} from '../utils/imageUpload';
import {resolvePublicUrl} from '../utils/sanitize';
import {AdminAuthGate} from './AdminAuthGate';
import {MediaLibraryView} from './MediaLibraryView';

interface HiddenAdminPanelProps {
  isOpen: boolean;
  onClose: () => void;
  content: SiteContent;
  draft: SiteContent;
  onDraftChange: Dispatch<SetStateAction<SiteContent>>;
  onContentSaved: (updated: SiteContent) => void;
  onStartSitePreview: (targetPage?: PageId) => void;
  activeSitePage: PageId;
  onNavigateSitePage: (page: PageId) => void;
  authToken: string | null;
  onAuthTokenChange: (token: string | null) => void;
}

type PanelSection = 'page' | 'media' | 'messages' | 'security';

export function HiddenAdminPanel({
  isOpen,
  onClose,
  content,
  draft,
  onDraftChange,
  onContentSaved,
  onStartSitePreview,
  activeSitePage,
  authToken,
  onAuthTokenChange,
}: HiddenAdminPanelProps) {
  const [authMode, setAuthMode] = useState<
    'loading' | 'env' | 'claimed' | 'unclaimed'
  >('loading');
  const [emergencyMode, setEmergencyMode] = useState<
    'env' | 'stored' | 'unconfigured'
  >('unconfigured');
  const [isRecoverySession, setIsRecoverySession] = useState(false);

  const [section, setSection] = useState<PanelSection>('page');
  const [selectedPage, setSelectedPage] = useState<PageId>(activeSitePage);

  // Simple inline Add Page state
  const [addingPage, setAddingPage] = useState(false);
  const [newPageName, setNewPageName] = useState('');
  const [confirmRemovePageId, setConfirmRemovePageId] = useState<string | null>(
    null,
  );

  // Progressive disclosure toggles
  const [showHomeAdvanced, setShowHomeAdvanced] = useState(false);
  const [showAboutTimeline, setShowAboutTimeline] = useState(false);
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [showCardExtras, setShowCardExtras] = useState(false);

  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [uploadingTarget, setUploadingTarget] = useState<string | null>(null);

  const [uploads, setUploads] = useState<UploadedMediaItem[]>([]);
  const [loadingUploads, setLoadingUploads] = useState(false);
  const [uploadingMediaCount, setUploadingMediaCount] = useState(0);
  const [mediaPickerState, setMediaPickerState] = useState<{
    title: string;
    onPick: (url: string) => void;
  } | null>(null);

  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmNewPw, setConfirmNewPw] = useState('');
  const [showPasscodes, setShowPasscodes] = useState(false);
  const [currentPwForEmergency, setCurrentPwForEmergency] = useState('');
  const [newEmergencyPw, setNewEmergencyPw] = useState('');
  const [confirmEmergencyPw, setConfirmEmergencyPw] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const hasUnsavedChanges = useMemo(
    () => draft !== content && JSON.stringify(draft) !== JSON.stringify(content),
    [draft, content],
  );

  useEffect(() => {
    if (isOpen) {
      setSelectedPage(activeSitePage);
      setSection('page');
      setConfirmRemovePageId(null);
      setAddingPage(false);
    }
  }, [isOpen, activeSitePage]);

  useEffect(() => {
    if (!isOpen) return;
    setStatusMessage('');
    setErrorMessage('');

    const checkAuthStatus = async () => {
      try {
        const res = await fetch('/api/admin/status');
        const data = (await res.json()) as {
          mode?: 'env' | 'claimed' | 'unclaimed';
          emergencyMode?: 'env' | 'stored' | 'unconfigured';
        };
        setAuthMode(data.mode || 'claimed');
        setEmergencyMode(data.emergencyMode || 'unconfigured');

        if (authToken) {
          const sessRes = await fetch('/api/admin/session', {
            headers: {Authorization: `Bearer ${authToken}`},
          });
          if (sessRes.ok) {
            const sessData = (await sessRes.json()) as {recovery?: boolean};
            setIsRecoverySession(Boolean(sessData.recovery));
          }
        }
      } catch {
        setAuthMode('claimed');
      }
    };

    void checkAuthStatus();
  }, [isOpen, authToken]);

  const loadUploads = useCallback(async () => {
    if (!authToken) return;
    setLoadingUploads(true);
    try {
      const res = await fetch('/api/admin/uploads', {
        headers: {Authorization: `Bearer ${authToken}`},
      });
      if (res.status === 401) {
        onAuthTokenChange(null);
        return;
      }
      const data = (await res.json()) as UploadedMediaItem[];
      if (Array.isArray(data)) setUploads(data);
    } catch {
      // Ignore transient read error
    } finally {
      setLoadingUploads(false);
    }
  }, [authToken, onAuthTokenChange]);

  const loadInbox = useCallback(async () => {
    if (!authToken) return;
    setLoadingMessages(true);
    try {
      const res = await fetch('/api/admin/messages', {
        headers: {Authorization: `Bearer ${authToken}`},
      });
      if (res.status === 401) {
        onAuthTokenChange(null);
        return;
      }
      const data = (await res.json()) as ContactMessage[];
      if (Array.isArray(data)) setMessages(data);
    } catch {
      // Ignore transient read error
    } finally {
      setLoadingMessages(false);
    }
  }, [authToken, onAuthTokenChange]);

  useEffect(() => {
    if (!isOpen || !authToken) return;
    void loadUploads();
    void loadInbox();
  }, [isOpen, authToken, loadUploads, loadInbox]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (mediaPickerState) {
          setMediaPickerState(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, mediaPickerState]);

  if (!isOpen) return null;

  const setDraft = (updater: SetStateAction<SiteContent>) => {
    onDraftChange(updater);
  };

  const handleLogout = async () => {
    if (authToken) {
      try {
        await fetch('/api/admin/logout', {
          method: 'POST',
          headers: {Authorization: `Bearer ${authToken}`},
        });
      } catch {
        // Ignore network error
      }
    }
    setIsRecoverySession(false);
    onAuthTokenChange(null);
    onClose();
  };

  const handleSaveContent = async () => {
    if (!authToken) return;
    setSaving(true);
    setStatusMessage('');
    setErrorMessage('');

    try {
      const res = await fetch('/api/admin/content', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(draft),
      });
      if (res.status === 401) {
        onAuthTokenChange(null);
        setErrorMessage('انتهت الجلسة، يرجى إعادة تسجيل الدخول.');
        return;
      }
      const data = (await res.json()) as SiteContent & {error?: string};
      if (!res.ok) {
        setErrorMessage(data.error || 'تعذر حفظ التعديلات.');
      } else {
        onDraftChange(data);
        onContentSaved(data);
        setStatusMessage('تم الحفظ والنشر على الموقع.');
      }
    } catch {
      setErrorMessage('تعذر الاتصال بالخادم.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = async () => {
    if (!authToken) return;
    setSaving(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      const res = await fetch('/api/admin/content/reset', {
        method: 'POST',
        headers: {Authorization: `Bearer ${authToken}`},
      });
      if (res.status === 401) {
        onAuthTokenChange(null);
        return;
      }
      const data = (await res.json()) as SiteContent;
      if (res.ok) {
        onDraftChange(data);
        onContentSaved(data);
        setConfirmReset(false);
        setStatusMessage('تمت استعادة الإعدادات الافتراضية.');
      }
    } catch {
      setErrorMessage('تعذر استعادة الإعدادات.');
    } finally {
      setSaving(false);
    }
  };

  const uploadImageFile = async (
    file: File,
    targetKey: string,
    onSuccessUrl: (url: string) => void,
  ) => {
    if (!authToken) return;
    setUploadingTarget(targetKey);
    setErrorMessage('');
    setStatusMessage('');

    try {
      const target =
        targetKey === 'backdrop'
          ? 'backdrop'
          : targetKey === 'portrait'
            ? 'portrait'
            : 'card';
      const result = await uploadImageToServer(file, authToken, {target});
      onSuccessUrl(result.url);
      if (result.filename) {
        setUploads((prev) => [
          {
            filename: result.filename!,
            url: result.url,
            size: result.size || file.size,
            createdAt: new Date().toISOString(),
          },
          ...prev.filter((u) => u.filename !== result.filename),
        ]);
      }
      setStatusMessage(
        result.wasOptimized && result.size && result.originalSize > result.size
          ? `تم تحسين الحجم (${formatFileSize(result.originalSize)} ← ${formatFileSize(result.size)}) وإدراج الصورة.`
          : 'تم رفع الصورة وإدراجها.',
      );
    } catch (err) {
      if (err instanceof UploadUnauthorizedError) {
        onAuthTokenChange(null);
        setErrorMessage('انتهت الجلسة، يرجى إعادة الدخول.');
      } else {
        setErrorMessage(
          err instanceof Error ? err.message : 'تعذر رفع الصورة.',
        );
      }
    } finally {
      setUploadingTarget(null);
    }
  };

  const handleUploadMediaFiles = async (files: FileList | File[]) => {
    if (!authToken) return;
    const fileArr = Array.from(files).filter((f) => f.size > 0);
    if (fileArr.length === 0) return;

    setUploadingMediaCount(fileArr.length);
    setErrorMessage('');
    setStatusMessage('');

    let successCount = 0;
    let lastError = '';

    for (let i = 0; i < fileArr.length; i += 1) {
      setUploadingMediaCount(fileArr.length - i);
      try {
        const res = await uploadImageToServer(fileArr[i], authToken, {
          target: 'card',
        });
        successCount += 1;
        if (res.filename) {
          setUploads((prev) => [
            {
              filename: res.filename!,
              url: res.url,
              size: res.size || fileArr[i].size,
              createdAt: new Date().toISOString(),
            },
            ...prev.filter((u) => u.filename !== res.filename),
          ]);
        }
      } catch (err) {
        if (err instanceof UploadUnauthorizedError) {
          onAuthTokenChange(null);
          setUploadingMediaCount(0);
          return;
        }
        lastError = err instanceof Error ? err.message : 'تعذر رفع الصورة.';
      }
    }

    setUploadingMediaCount(0);
    if (successCount > 0) {
      setStatusMessage(
        successCount === 1 ? 'تم رفع الصورة.' : `تم رفع ${successCount} صور.`,
      );
    }
    if (lastError) setErrorMessage(lastError);
  };

  const handleDeleteUpload = async (filename: string) => {
    if (!authToken) return;
    try {
      const res = await fetch(
        `/api/admin/uploads/${encodeURIComponent(filename)}`,
        {
          method: 'DELETE',
          headers: {Authorization: `Bearer ${authToken}`},
        },
      );
      if (res.ok) {
        setUploads((prev) => prev.filter((u) => u.filename !== filename));
        setStatusMessage('تم حذف الصورة.');
      }
    } catch {
      setErrorMessage('تعذر حذف الصورة.');
    }
  };

  const handleFileInput = (
    e: ChangeEvent<HTMLInputElement>,
    targetKey: string,
    onSuccessUrl: (url: string) => void,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) void uploadImageFile(file, targetKey, onSuccessUrl);
  };

  // --- SIMPLE PAGE MANAGEMENT ---
  const allPages: SitePageConfig[] =
    draft.pages && draft.pages.length > 0 ? draft.pages : DEFAULT_SITE_PAGES;
  const visiblePages = allPages.filter((p) => p.visible);
  const removedBuiltinPages = allPages.filter(
    (p) => !p.visible && p.kind === 'builtin',
  );
  const customPages = draft.customPages || [];
  const currentPageConfig =
    allPages.find((p) => p.id === selectedPage) || visiblePages[0] || allPages[0];
  const selectedCustomPage = customPages.find((cp) => cp.id === selectedPage);

  const handleCreatePage = (e: FormEvent) => {
    e.preventDefault();
    const label = newPageName.trim();
    if (!label) return;
    const newId = `page-${Date.now().toString(36)}`;

    const newPageConfig: SitePageConfig = {
      id: newId,
      navLabel: label.slice(0, 40),
      kind: 'custom',
      visible: true,
    };
    const newCustomPage: CustomPageData = {
      id: newId,
      kicker: 'قسم مخصص',
      title: label,
      description: '',
      bodyText: '',
    };

    setDraft((prev) => {
      const prevPages =
        prev.pages && prev.pages.length > 0 ? prev.pages : DEFAULT_SITE_PAGES;
      return {
        ...prev,
        pages: [...prevPages, newPageConfig],
        customPages: [...(prev.customPages || []), newCustomPage],
      };
    });

    setNewPageName('');
    setAddingPage(false);
    setSection('page');
    setSelectedPage(newId);
    setEditingCardId(null);
    setStatusMessage(`تم إنشاء صفحة "${label}" — اضغط حفظ ونشر لاعتمادها.`);
  };

  const handleRemovePage = (pageId: string) => {
    if (pageId === 'home') return;
    const target = allPages.find((p) => p.id === pageId);
    if (!target) return;

    setDraft((prev) => {
      const prevPages =
        prev.pages && prev.pages.length > 0 ? prev.pages : DEFAULT_SITE_PAGES;
      if (target.kind === 'custom') {
        return {
          ...prev,
          pages: prevPages.filter((p) => p.id !== pageId),
          customPages: (prev.customPages || []).filter((cp) => cp.id !== pageId),
          projects: prev.projects.filter((pr) => pr.section !== pageId),
        };
      }
      return {
        ...prev,
        pages: prevPages.map((p) =>
          p.id === pageId ? {...p, visible: false} : p,
        ),
      };
    });

    setConfirmRemovePageId(null);
    const nextPage = visiblePages.find((p) => p.id !== pageId)?.id || 'home';
    setSelectedPage(nextPage);
    setEditingCardId(null);
    setStatusMessage(`تمت إزالة "${target.navLabel}" — اضغط حفظ ونشر للتأكيد.`);
  };

  const handleRestoreBuiltinPage = (pageId: string) => {
    setDraft((prev) => {
      const prevPages =
        prev.pages && prev.pages.length > 0 ? prev.pages : DEFAULT_SITE_PAGES;
      return {
        ...prev,
        pages: prevPages.map((p) =>
          p.id === pageId ? {...p, visible: true} : p,
        ),
      };
    });
    setSection('page');
    setSelectedPage(pageId);
    setStatusMessage('تمت استعادة الصفحة.');
  };

  const handleRenamePageNav = (pageId: string, navLabel: string) => {
    setDraft((prev) => {
      const prevPages =
        prev.pages && prev.pages.length > 0 ? prev.pages : DEFAULT_SITE_PAGES;
      return {
        ...prev,
        pages: prevPages.map((p) => (p.id === pageId ? {...p, navLabel} : p)),
      };
    });
  };

  const handleMovePageOrder = (pageId: string, dir: -1 | 1) => {
    setDraft((prev) => {
      const prevPages =
        prev.pages && prev.pages.length > 0
          ? [...prev.pages]
          : [...DEFAULT_SITE_PAGES];
      const idx = prevPages.findIndex((p) => p.id === pageId);
      if (idx === -1) return prev;
      let targetIdx = idx + dir;
      while (
        targetIdx >= 0 &&
        targetIdx < prevPages.length &&
        !prevPages[targetIdx].visible
      ) {
        targetIdx += dir;
      }
      if (targetIdx < 0 || targetIdx >= prevPages.length) return prev;
      const [moved] = prevPages.splice(idx, 1);
      prevPages.splice(targetIdx, 0, moved);
      return {...prev, pages: prevPages};
    });
  };

  const updateCustomPage = (pageId: string, patch: Partial<CustomPageData>) => {
    setDraft((prev) => ({
      ...prev,
      customPages: (prev.customPages || []).map((cp) =>
        cp.id === pageId ? {...cp, ...patch} : cp,
      ),
    }));
  };

  // --- SIMPLE CARD / ITEM MANAGEMENT INSIDE A PAGE ---
  const handleAddCard = (sectionId: string, imageUrl?: string) => {
    const newItem: PortfolioItem = {
      id: `prj-${Date.now().toString(36)}`,
      section: sectionId,
      category:
        sectionId === 'designs'
          ? 'واجهات المستخدم'
          : sectionId === 'apps'
            ? 'تطبيقات'
            : sectionId === 'software'
              ? 'برامج'
              : 'عام',
      title: 'عنصر جديد',
      subtitle: 'وصف مختصر',
      year: '2026',
      client: 'عمل خاص',
      image: imageUrl || undefined,
      visualType: imageUrl
        ? 'image'
        : sectionId === 'apps'
          ? 'mobile-ui'
          : sectionId === 'designs'
            ? 'ui-grid'
            : 'architecture',
      accentTone: 'blue',
      summary: '',
      deliverables: [],
      stack: [],
      outcome: '',
      featured: false,
    };

    setDraft((prev) => ({
      ...prev,
      projects: [newItem, ...prev.projects],
    }));
    setEditingCardId(newItem.id);
    setShowCardExtras(false);
  };

  const handleQuickImageCard = (
    e: ChangeEvent<HTMLInputElement>,
    sectionId: string,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    void uploadImageFile(file, `quick-${sectionId}`, (url) => {
      handleAddCard(sectionId, url);
    });
  };

  const updateCard = (id: string, patch: Partial<PortfolioItem>) => {
    setDraft((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => (p.id === id ? {...p, ...patch} : p)),
    }));
  };

  const deleteCard = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      projects: prev.projects.filter((p) => p.id !== id),
    }));
    if (editingCardId === id) setEditingCardId(null);
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setErrorMessage('');
    setStatusMessage('');

    if (newPw.length < 8) {
      setErrorMessage('الرمز الجديد يجب أن يكون 8 أحرف على الأقل.');
      return;
    }
    if (newPw !== confirmNewPw) {
      setErrorMessage('الرمزان غير متطابقين.');
      return;
    }

    try {
      const res = await fetch('/api/admin/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({currentPasscode: currentPw, newPasscode: newPw}),
      });
      const data = (await res.json()) as {
        token?: string;
        error?: string;
        mode?: 'env' | 'claimed' | 'unclaimed';
      };
      if (!res.ok || !data.token) {
        setErrorMessage(data.error || 'تعذر تغيير الرمز السري.');
      } else {
        onAuthTokenChange(data.token);
        setAuthMode(data.mode || 'claimed');
        setIsRecoverySession(false);
        setCurrentPw('');
        setNewPw('');
        setConfirmNewPw('');
        setStatusMessage('تم تحديث الرمز السري الرئيسي.');
      }
    } catch {
      setErrorMessage('تعذر الاتصال بالخادم.');
    }
  };

  const handleChangeEmergencyPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setErrorMessage('');
    setStatusMessage('');

    if (newEmergencyPw.length < 8) {
      setErrorMessage('رمز الطوارئ يجب أن يكون 8 أحرف على الأقل.');
      return;
    }
    if (newEmergencyPw !== confirmEmergencyPw) {
      setErrorMessage('رمزا الطوارئ غير متطابقين.');
      return;
    }

    try {
      const res = await fetch('/api/admin/change-emergency-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          currentPasscode: currentPwForEmergency,
          newEmergencyPasscode: newEmergencyPw,
        }),
      });
      const data = (await res.json()) as {ok?: boolean; error?: string};
      if (!res.ok) {
        setErrorMessage(data.error || 'تعذر تحديث رمز الطوارئ.');
      } else {
        setEmergencyMode('stored');
        setCurrentPwForEmergency('');
        setNewEmergencyPw('');
        setConfirmEmergencyPw('');
        setStatusMessage('تم تحديث رمز الطوارئ المخفي.');
      }
    } catch {
      setErrorMessage('تعذر الاتصال بالخادم.');
    }
  };

  const handleDeleteMessage = async (id: string) => {
    if (!authToken) return;
    try {
      const res = await fetch(`/api/admin/messages/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: {Authorization: `Bearer ${authToken}`},
      });
      if (res.ok) {
        setMessages((prev) => prev.filter((m) => m.id !== id));
      }
    } catch {
      // Ignore error
    }
  };

  const pageCards =
    selectedPage === 'designs' ||
    selectedPage === 'software' ||
    selectedPage === 'apps' ||
    Boolean(selectedCustomPage)
      ? draft.projects.filter((p) => p.section === selectedPage)
      : [];

  const homeTopics =
    draft.home.topics && draft.home.topics.length > 0
      ? draft.home.topics
      : DEFAULT_SITE_CONTENT.home.topics || [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="لوحة إدارة الموقع"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04070f]/92 p-2 sm:p-4"
    >
      <div className="relative flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0b1222]/98 shadow-[0_24px_80px_rgba(0,0,0,0.85)]">
        {/* Clean Minimal Top Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-blue-400" />
            <h2 className="font-display text-base font-bold text-white">
              لوحة التحكم
            </h2>
            {authToken && hasUnsavedChanges && (
              <span className="text-xs text-amber-300">· مسودة غير محفوظة</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {authToken && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    onStartSitePreview(
                      section === 'page' ? selectedPage : undefined,
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/15 cursor-pointer whitespace-nowrap"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>معاينة</span>
                </button>

                <button
                  type="button"
                  onClick={handleSaveContent}
                  disabled={saving}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold text-white cursor-pointer whitespace-nowrap transition-colors ${
                    hasUnsavedChanges
                      ? 'bg-blue-600 hover:bg-blue-500 shadow-[0_0_20px_rgba(37,99,235,0.45)]'
                      : 'bg-blue-600/80 hover:bg-blue-600'
                  } disabled:opacity-60`}
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{saving ? 'جارٍ الحفظ...' : 'حفظ ونشر'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleLogout}
                  title="تسجيل الخروج"
                  className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-white/15 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">خروج</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-300 hover:bg-white/15 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Auth Gate or Simplified 2-Zone Studio */}
        {!authToken ? (
          <AdminAuthGate
            authMode={authMode}
            emergencyMode={emergencyMode}
            onRequireSetup={() => setAuthMode('unclaimed')}
            onAuthenticated={({token, mode, recovery}) => {
              setAuthMode(mode);
              setIsRecoverySession(recovery);
              if (recovery) {
                setSection('security');
                setStatusMessage('تم الدخول برمز الطوارئ — عيّن رمزاً رئيسياً جديداً.');
              }
              onAuthTokenChange(token);
            }}
          />
        ) : (
          <div className="flex flex-1 flex-col overflow-hidden md:flex-row">
            {/* Simple Sidebar: Pages + 3 Utility Sections */}
            <aside className="flex shrink-0 flex-col border-b border-white/10 bg-slate-950/50 md:w-60 md:border-b-0 md:border-l">
              <div className="flex-1 overflow-y-auto p-3 space-y-4">
                {/* Pages List */}
                <div className="space-y-1.5">
                  <div className="px-2 text-[11px] font-medium text-slate-400">
                    صفحات الموقع
                  </div>

                  <div className="flex flex-row gap-1 overflow-x-auto pb-1 md:flex-col md:overflow-x-visible md:pb-0">
                    {visiblePages.map((pg) => {
                      const isActive =
                        section === 'page' && selectedPage === pg.id;
                      return (
                        <div
                          key={pg.id}
                          className={`group flex shrink-0 items-center justify-between gap-1 rounded-lg px-2.5 py-2 text-xs transition-colors ${
                            isActive
                              ? 'bg-blue-600 text-white'
                              : 'text-slate-300 hover:bg-white/8 hover:text-white'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setSection('page');
                              setSelectedPage(pg.id);
                              setEditingCardId(null);
                              setConfirmRemovePageId(null);
                            }}
                            className="flex-1 truncate text-right font-medium cursor-pointer"
                          >
                            {pg.navLabel}
                          </button>

                          {isActive && (
                            <div className="hidden items-center gap-0.5 md:flex">
                              <button
                                type="button"
                                onClick={() => handleMovePageOrder(pg.id, -1)}
                                title="لأعلى"
                                className="rounded p-0.5 text-white/80 hover:bg-white/20 hover:text-white cursor-pointer"
                              >
                                <ArrowUp className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMovePageOrder(pg.id, 1)}
                                title="لأسفل"
                                className="rounded p-0.5 text-white/80 hover:bg-white/20 hover:text-white cursor-pointer"
                              >
                                <ArrowDown className="h-3 w-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Quick Add Page Trigger & Inline Input */}
                  {!addingPage ? (
                    <button
                      type="button"
                      onClick={() => setAddingPage(true)}
                      className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-emerald-400/40 bg-emerald-500/10 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/20 cursor-pointer"
                    >
                      <FilePlus2 className="h-3.5 w-3.5" />
                      <span>إضافة صفحة جديدة</span>
                    </button>
                  ) : (
                    <form
                      onSubmit={handleCreatePage}
                      className="mt-1 space-y-2 rounded-xl border border-emerald-400/35 bg-slate-900/90 p-2.5"
                    >
                      <input
                        type="text"
                        autoFocus
                        value={newPageName}
                        onChange={(e) => setNewPageName(e.target.value)}
                        placeholder="اسم الصفحة (مثلاً: خدماتي)"
                        className="w-full rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-xs text-white focus:border-emerald-400 focus:outline-none"
                      />
                      <div className="flex gap-1.5">
                        <button
                          type="submit"
                          className="flex-1 rounded-lg bg-emerald-600 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                        >
                          إضافة
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAddingPage(false);
                            setNewPageName('');
                          }}
                          className="rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] text-slate-300 hover:bg-white/20 cursor-pointer"
                        >
                          إلغاء
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Restore Removed Builtin Pages */}
                  {removedBuiltinPages.length > 0 && (
                    <div className="pt-2 space-y-1">
                      <div className="px-2 text-[10px] text-slate-500">
                        استعادة صفحة محذوفة:
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {removedBuiltinPages.map((rp) => (
                          <button
                            key={rp.id}
                            type="button"
                            onClick={() => handleRestoreBuiltinPage(rp.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-slate-300 hover:bg-white/15 cursor-pointer"
                          >
                            <Plus className="h-3 w-3 text-emerald-300" />
                            <span>{rp.navLabel}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* General Tools */}
                <div className="space-y-1 border-t border-white/10 pt-3">
                  <button
                    type="button"
                    onClick={() => setSection('media')}
                    className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium cursor-pointer ${
                      section === 'media'
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-300 hover:bg-white/8 hover:text-white'
                    }`}
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    <span>مكتبة الصور ({uploads.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSection('messages')}
                    className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium cursor-pointer ${
                      section === 'messages'
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-300 hover:bg-white/8 hover:text-white'
                    }`}
                  >
                    <Mail className="h-3.5 w-3.5" />
                    <span>الرسائل ({messages.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSection('security')}
                    className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium cursor-pointer ${
                      section === 'security'
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-300 hover:bg-white/8 hover:text-white'
                    }`}
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    <span>الرمز السري والحماية</span>
                  </button>
                </div>
              </div>
            </aside>

            {/* Focused Uncluttered Main Workspace */}
            <main className="flex-1 overflow-y-auto p-4 sm:p-6">
              <div className="mx-auto max-w-2xl space-y-5">
                {/* Quiet Status / Error Banner */}
                {(statusMessage || errorMessage) && (
                  <div
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                      errorMessage
                        ? 'border-rose-400/30 bg-rose-500/10 text-rose-200'
                        : 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200'
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      {!errorMessage && <Check className="h-3.5 w-3.5" />}
                      {errorMessage || statusMessage}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setStatusMessage('');
                        setErrorMessage('');
                      }}
                      className="text-current opacity-70 hover:opacity-100 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                {/* === SECTION 1: SELECTED PAGE EDITOR === */}
                {section === 'page' && currentPageConfig && (
                  <div className="space-y-5">
                    {/* Single Clean Page Title & Remove Bar */}
                    <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/10 pb-4">
                      <div className="min-w-[180px] flex-1">
                        <SimpleInput
                          label="اسم الصفحة في القائمة"
                          value={currentPageConfig.navLabel}
                          onChange={(v) =>
                            handleRenamePageNav(currentPageConfig.id, v)
                          }
                        />
                      </div>

                      {currentPageConfig.id !== 'home' && (
                        <div>
                          {confirmRemovePageId === currentPageConfig.id ? (
                            <div className="flex items-center gap-1.5 rounded-lg border border-rose-400/40 bg-rose-500/15 px-2.5 py-1.5 text-xs">
                              <span className="text-rose-200">تأكيد الإزالة؟</span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleRemovePage(currentPageConfig.id)
                                }
                                className="rounded bg-rose-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-rose-500 cursor-pointer"
                              >
                                نعم، احذف
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmRemovePageId(null)}
                                className="rounded bg-white/10 px-2 py-1 text-[11px] text-slate-200 cursor-pointer"
                              >
                                لا
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmRemovePageId(currentPageConfig.id)
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-200 hover:bg-rose-500/20 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>إزالة الصفحة</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* HOME PAGE (SIMPLE) */}
                    {selectedPage === 'home' && (
                      <div className="space-y-5">
                        <div className="space-y-3">
                          <SimpleInput
                            label="العنوان الرئيسي"
                            value={draft.home.headline}
                            onChange={(v) =>
                              setDraft((prev) => ({
                                ...prev,
                                home: {...prev.home, headline: v},
                              }))
                            }
                          />
                          <SimpleTextarea
                            label="النص التعريفي"
                            rows={3}
                            value={draft.home.lead}
                            onChange={(v) =>
                              setDraft((prev) => ({
                                ...prev,
                                home: {...prev.home, lead: v},
                              }))
                            }
                          />
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <SimpleImageBox
                            label="الصورة الشخصية"
                            url={draft.portraitImage}
                            uploading={uploadingTarget === 'portrait'}
                            onChangeUrl={(url) =>
                              setDraft((prev) => ({...prev, portraitImage: url}))
                            }
                            onSelectFile={(e) =>
                              handleFileInput(e, 'portrait', (url) =>
                                setDraft((prev) => ({
                                  ...prev,
                                  portraitImage: url,
                                })),
                              )
                            }
                            onDropFile={(file) =>
                              void uploadImageFile(file, 'portrait', (url) =>
                                setDraft((prev) => ({
                                  ...prev,
                                  portraitImage: url,
                                })),
                              )
                            }
                            onOpenLibrary={() =>
                              setMediaPickerState({
                                title: 'اختيار الصورة الشخصية',
                                onPick: (url) =>
                                  setDraft((prev) => ({
                                    ...prev,
                                    portraitImage: url,
                                  })),
                              })
                            }
                          />

                          <SimpleImageBox
                            label="صورة الخلفية"
                            url={draft.backdropImage}
                            uploading={uploadingTarget === 'backdrop'}
                            onChangeUrl={(url) =>
                              setDraft((prev) => ({...prev, backdropImage: url}))
                            }
                            onSelectFile={(e) =>
                              handleFileInput(e, 'backdrop', (url) =>
                                setDraft((prev) => ({
                                  ...prev,
                                  backdropImage: url,
                                })),
                              )
                            }
                            onDropFile={(file) =>
                              void uploadImageFile(file, 'backdrop', (url) =>
                                setDraft((prev) => ({
                                  ...prev,
                                  backdropImage: url,
                                })),
                              )
                            }
                            onOpenLibrary={() =>
                              setMediaPickerState({
                                title: 'اختيار صورة الخلفية',
                                onPick: (url) =>
                                  setDraft((prev) => ({
                                    ...prev,
                                    backdropImage: url,
                                  })),
                              })
                            }
                          />
                        </div>

                        {/* Progressive Disclosure for Advanced Home Items */}
                        <div className="border-t border-white/10 pt-3">
                          <button
                            type="button"
                            onClick={() => setShowHomeAdvanced((v) => !v)}
                            className="flex w-full items-center justify-between py-1 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
                          >
                            <span>خيارات إضافية (الاسم، الأزرار، الأرقام، البطاقات)</span>
                            {showHomeAdvanced ? (
                              <ChevronUp className="h-4 w-4" />
                            ) : (
                              <ChevronDown className="h-4 w-4" />
                            )}
                          </button>

                          {showHomeAdvanced && (
                            <div className="mt-4 space-y-4">
                              <div className="grid gap-3 sm:grid-cols-2">
                                <SimpleInput
                                  label="اسم الموقع في الترويسة"
                                  value={draft.brandName}
                                  onChange={(v) =>
                                    setDraft((prev) => ({...prev, brandName: v}))
                                  }
                                />
                                <SimpleInput
                                  label="المسمى الفرعي"
                                  value={draft.home.kicker}
                                  onChange={(v) =>
                                    setDraft((prev) => ({
                                      ...prev,
                                      home: {...prev.home, kicker: v},
                                    }))
                                  }
                                />
                                <SimpleInput
                                  label="الزر الرئيسي"
                                  value={draft.home.primaryCta}
                                  onChange={(v) =>
                                    setDraft((prev) => ({
                                      ...prev,
                                      home: {...prev.home, primaryCta: v},
                                    }))
                                  }
                                />
                                <SimpleInput
                                  label="الزر الثانوي"
                                  value={draft.home.secondaryCta}
                                  onChange={(v) =>
                                    setDraft((prev) => ({
                                      ...prev,
                                      home: {...prev.home, secondaryCta: v},
                                    }))
                                  }
                                />
                              </div>

                              <SimpleInput
                                label="شريط النصوص المتحرك"
                                value={draft.home.marqueeText}
                                onChange={(v) =>
                                  setDraft((prev) => ({
                                    ...prev,
                                    home: {...prev.home, marqueeText: v},
                                  }))
                                }
                              />

                              <div className="grid gap-2 sm:grid-cols-2">
                                {draft.home.metrics.map((m, idx) => (
                                  <div key={idx} className="flex gap-2">
                                    <input
                                      type="text"
                                      value={m.value}
                                      onChange={(e) => {
                                        const next = [...draft.home.metrics];
                                        next[idx] = {...m, value: e.target.value};
                                        setDraft((prev) => ({
                                          ...prev,
                                          home: {...prev.home, metrics: next},
                                        }));
                                      }}
                                      className="w-20 rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-white"
                                    />
                                    <input
                                      type="text"
                                      value={m.label}
                                      onChange={(e) => {
                                        const next = [...draft.home.metrics];
                                        next[idx] = {...m, label: e.target.value};
                                        setDraft((prev) => ({
                                          ...prev,
                                          home: {...prev.home, metrics: next},
                                        }));
                                      }}
                                      className="flex-1 rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                                    />
                                  </div>
                                ))}
                              </div>

                              <div className="space-y-2">
                                <div className="text-xs text-slate-400">
                                  بطاقات التخصصات الثلاثة
                                </div>
                                {homeTopics.map((topic, idx) => (
                                  <div
                                    key={idx}
                                    className="grid gap-2 sm:grid-cols-2"
                                  >
                                    <input
                                      type="text"
                                      value={topic.title}
                                      onChange={(e) => {
                                        const next = [...homeTopics];
                                        next[idx] = {
                                          ...topic,
                                          title: e.target.value,
                                        };
                                        setDraft((prev) => ({
                                          ...prev,
                                          home: {...prev.home, topics: next},
                                        }));
                                      }}
                                      className="rounded-lg border border-white/15 bg-slate-900 px-3 py-1.5 text-xs text-white"
                                    />
                                    <input
                                      type="text"
                                      value={topic.subtitle}
                                      onChange={(e) => {
                                        const next = [...homeTopics];
                                        next[idx] = {
                                          ...topic,
                                          subtitle: e.target.value,
                                        };
                                        setDraft((prev) => ({
                                          ...prev,
                                          home: {...prev.home, topics: next},
                                        }));
                                      }}
                                      className="rounded-lg border border-white/15 bg-slate-900 px-3 py-1.5 text-xs text-slate-200"
                                    />
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* DESIGNS / SOFTWARE / APPS / CUSTOM PAGES (SIMPLE) */}
                    {(selectedPage === 'designs' ||
                      selectedPage === 'software' ||
                      selectedPage === 'apps' ||
                      Boolean(selectedCustomPage)) && (
                      <div className="space-y-5">
                        {/* Page Header & Optional Cover */}
                        {selectedCustomPage ? (
                          <div className="space-y-3">
                            <SimpleInput
                              label="عنوان الصفحة"
                              value={selectedCustomPage.title}
                              onChange={(v) =>
                                updateCustomPage(selectedCustomPage.id, {
                                  title: v,
                                })
                              }
                            />
                            <SimpleTextarea
                              label="وصف مختصر"
                              rows={2}
                              value={selectedCustomPage.description}
                              onChange={(v) =>
                                updateCustomPage(selectedCustomPage.id, {
                                  description: v,
                                })
                              }
                            />
                            <SimpleTextarea
                              label="نص الموضوع (اختياري)"
                              rows={3}
                              value={selectedCustomPage.bodyText || ''}
                              onChange={(v) =>
                                updateCustomPage(selectedCustomPage.id, {
                                  bodyText: v,
                                })
                              }
                            />
                            <SimpleImageBox
                              label="صورة الغلاف (اختياري)"
                              url={selectedCustomPage.coverImage || ''}
                              uploading={
                                uploadingTarget === `cover-${selectedCustomPage.id}`
                              }
                              onChangeUrl={(url) =>
                                updateCustomPage(selectedCustomPage.id, {
                                  coverImage: url,
                                })
                              }
                              onSelectFile={(e) =>
                                handleFileInput(
                                  e,
                                  `cover-${selectedCustomPage.id}`,
                                  (url) =>
                                    updateCustomPage(selectedCustomPage.id, {
                                      coverImage: url,
                                    }),
                                )
                              }
                              onDropFile={(file) =>
                                void uploadImageFile(
                                  file,
                                  `cover-${selectedCustomPage.id}`,
                                  (url) =>
                                    updateCustomPage(selectedCustomPage.id, {
                                      coverImage: url,
                                    }),
                                )
                              }
                              onOpenLibrary={() =>
                                setMediaPickerState({
                                  title: `صورة غلاف: ${selectedCustomPage.title}`,
                                  onPick: (url) =>
                                    updateCustomPage(selectedCustomPage.id, {
                                      coverImage: url,
                                    }),
                                })
                              }
                            />
                          </div>
                        ) : (
                          (() => {
                            const key =
                              selectedPage === 'designs'
                                ? 'designsHeader'
                                : selectedPage === 'software'
                                  ? 'softwareHeader'
                                  : 'appsHeader';
                            const hdr = draft[key];
                            return (
                              <div className="space-y-3">
                                <SimpleInput
                                  label="عنوان الصفحة"
                                  value={hdr.title}
                                  onChange={(v) =>
                                    setDraft((prev) => ({
                                      ...prev,
                                      [key]: {...prev[key], title: v},
                                    }))
                                  }
                                />
                                <SimpleTextarea
                                  label="وصف الصفحة"
                                  rows={2}
                                  value={hdr.description}
                                  onChange={(v) =>
                                    setDraft((prev) => ({
                                      ...prev,
                                      [key]: {...prev[key], description: v},
                                    }))
                                  }
                                />
                              </div>
                            );
                          })()
                        )}

                        {/* Page Cards / Images */}
                        <div className="space-y-3 border-t border-white/10 pt-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-sm font-bold text-white">
                              المحتوى والصور ({pageCards.length})
                            </span>
                            <div className="flex items-center gap-2">
                              <label className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 cursor-pointer">
                                <Upload className="h-3.5 w-3.5" />
                                <span>
                                  {uploadingTarget === `quick-${selectedPage}`
                                    ? 'جارٍ التحويل...'
                                    : 'رفع صورة مباشرة'}
                                </span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="sr-only"
                                  onChange={(e) =>
                                    handleQuickImageCard(e, selectedPage)
                                  }
                                />
                              </label>
                              <button
                                type="button"
                                onClick={() => handleAddCard(selectedPage)}
                                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
                              >
                                <Plus className="h-3.5 w-3.5" />
                                <span>إضافة بطاقة</span>
                              </button>
                            </div>
                          </div>

                          {pageCards.length === 0 ? (
                            <div className="rounded-xl border border-dashed border-white/15 py-8 text-center text-xs text-slate-400">
                              لا توجد بطاقات في هذه الصفحة بعد. اضغط «رفع صورة مباشرة» أو «إضافة بطاقة».
                            </div>
                          ) : (
                            <div className="space-y-2.5">
                              {pageCards.map((card) => {
                                const isOpenCard = editingCardId === card.id;
                                const thumb = resolvePublicUrl(card.image);
                                return (
                                  <div
                                    key={card.id}
                                    className="rounded-xl border border-white/12 bg-slate-950/50 p-3 space-y-3"
                                  >
                                    <div className="flex items-center justify-between gap-3">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingCardId(
                                            isOpenCard ? null : card.id,
                                          );
                                          setShowCardExtras(false);
                                        }}
                                        className="flex flex-1 items-center gap-3 text-right cursor-pointer min-w-0"
                                      >
                                        <div className="flex h-11 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/15 bg-slate-900 p-0.5">
                                          {thumb ? (
                                            <img
                                              src={thumb}
                                              alt={card.title}
                                              loading="lazy"
                                              decoding="async"
                                              referrerPolicy="no-referrer"
                                              className="max-h-full max-w-full object-contain"
                                            />
                                          ) : (
                                            <ImageIcon className="h-4 w-4 text-slate-500" />
                                          )}
                                        </div>
                                        <div className="min-w-0 flex-1">
                                          <div className="truncate text-xs font-semibold text-white">
                                            {card.title}
                                          </div>
                                          <div className="truncate text-[11px] text-slate-400">
                                            {card.subtitle || card.category}
                                          </div>
                                        </div>
                                      </button>

                                      <div className="flex items-center gap-1">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEditingCardId(
                                              isOpenCard ? null : card.id,
                                            );
                                            setShowCardExtras(false);
                                          }}
                                          className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-white/15 cursor-pointer"
                                        >
                                          {isOpenCard ? 'إغلاق' : 'تعديل'}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => deleteCard(card.id)}
                                          aria-label={`حذف ${card.title}`}
                                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300 cursor-pointer"
                                        >
                                          <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                      </div>
                                    </div>

                                    {/* Simplified Card Editor */}
                                    {isOpenCard && (
                                      <div className="space-y-3 border-t border-white/10 pt-3">
                                        <SimpleImageBox
                                          label="الصورة"
                                          url={card.image || ''}
                                          uploading={uploadingTarget === card.id}
                                          onChangeUrl={(url) =>
                                            updateCard(card.id, {
                                              image: url,
                                              visualType: url
                                                ? 'image'
                                                : 'architecture',
                                            })
                                          }
                                          onSelectFile={(e) =>
                                            handleFileInput(e, card.id, (url) =>
                                              updateCard(card.id, {
                                                image: url,
                                                visualType: 'image',
                                              }),
                                            )
                                          }
                                          onDropFile={(file) =>
                                            void uploadImageFile(
                                              file,
                                              card.id,
                                              (url) =>
                                                updateCard(card.id, {
                                                  image: url,
                                                  visualType: 'image',
                                                }),
                                            )
                                          }
                                          onOpenLibrary={() =>
                                            setMediaPickerState({
                                              title: `صورة: ${card.title}`,
                                              onPick: (url) =>
                                                updateCard(card.id, {
                                                  image: url,
                                                  visualType: 'image',
                                                }),
                                            })
                                          }
                                        />

                                        <SimpleInput
                                          label="العنوان"
                                          value={card.title}
                                          onChange={(v) =>
                                            updateCard(card.id, {title: v})
                                          }
                                        />

                                        <SimpleInput
                                          label="الوصف المختصر"
                                          value={card.subtitle}
                                          onChange={(v) =>
                                            updateCard(card.id, {subtitle: v})
                                          }
                                        />

                                        <SimpleTextarea
                                          label="تفاصيل الموضوع"
                                          rows={2}
                                          value={card.summary}
                                          onChange={(v) =>
                                            updateCard(card.id, {summary: v})
                                          }
                                        />

                                        <button
                                          type="button"
                                          onClick={() =>
                                            setShowCardExtras((v) => !v)
                                          }
                                          className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-white cursor-pointer"
                                        >
                                          <span>
                                            {showCardExtras
                                              ? 'إخفاء التفاصيل الإضافية'
                                              : 'تفاصيل إضافية (التصنيف، الروابط، التقنيات)'}
                                          </span>
                                          {showCardExtras ? (
                                            <ChevronUp className="h-3 w-3" />
                                          ) : (
                                            <ChevronDown className="h-3 w-3" />
                                          )}
                                        </button>

                                        {showCardExtras && (
                                          <div className="grid gap-3 pt-1 sm:grid-cols-2">
                                            <SimpleInput
                                              label="التصنيف"
                                              value={card.category}
                                              onChange={(v) =>
                                                updateCard(card.id, {category: v})
                                              }
                                            />
                                            <SimpleInput
                                              label="السنة"
                                              dir="ltr"
                                              value={card.year}
                                              onChange={(v) =>
                                                updateCard(card.id, {year: v})
                                              }
                                            />
                                            <SimpleInput
                                              label="العميل"
                                              value={card.client}
                                              onChange={(v) =>
                                                updateCard(card.id, {client: v})
                                              }
                                            />
                                            <SimpleInput
                                              label="رابط مباشر"
                                              dir="ltr"
                                              value={card.liveUrl || ''}
                                              onChange={(v) =>
                                                updateCard(card.id, {
                                                  liveUrl: v,
                                                })
                                              }
                                            />
                                            <div className="sm:col-span-2">
                                              <SimpleInput
                                                label="التقنيات (افصل بفاصلة ,)"
                                                dir="ltr"
                                                value={card.stack.join(', ')}
                                                onChange={(v) =>
                                                  updateCard(card.id, {
                                                    stack: v
                                                      .split(',')
                                                      .map((s) => s.trim())
                                                      .filter(Boolean),
                                                  })
                                                }
                                              />
                                            </div>
                                            <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer sm:col-span-2">
                                              <input
                                                type="checkbox"
                                                checked={Boolean(card.featured)}
                                                onChange={(e) =>
                                                  updateCard(card.id, {
                                                    featured: e.target.checked,
                                                  })
                                                }
                                                className="h-4 w-4 rounded border-white/20 bg-slate-900"
                                              />
                                              <span>عرض البطاقة بحجم عريض</span>
                                            </label>
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* ABOUT PAGE (SIMPLE) */}
                    {selectedPage === 'about' && (
                      <div className="space-y-4">
                        <SimpleImageBox
                          label="الصورة الشخصية"
                          url={draft.portraitImage}
                          uploading={uploadingTarget === 'portrait'}
                          onChangeUrl={(url) =>
                            setDraft((prev) => ({...prev, portraitImage: url}))
                          }
                          onSelectFile={(e) =>
                            handleFileInput(e, 'portrait', (url) =>
                              setDraft((prev) => ({...prev, portraitImage: url})),
                            )
                          }
                          onDropFile={(file) =>
                            void uploadImageFile(file, 'portrait', (url) =>
                              setDraft((prev) => ({...prev, portraitImage: url})),
                            )
                          }
                          onOpenLibrary={() =>
                            setMediaPickerState({
                              title: 'اختيار الصورة الشخصية',
                              onPick: (url) =>
                                setDraft((prev) => ({
                                  ...prev,
                                  portraitImage: url,
                                })),
                            })
                          }
                        />

                        <SimpleInput
                          label="العنوان"
                          value={draft.about.title}
                          onChange={(v) =>
                            setDraft((prev) => ({
                              ...prev,
                              about: {...prev.about, title: v},
                            }))
                          }
                        />

                        <SimpleInput
                          label="التخصص والموقع"
                          value={draft.about.role}
                          onChange={(v) =>
                            setDraft((prev) => ({
                              ...prev,
                              about: {...prev.about, role: v},
                            }))
                          }
                        />

                        <SimpleTextarea
                          label="النبذة التعريفية (اترك سطراً فارغاً بين الفقرات)"
                          rows={4}
                          value={draft.about.bioParagraphs.join('\n\n')}
                          onChange={(v) =>
                            setDraft((prev) => ({
                              ...prev,
                              about: {
                                ...prev.about,
                                bioParagraphs: v
                                  .split(/\n{2,}/)
                                  .map((p) => p.trim())
                                  .filter(Boolean),
                              },
                            }))
                          }
                        />

                        <div className="border-t border-white/10 pt-3">
                          <button
                            type="button"
                            onClick={() => setShowAboutTimeline((v) => !v)}
                            className="flex w-full items-center justify-between py-1 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
                          >
                            <span>
                              محطات الخبرة ({draft.about.timeline.length})
                            </span>
                            {showAboutTimeline ? (
                              <ChevronUp className="h-4 w-4" />
                            ) : (
                              <ChevronDown className="h-4 w-4" />
                            )}
                          </button>

                          {showAboutTimeline && (
                            <div className="mt-3 space-y-2.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setDraft((prev) => ({
                                    ...prev,
                                    about: {
                                      ...prev.about,
                                      timeline: [
                                        {
                                          period: '2026',
                                          title: 'محطة جديدة',
                                          detail: 'وصف الدور',
                                        },
                                        ...prev.about.timeline,
                                      ],
                                    },
                                  }))
                                }
                                className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-xs text-white hover:bg-white/20 cursor-pointer"
                              >
                                <Plus className="h-3 w-3" />
                                <span>إضافة محطة</span>
                              </button>

                              {draft.about.timeline.map((item, idx) => (
                                <div
                                  key={idx}
                                  className="space-y-2 rounded-xl border border-white/10 bg-slate-950/40 p-3"
                                >
                                  <div className="flex gap-2">
                                    <input
                                      type="text"
                                      value={item.period}
                                      onChange={(e) => {
                                        const next = [...draft.about.timeline];
                                        next[idx] = {
                                          ...item,
                                          period: e.target.value,
                                        };
                                        setDraft((prev) => ({
                                          ...prev,
                                          about: {...prev.about, timeline: next},
                                        }));
                                      }}
                                      className="w-28 rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-white"
                                    />
                                    <input
                                      type="text"
                                      value={item.title}
                                      onChange={(e) => {
                                        const next = [...draft.about.timeline];
                                        next[idx] = {
                                          ...item,
                                          title: e.target.value,
                                        };
                                        setDraft((prev) => ({
                                          ...prev,
                                          about: {...prev.about, timeline: next},
                                        }));
                                      }}
                                      className="flex-1 rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const next = draft.about.timeline.filter(
                                          (_, i) => i !== idx,
                                        );
                                        setDraft((prev) => ({
                                          ...prev,
                                          about: {...prev.about, timeline: next},
                                        }));
                                      }}
                                      className="rounded-lg p-1.5 text-slate-400 hover:text-rose-300 cursor-pointer"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                  <input
                                    type="text"
                                    value={item.detail}
                                    onChange={(e) => {
                                      const next = [...draft.about.timeline];
                                      next[idx] = {
                                        ...item,
                                        detail: e.target.value,
                                      };
                                      setDraft((prev) => ({
                                        ...prev,
                                        about: {...prev.about, timeline: next},
                                      }));
                                    }}
                                    className="w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200"
                                  />
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* CONTACT PAGE (SIMPLE) */}
                    {selectedPage === 'contact' && (
                      <div className="space-y-4">
                        <SimpleInput
                          label="عنوان الصفحة"
                          value={draft.contact.title}
                          onChange={(v) =>
                            setDraft((prev) => ({
                              ...prev,
                              contact: {...prev.contact, title: v},
                            }))
                          }
                        />
                        <div className="grid gap-3 sm:grid-cols-2">
                          <SimpleInput
                            label="البريد الإلكتروني"
                            dir="ltr"
                            value={draft.contact.email}
                            onChange={(v) =>
                              setDraft((prev) => ({
                                ...prev,
                                contact: {...prev.contact, email: v},
                              }))
                            }
                          />
                          <SimpleInput
                            label="الموقع"
                            value={draft.contact.location}
                            onChange={(v) =>
                              setDraft((prev) => ({
                                ...prev,
                                contact: {...prev.contact, location: v},
                              }))
                            }
                          />
                        </div>
                        <SimpleTextarea
                          label="النص التوضيحي"
                          rows={2}
                          value={draft.contact.description}
                          onChange={(v) =>
                            setDraft((prev) => ({
                              ...prev,
                              contact: {...prev.contact, description: v},
                            }))
                          }
                        />

                        {/* External Links right here */}
                        <div className="space-y-2.5 border-t border-white/10 pt-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-slate-200">
                              الروابط الخارجية
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setDraft((prev) => ({
                                  ...prev,
                                  contact: {
                                    ...prev.contact,
                                    socialLinks: [
                                      ...prev.contact.socialLinks,
                                      {
                                        id: `lnk-${Date.now().toString(36)}`,
                                        label: 'رابط جديد',
                                        url: 'https://',
                                      },
                                    ],
                                  },
                                }))
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-xs text-white hover:bg-white/20 cursor-pointer"
                            >
                              <Plus className="h-3 w-3" />
                              <span>إضافة رابط</span>
                            </button>
                          </div>

                          {draft.contact.socialLinks.map((lnk, idx) => (
                            <div key={lnk.id} className="flex gap-2">
                              <input
                                type="text"
                                value={lnk.label}
                                onChange={(e) => {
                                  const next = [...draft.contact.socialLinks];
                                  next[idx] = {...lnk, label: e.target.value};
                                  setDraft((prev) => ({
                                    ...prev,
                                    contact: {
                                      ...prev.contact,
                                      socialLinks: next,
                                    },
                                  }));
                                }}
                                placeholder="الاسم"
                                className="w-32 rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                              />
                              <input
                                type="url"
                                dir="ltr"
                                value={lnk.url}
                                onChange={(e) => {
                                  const next = [...draft.contact.socialLinks];
                                  next[idx] = {...lnk, url: e.target.value};
                                  setDraft((prev) => ({
                                    ...prev,
                                    contact: {
                                      ...prev.contact,
                                      socialLinks: next,
                                    },
                                  }));
                                }}
                                placeholder="https://..."
                                className="flex-1 rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1.5 text-left text-xs text-white"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const next = draft.contact.socialLinks.filter(
                                    (item) => item.id !== lnk.id,
                                  );
                                  setDraft((prev) => ({
                                    ...prev,
                                    contact: {
                                      ...prev.contact,
                                      socialLinks: next,
                                    },
                                  }));
                                }}
                                className="rounded-lg p-1.5 text-slate-400 hover:text-rose-300 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* === SECTION 2: MEDIA LIBRARY === */}
                {section === 'media' && (
                  <MediaLibraryView
                    uploads={uploads}
                    loading={loadingUploads}
                    uploadingCount={uploadingMediaCount}
                    currentBackdrop={draft.backdropImage}
                    currentPortrait={draft.portraitImage}
                    onUploadFiles={handleUploadMediaFiles}
                    onDeleteUpload={handleDeleteUpload}
                    onSetBackdrop={(url) => {
                      setDraft((prev) => ({...prev, backdropImage: url}));
                      setStatusMessage('تم تعيين الخلفية — اضغط حفظ ونشر.');
                    }}
                    onSetPortrait={(url) => {
                      setDraft((prev) => ({...prev, portraitImage: url}));
                      setStatusMessage('تم تعيين الصورة الشخصية — اضغط حفظ ونشر.');
                    }}
                    onCreateProjectWithImage={(url) => {
                      handleAddCard('software', url);
                      setSection('page');
                      setSelectedPage('software');
                      setStatusMessage('تمت إضافة الصورة كبطاقة في صفحة البرامج.');
                    }}
                  />
                )}

                {/* === SECTION 3: VISITOR MESSAGES === */}
                {section === 'messages' && (
                  <div className="space-y-4">
                    <h3 className="font-display text-base font-bold text-white">
                      الرسائل الواردة ({messages.length})
                    </h3>
                    {loadingMessages ? (
                      <p className="text-xs text-slate-400">جارٍ التحميل...</p>
                    ) : messages.length === 0 ? (
                      <div className="rounded-xl border border-white/10 bg-slate-950/40 p-8 text-center text-xs text-slate-400">
                        لا توجد رسائل واردة حالياً.
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {messages.map((msg) => (
                          <div
                            key={msg.id}
                            className="rounded-xl border border-white/10 bg-slate-950/50 p-4 space-y-2"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="text-xs font-semibold text-white">
                                  {msg.name} ·{' '}
                                  <span className="font-mono text-blue-300">
                                    {msg.email}
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-400">
                                  {msg.projectType}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleDeleteMessage(msg.id)}
                                className="rounded-lg p-1.5 text-slate-400 hover:text-rose-300 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            <p className="text-xs leading-relaxed text-slate-200">
                              {msg.message}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* === SECTION 4: SECURITY & PASSCODES === */}
                {section === 'security' && (
                  <div className="space-y-5">
                    {isRecoverySession && (
                      <div className="rounded-xl border border-amber-300/35 bg-amber-500/15 p-3.5 text-xs text-amber-200">
                        تم الدخول برمز الطوارئ — يمكنك تعيين رمز رئيسي جديد مباشرة.
                      </div>
                    )}

                    {authMode === 'env' ? (
                      <div className="rounded-xl border border-white/10 bg-slate-950/50 p-4 text-xs text-slate-300">
                        الرمز السري الرئيسي مُدار عبر متغير البيئة `ADMIN_PASSCODE` في إعدادات الأسرار.
                      </div>
                    ) : (
                      <form
                        onSubmit={handleChangePassword}
                        className="space-y-3 rounded-xl border border-white/12 bg-slate-950/50 p-4"
                      >
                        <div className="flex items-center justify-between">
                          <h3 className="font-display text-sm font-bold text-white">
                            تغيير الرمز السري الرئيسي
                          </h3>
                          <button
                            type="button"
                            onClick={() => setShowPasscodes((v) => !v)}
                            className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white cursor-pointer"
                          >
                            {showPasscodes ? (
                              <>
                                <EyeOff className="h-3.5 w-3.5" />
                                <span>إخفاء</span>
                              </>
                            ) : (
                              <>
                                <Eye className="h-3.5 w-3.5" />
                                <span>إظهار</span>
                              </>
                            )}
                          </button>
                        </div>

                        {!isRecoverySession && authMode === 'claimed' && (
                          <input
                            type={showPasscodes ? 'text' : 'password'}
                            value={currentPw}
                            onChange={(e) => setCurrentPw(e.target.value)}
                            placeholder="الرمز الحالي"
                            className="w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white"
                          />
                        )}
                        <input
                          type={showPasscodes ? 'text' : 'password'}
                          value={newPw}
                          onChange={(e) => setNewPw(e.target.value)}
                          placeholder="الرمز الجديد (8+ أحرف)"
                          className="w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white"
                        />
                        <input
                          type={showPasscodes ? 'text' : 'password'}
                          value={confirmNewPw}
                          onChange={(e) => setConfirmNewPw(e.target.value)}
                          placeholder="تأكيد الرمز الجديد"
                          className="w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white"
                        />
                        <button
                          type="submit"
                          className="w-full rounded-lg bg-blue-600 py-2 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
                        >
                          حفظ الرمز الرئيسي
                        </button>
                      </form>
                    )}

                    {emergencyMode !== 'env' && (
                      <form
                        onSubmit={handleChangeEmergencyPassword}
                        className="space-y-3 rounded-xl border border-white/12 bg-slate-950/50 p-4"
                      >
                        <div className="flex items-center justify-between">
                          <h3 className="font-display text-sm font-bold text-white">
                            تحديث رمز الطوارئ المخفي
                          </h3>
                          <span className="text-[11px] text-emerald-300">
                            {emergencyMode === 'stored' ? 'مُفعّل' : 'غير مُعيّن'}
                          </span>
                        </div>
                        {!isRecoverySession && authMode === 'claimed' && (
                          <input
                            type={showPasscodes ? 'text' : 'password'}
                            value={currentPwForEmergency}
                            onChange={(e) =>
                              setCurrentPwForEmergency(e.target.value)
                            }
                            placeholder="الرمز الرئيسي الحالي للتحقق"
                            className="w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white"
                          />
                        )}
                        <input
                          type={showPasscodes ? 'text' : 'password'}
                          value={newEmergencyPw}
                          onChange={(e) => setNewEmergencyPw(e.target.value)}
                          placeholder="رمز الطوارئ الجديد (8+ أحرف)"
                          className="w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white"
                        />
                        <input
                          type={showPasscodes ? 'text' : 'password'}
                          value={confirmEmergencyPw}
                          onChange={(e) => setConfirmEmergencyPw(e.target.value)}
                          placeholder="تأكيد رمز الطوارئ"
                          className="w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white"
                        />
                        <button
                          type="submit"
                          className="w-full rounded-lg border border-white/15 bg-white/10 py-2 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer"
                        >
                          تحديث رمز الطوارئ
                        </button>
                      </form>
                    )}

                    <div className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/40 p-4">
                      <span className="text-xs text-slate-300">
                        استعادة المحتوى الافتراضي للموقع
                      </span>
                      {!confirmReset ? (
                        <button
                          type="button"
                          onClick={() => setConfirmReset(true)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-1.5 text-xs text-rose-200 hover:bg-rose-500/20 cursor-pointer"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>استعادة</span>
                        </button>
                      ) : (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={handleResetDefaults}
                            className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                          >
                            تأكيد
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmReset(false)}
                            className="rounded-lg bg-white/10 px-3 py-1.5 text-xs text-slate-200 cursor-pointer"
                          >
                            إلغاء
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </main>
          </div>
        )}
      </div>

      {/* Media Picker Overlay */}
      {mediaPickerState && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={mediaPickerState.title}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#04070f]/88 p-3 sm:p-6"
          onClick={() => setMediaPickerState(null)}
        >
          <div
            className="max-h-[88vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-white/15 bg-[#0c1426]/98 p-5 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <MediaLibraryView
              uploads={uploads}
              loading={loadingUploads}
              uploadingCount={uploadingMediaCount}
              currentBackdrop={draft.backdropImage}
              currentPortrait={draft.portraitImage}
              onUploadFiles={handleUploadMediaFiles}
              onDeleteUpload={handleDeleteUpload}
              onSelectUrl={(url) => {
                mediaPickerState.onPick(url);
                setMediaPickerState(null);
                setStatusMessage('تم اختيار الصورة.');
              }}
              onClosePicker={() => setMediaPickerState(null)}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function SimpleImageBox({
  label,
  url,
  uploading,
  onChangeUrl,
  onSelectFile,
  onDropFile,
  onOpenLibrary,
}: {
  label: string;
  url: string;
  uploading: boolean;
  onChangeUrl: (url: string) => void;
  onSelectFile: (e: ChangeEvent<HTMLInputElement>) => void;
  onDropFile: (file: File) => void;
  onOpenLibrary: () => void;
}) {
  const safeUrl = resolvePublicUrl(url);
  const [dragging, setDragging] = useState(false);
  const [failedSrc, setFailedSrc] = useState('');
  const showPreview = Boolean(safeUrl) && failedSrc !== safeUrl;

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onDropFile(file);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={`space-y-2 rounded-xl border p-3 transition-colors ${
        dragging
          ? 'border-blue-400 bg-blue-500/15'
          : 'border-white/12 bg-slate-950/45'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-200">{label}</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenLibrary}
            className="inline-flex items-center gap-1 rounded-lg border border-blue-400/30 bg-blue-500/15 px-2.5 py-1 text-[11px] text-blue-200 hover:bg-blue-500/25 cursor-pointer"
          >
            <FolderOpen className="h-3 w-3" />
            <span>المكتبة</span>
          </button>
          <label className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] text-white hover:bg-white/20 cursor-pointer">
            <Upload className="h-3 w-3" />
            <span>{uploading ? 'جارٍ التحويل...' : 'رفع'}</span>
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={onSelectFile}
            />
          </label>
          {url && (
            <button
              type="button"
              onClick={() => onChangeUrl('')}
              title="مسح"
              className="rounded-lg border border-white/10 bg-white/5 p-1 text-slate-400 hover:text-rose-300 cursor-pointer"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex h-14 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/15 bg-slate-900 p-0.5">
          {showPreview ? (
            <img
              src={safeUrl}
              alt={label}
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setFailedSrc(safeUrl)}
              className="max-h-full max-w-full object-contain"
            />
          ) : (
            <ImageIcon className="h-4 w-4 text-slate-500" />
          )}
        </div>
        <input
          type="text"
          dir="ltr"
          value={url}
          onChange={(e) => onChangeUrl(e.target.value)}
          placeholder="اسحب صورة هنا أو أدخل رابطاً..."
          className="min-w-0 flex-1 rounded-lg border border-white/15 bg-slate-900/80 px-2.5 py-1.5 text-left text-xs text-white focus:border-blue-400 focus:outline-none"
        />
      </div>
    </div>
  );
}

function SimpleInput({
  label,
  value,
  onChange,
  dir,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  dir?: 'ltr' | 'rtl';
}) {
  return (
    <label className="block space-y-1">
      <span className="text-xs text-slate-300">{label}</span>
      <input
        type="text"
        dir={dir}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full rounded-lg border border-white/15 bg-slate-900/80 px-3 py-2 text-xs text-white focus:border-blue-400 focus:outline-none ${
          dir === 'ltr' ? 'text-left' : 'text-right'
        }`}
      />
    </label>
  );
}

function SimpleTextarea({
  label,
  value,
  onChange,
  rows = 3,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-xs text-slate-300">{label}</span>
      <textarea
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-white/15 bg-slate-900/80 px-3 py-2 text-xs leading-relaxed text-white focus:border-blue-400 focus:outline-none"
      />
    </label>
  );
}
