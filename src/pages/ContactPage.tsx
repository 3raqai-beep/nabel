import {
  Check,
  Copy,
  ExternalLink,
  Mail,
  MapPin,
  Pause,
  Play,
  Send,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {useEffect, useRef, useState, type FormEvent} from 'react';
import type {SiteContent} from '../data/portfolioData';
import {resolvePublicUrl, sanitizeSafeUrl} from '../utils/sanitize';

const CONTACT_VIDEO_MP4 = '/assets/aistudio/contact-intro.mp4';
const CONTACT_VIDEO_POSTER = '/assets/aistudio/contact-intro-poster.webp';

interface ContactPageProps {
  content: SiteContent;
  initialSubject?: string;
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to execCommand below
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function ContactPage({content, initialSubject = ''}: ContactPageProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const contactVideoRef = useRef<HTMLVideoElement | null>(null);
  const [isVideoMuted, setIsVideoMuted] = useState(true);
  const [isVideoPaused, setIsVideoPaused] = useState(false);
  const contactVideoUrl = resolvePublicUrl(CONTACT_VIDEO_MP4);
  const contactPosterUrl = resolvePublicUrl(CONTACT_VIDEO_POSTER);

  useEffect(() => {
    const video = contactVideoRef.current;
    if (!video) return;
    video.muted = true;
    video.defaultMuted = true;
    void video.play().catch(() => {
      setIsVideoPaused(true);
    });
  }, []);

  const handleToggleVideoSound = () => {
    const video = contactVideoRef.current;
    if (!video) return;
    const nextMuted = !isVideoMuted;
    video.muted = nextMuted;
    setIsVideoMuted(nextMuted);
    if (!nextMuted && video.paused) {
      void video.play().then(() => setIsVideoPaused(false)).catch(() => {});
    }
  };

  const handleToggleVideoPlay = () => {
    const video = contactVideoRef.current;
    if (!video) return;
    if (video.paused) {
      void video.play().then(() => setIsVideoPaused(false)).catch(() => {});
    } else {
      video.pause();
      setIsVideoPaused(true);
    }
  };
  const [projectType, setProjectType] = useState('برنامج أو نظام متكامل');
  const [message, setMessage] = useState(
    initialSubject ? `أرغب في الاستفسار عن مشروع مشابه لـ: ${initialSubject}` : '',
  );
  const [submitted, setSubmitted] = useState(false);
  const [submitMode, setSubmitMode] = useState<'server' | 'direct' | 'compose'>(
    'server',
  );
  const [needsActivation, setNeedsActivation] = useState(false);
  const [preparedMailtoUrl, setPreparedMailtoUrl] = useState('');
  const [preparedGmailUrl, setPreparedGmailUrl] = useState('');
  const [preparedOutlookUrl, setPreparedOutlookUrl] = useState('');
  const [preparedYahooUrl, setPreparedYahooUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copied, setCopied] = useState(false);
  const [copiedMessage, setCopiedMessage] = useState(false);

  const recipientEmail = (content.contact.email || '3raq.ai@gmail.com').trim();

  useEffect(() => {
    if (initialSubject) {
      setMessage(`أرغب في الاستفسار عن مشروع مشابه لـ: ${initialSubject}`);
      setSubmitted(false);
      setNeedsActivation(false);
    }
  }, [initialSubject]);

  const handleCopyEmail = async () => {
    const ok = await copyToClipboard(recipientEmail);
    setCopied(ok);
    if (ok) {
      window.setTimeout(() => setCopied(false), 2400);
    }
  };

  const formatPlainMessage = () =>
    [
      `الاسم: ${name.trim()}`,
      `البريد الإلكتروني: ${email.trim()}`,
      `نوع المشروع: ${projectType}`,
      '',
      'تفاصيل الفكرة أو المتطلبات:',
      message.trim(),
    ].join('\n');

  const buildMailtoUrl = () => {
    const subject = encodeURIComponent(
      `طلب تواصل: ${projectType} — ${name.trim()}`,
    );
    const body = encodeURIComponent(formatPlainMessage());
    return `mailto:${recipientEmail}?subject=${subject}&body=${body}`;
  };

  const buildGmailComposeUrl = () => {
    const to = encodeURIComponent(recipientEmail);
    const su = encodeURIComponent(
      `طلب تواصل: ${projectType} — ${name.trim()}`,
    );
    const body = encodeURIComponent(formatPlainMessage());
    return `https://mail.google.com/mail/?view=cm&fs=1&to=${to}&su=${su}&body=${body}`;
  };

  const buildOutlookComposeUrl = () => {
    const to = encodeURIComponent(recipientEmail);
    const subject = encodeURIComponent(
      `طلب تواصل: ${projectType} — ${name.trim()}`,
    );
    const body = encodeURIComponent(formatPlainMessage());
    return `https://outlook.live.com/mail/0/deeplink/compose?to=${to}&subject=${subject}&body=${body}`;
  };

  const buildYahooComposeUrl = () => {
    const to = encodeURIComponent(recipientEmail);
    const subject = encodeURIComponent(
      `طلب تواصل: ${projectType} — ${name.trim()}`,
    );
    const body = encodeURIComponent(formatPlainMessage());
    return `https://compose.mail.yahoo.com/?to=${to}&subject=${subject}&body=${body}`;
  };

  const prepareComposeLinks = () => {
    setPreparedMailtoUrl(buildMailtoUrl());
    setPreparedGmailUrl(buildGmailComposeUrl());
    setPreparedOutlookUrl(buildOutlookComposeUrl());
    setPreparedYahooUrl(buildYahooComposeUrl());
  };

  const handleCopyPreparedMessage = async () => {
    const ok = await copyToClipboard(
      `إلى: ${recipientEmail}\n\n${formatPlainMessage()}`,
    );
    setCopiedMessage(ok);
    if (ok) {
      window.setTimeout(() => setCopiedMessage(false), 2400);
    }
  };

  const sendViaStaticHost = async () => {
    prepareComposeLinks();

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 8500);

    try {
      const payload = new URLSearchParams({
        name: name.trim(),
        email: email.trim(),
        _replyto: email.trim(),
        _subject: `رسالة جديدة من موقع ${content.brandName}: ${projectType}`,
        projectType,
        message: message.trim(),
        _captcha: 'false',
        _template: 'table',
      });

      const fsRes = await fetch(
        `https://formsubmit.co/ajax/${encodeURIComponent(recipientEmail)}`,
        {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          },
          body: payload.toString(),
          signal: controller.signal,
        },
      );

      if (fsRes.ok) {
        const fsData = (await fsRes.json().catch(() => ({}))) as {
          success?: boolean | string;
          message?: string;
        };
        if (fsData.success === true || fsData.success === 'true') {
          setNeedsActivation(false);
          setSubmitMode('direct');
          setSubmitted(true);
          return;
        }
        if (
          typeof fsData.message === 'string' &&
          fsData.message.toLowerCase().includes('activat')
        ) {
          setNeedsActivation(true);
          setSubmitMode('compose');
          setSubmitted(true);
          return;
        }
      }
    } catch {
      // Blocked by browser privacy/ad-blocker, timeout, or offline; fall back to cross-browser compose
    } finally {
      window.clearTimeout(timeoutId);
    }

    setNeedsActivation(false);
    setSubmitMode('compose');
    setSubmitted(true);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) {
      setErrorMsg('يرجى تعبئة الاسم والبريد الإلكتروني وتفاصيل المشروع.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg('يرجى إدخال بريد إلكتروني صحيح.');
      return;
    }

    setErrorMsg('');
    setNeedsActivation(false);
    setSubmitting(true);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 9000);

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({name, email, projectType, message}),
        signal: controller.signal,
      });
      window.clearTimeout(timeoutId);
      const contentType = response.headers.get('content-type') || '';

      if (contentType.includes('application/json')) {
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
          emailSent?: boolean;
          needsActivation?: boolean;
        };
        if (response.status === 400 || response.status === 429) {
          setErrorMsg(data.error || 'تعذر إرسال الرسالة، يرجى المحاولة لاحقاً.');
          return;
        }
        if (response.ok) {
          prepareComposeLinks();
          if (data.emailSent) {
            setNeedsActivation(false);
            setSubmitMode('server');
            setSubmitted(true);
            return;
          }
          if (data.needsActivation) {
            setNeedsActivation(true);
            setSubmitMode('compose');
            setSubmitted(true);
            return;
          }
          // Saved on server, now try browser FormSubmit relay before falling back to compose buttons
          await sendViaStaticHost();
          return;
        }
      }

      await sendViaStaticHost();
    } catch {
      window.clearTimeout(timeoutId);
      await sendViaStaticHost();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      {/* Contact Form */}
      <section className="glass-surface rounded-2xl p-4 sm:p-6 lg:col-span-7">
        <div className="space-y-1.5">
          <p className="text-[11px] font-medium text-blue-300">
            {content.contact.kicker}
          </p>
          <h1 className="type-page-title font-display font-bold text-white [text-wrap:balance]">
            {content.contact.title}
          </h1>
          <p className="type-body text-slate-300">
            {content.contact.description}
          </p>
        </div>

        {submitted ? (
          <div className="mt-8 rounded-2xl border border-emerald-400/30 bg-emerald-950/35 p-6 backdrop-blur-md">
            <div className="flex items-center gap-3 text-emerald-300">
              <Check className="h-5 w-5 shrink-0" />
              <h2 className="font-display text-lg font-bold text-white">
                {submitMode === 'compose'
                  ? 'أكمل إرسال الرسالة عبر بريدك'
                  : 'تم إرسال رسالتك بنجاح'}
              </h2>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-200">
              {submitMode === 'server' || submitMode === 'direct' ? (
                <>
                  شكراً لتواصلك يا {name}. تم إرسال رسالتك إلى{' '}
                  <span dir="ltr" className="font-mono text-sky-200">
                    {recipientEmail}
                  </span>{' '}
                  وسيرد عليك {content.brandName} عبر بريدك ({email}) في أقرب وقت.
                </>
              ) : needsActivation ? (
                <>
                  شكراً لتواصلك يا {name}. لإرسال الرسائل تلقائياً من هذا النطاق
                  لأول مرة، تم إرسال رابط تفعيل إلى{' '}
                  <span dir="ltr" className="font-mono text-sky-200">
                    {recipientEmail}
                  </span>{' '}
                  (يرجى التحقق من البريد الوارد أو Spam والضغط على Activate Form).
                  ويمكنك الآن إرسال رسالتك فوراً عبر أي متصفح من الخيارات أدناه:
                </>
              ) : (
                <>
                  شكراً لتواصلك يا {name}. اختر خدمة البريد المناسبة لك للإرسال
                  المباشر من أي متصفح إلى{' '}
                  <span dir="ltr" className="font-mono text-sky-200">
                    {recipientEmail}
                  </span>{' '}
                  أو انسخ نص الرسالة بالكامل.
                </>
              )}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              {preparedGmailUrl && (
                <a
                  href={preparedGmailUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={
                    submitMode === 'compose'
                      ? 'btn-glass-primary inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 whitespace-nowrap shrink-0 cursor-pointer'
                      : 'inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-white/20 whitespace-nowrap shrink-0 cursor-pointer'
                  }
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>فتح في Gmail</span>
                </a>
              )}
              {submitMode === 'compose' && preparedOutlookUrl && (
                <a
                  href={preparedOutlookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-white/20 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>فتح في Outlook</span>
                </a>
              )}
              {submitMode === 'compose' && preparedYahooUrl && (
                <a
                  href={preparedYahooUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-white/20 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Yahoo</span>
                </a>
              )}
              {submitMode === 'compose' && preparedMailtoUrl && (
                <a
                  href={preparedMailtoUrl}
                  className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-white/20 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Mail className="h-3.5 w-3.5" />
                  <span>تطبيق البريد</span>
                </a>
              )}
              <button
                type="button"
                onClick={handleCopyPreparedMessage}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-white/20 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedMessage ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-300" />
                    <span>تم نسخ الرسالة</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>نسخ نص الرسالة</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setNeedsActivation(false);
                  setName('');
                  setEmail('');
                  setMessage('');
                  setPreparedMailtoUrl('');
                  setPreparedGmailUrl('');
                  setPreparedOutlookUrl('');
                  setPreparedYahooUrl('');
                }}
                className="rounded-lg border border-white/20 bg-white/10 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-white/20 whitespace-nowrap shrink-0 cursor-pointer"
              >
                إرسال رسالة أخرى
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-8 space-y-5" noValidate>
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="block space-y-2">
                <span className="text-xs font-medium text-slate-200">الاسم الكامل</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثال: أحمد علي"
                  className="w-full rounded-xl border border-white/15 bg-slate-950/60 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-400/30"
                />
              </label>

              <label className="block space-y-2">
                <span className="text-xs font-medium text-slate-200">
                  البريد الإلكتروني
                </span>
                <input
                  type="email"
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="w-full rounded-xl border border-white/15 bg-slate-950/60 px-4 py-3 text-left text-sm text-white placeholder:text-slate-500 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-400/30"
                />
              </label>
            </div>

            <label className="block space-y-2">
              <span className="text-xs font-medium text-slate-200">نوع المشروع</span>
              <select
                value={projectType}
                onChange={(e) => setProjectType(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-slate-950/80 px-4 py-3 text-sm text-white focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-400/30"
              >
                <option value="تصميم واجهة أو نظام تصميم">
                  تصميم واجهة أو نظام تصميم
                </option>
                <option value="برنامج أو نظام متكامل">
                  برنامج أو نظام متكامل
                </option>
                <option value="تطبيق هاتف (iOS / Android)">
                  تطبيق هاتف (iOS / Android)
                </option>
                <option value="استشارة تقنية أو تطوير موقع">
                  استشارة تقنية أو تطوير موقع
                </option>
              </select>
            </label>

            <label className="block space-y-2">
              <span className="text-xs font-medium text-slate-200">
                تفاصيل الفكرة أو المتطلبات
              </span>
              <textarea
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="اكتب نبذة مختصرة عن المشروع والجدول الزمني المتوقع..."
                className="w-full rounded-xl border border-white/15 bg-slate-950/60 px-4 py-3 text-sm leading-relaxed text-white placeholder:text-slate-500 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-400/30"
              />
            </label>

            {errorMsg && (
              <p role="alert" className="text-xs font-medium text-rose-300">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="btn-glass-primary inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
            >
              <Send className="h-4 w-4" />
              <span>{submitting ? 'جارٍ الإرسال...' : 'إرسال الرسالة'}</span>
            </button>
          </form>
        )}
      </section>

      {/* Direct Info & Programmer Card */}
      <aside className="flex flex-col gap-4 lg:col-span-5">
        <div className="glass-card rounded-2xl p-4 sm:p-5">
          <div className="flex flex-col items-center gap-3.5 text-center">
            <div className="relative w-full max-w-[320px] overflow-hidden rounded-2xl border border-white/20 bg-white/10 p-2 backdrop-blur-xl shadow-[0_20px_50px_-16px_rgba(0,0,0,0.65)]">
              <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-slate-950">
                <video
                  ref={contactVideoRef}
                  autoPlay
                  loop
                  muted={isVideoMuted}
                  playsInline
                  preload="auto"
                  poster={contactPosterUrl}
                  aria-label={`فيديو تعريفي للمبرمج ${content.brandName}`}
                  onPlay={() => setIsVideoPaused(false)}
                  onPause={() => setIsVideoPaused(true)}
                  onClick={handleToggleVideoPlay}
                  className="h-full w-full object-cover object-top cursor-pointer"
                >
                  <source src={contactVideoUrl} type="video/mp4" />
                </video>

                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />

                <div className="absolute inset-x-2.5 bottom-2.5 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleToggleVideoSound}
                    aria-label={isVideoMuted ? 'تشغيل صوت الفيديو' : 'كتم صوت الفيديو'}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-white/25 bg-black/60 px-3 py-1.5 text-[11px] font-medium text-white backdrop-blur-md transition-colors hover:bg-black/80 cursor-pointer"
                  >
                    {isVideoMuted ? (
                      <>
                        <VolumeX className="h-3.5 w-3.5 text-amber-200" />
                        <span>تشغيل الصوت</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3.5 w-3.5 text-emerald-300" />
                        <span>كتم</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleVideoPlay}
                    aria-label={isVideoPaused ? 'تشغيل الفيديو' : 'إيقاف الفيديو مؤقتاً'}
                    className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-full border border-white/25 bg-black/60 text-white backdrop-blur-md transition-colors hover:bg-black/80 cursor-pointer"
                  >
                    {isVideoPaused ? (
                      <Play className="h-3.5 w-3.5" />
                    ) : (
                      <Pause className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div>
              <h2 className="font-display text-lg font-bold text-white">
                {content.brandName}
              </h2>
              <p className="mt-0.5 text-xs text-slate-300">{content.about.role}</p>
            </div>
          </div>

          <div className="mt-6 space-y-4 border-t border-white/10 pt-5 text-sm">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 text-slate-200 min-w-0">
                  <Mail className="h-4 w-4 shrink-0 text-blue-300" />
                  <a
                    href={`mailto:${content.contact.email}`}
                    dir="ltr"
                    className="font-mono text-xs sm:text-sm truncate transition-colors hover:text-blue-300"
                  >
                    {content.contact.email}
                  </a>
                </div>

                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className="btn-glass-secondary inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/20 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-300" />
                      <span>تم النسخ</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>نسخ</span>
                    </>
                  )}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(content.contact.email)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-glass-secondary inline-flex items-center gap-1 rounded-lg border border-blue-400/30 bg-blue-500/15 px-2.5 py-1.5 text-xs font-medium text-blue-200 hover:bg-blue-500/30 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>Gmail</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
                <a
                  href={`https://outlook.live.com/mail/0/deeplink/compose?to=${encodeURIComponent(content.contact.email)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-glass-secondary inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/20 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>Outlook</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
                <a
                  href={`https://compose.mail.yahoo.com/?to=${encodeURIComponent(content.contact.email)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-glass-secondary inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/20 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>Yahoo</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>

            <div className="flex items-center gap-2.5 text-slate-300">
              <MapPin className="h-4 w-4 shrink-0 text-amber-200" />
              <span className="text-xs sm:text-sm">{content.contact.location}</span>
            </div>

            {content.contact.socialLinks.length > 0 && (
              <div className="flex flex-wrap items-center gap-4 border-t border-white/10 pt-4 text-xs">
                {content.contact.socialLinks.map((lnk) => {
                  const safeUrl = sanitizeSafeUrl(lnk.url);
                  if (!safeUrl) return null;
                  return (
                    <a
                      key={lnk.id}
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-blue-300 transition-colors hover:text-white"
                    >
                      <span>{lnk.label}</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="glass-card flex-1 rounded-2xl p-6">
          <h3 className="font-display text-base font-bold text-white">
            آلية العمل والتنفيذ
          </h3>
          <ol className="mt-4 space-y-3 text-sm text-slate-300">
            {content.contact.workflowSteps.map((step, idx) => (
              <li key={idx}>{step}</li>
            ))}
          </ol>
        </div>
      </aside>
    </div>
  );
}
