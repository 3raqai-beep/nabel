import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {NextFunction, Request, Response} from 'express';
import {
  DEFAULT_SITE_CONTENT,
  DEFAULT_SITE_PAGES,
} from '../src/data/portfolioData.ts';
import type {
  CapabilityGroup,
  CustomPageData,
  ExternalLink,
  HomeTopicCard,
  MetricItem,
  PortfolioItem,
  SectionHeaderContent,
  SiteContent,
  SitePageConfig,
  TimelineItem,
} from '../src/types/cms.ts';
import {cleanText, sanitizeSafeUrl} from '../src/utils/sanitize.ts';

export const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOAD_DIR = path.resolve(DATA_DIR, 'uploads');
export const AUTH_FILE = path.resolve(DATA_DIR, 'admin-auth.json');
export const EMERGENCY_AUTH_FILE = path.resolve(
  DATA_DIR,
  'admin-emergency.json',
);
export const CONTENT_FILE = path.resolve(DATA_DIR, 'cms-content.json');
export const MESSAGES_FILE = path.resolve(DATA_DIR, 'messages.json');

const SESSION_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const revokedTokens = new Map<string, number>();

interface StoredAuthRecord {
  salt: string;
  hash: string;
  claimedAt: string;
}

export interface SessionPayload {
  sub: 'owner';
  jti: string;
  iat: number;
  exp: number;
  recovery?: boolean;
}

interface RateBucket {
  count: number;
  resetAt: number;
  blockedUntil?: number;
}

const rateBuckets = new Map<string, RateBucket>();

export function ensureDataDirectories(): void {
  fs.mkdirSync(DATA_DIR, {recursive: true});
  fs.mkdirSync(UPLOAD_DIR, {recursive: true});
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

export function createRateLimiter(options: {
  name: string;
  windowMs: number;
  maxRequests: number;
  blockDurationMs?: number;
}) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    const key = `${options.name}:${getClientIp(req)}`;
    const existing = rateBuckets.get(key);

    if (existing?.blockedUntil && existing.blockedUntil > now) {
      const waitSeconds = Math.ceil((existing.blockedUntil - now) / 1000);
      res.setHeader('Retry-After', String(waitSeconds));
      res.status(429).json({
        error: `تم تجاوز الحد المسموح من المحاولات. يرجى الانتظار ${waitSeconds} ثانية.`,
      });
      return;
    }

    if (!existing || existing.resetAt <= now) {
      rateBuckets.set(key, {
        count: 1,
        resetAt: now + options.windowMs,
      });
      next();
      return;
    }

    existing.count += 1;
    if (existing.count > options.maxRequests) {
      existing.blockedUntil = now + (options.blockDurationMs ?? options.windowMs);
      const waitSeconds = Math.ceil((existing.blockedUntil - now) / 1000);
      res.setHeader('Retry-After', String(waitSeconds));
      res.status(429).json({
        error: `تم حظر المحاولات مؤقتاً للحماية. يرجى المحاولة بعد ${waitSeconds} ثانية.`,
      });
      return;
    }

    next();
  };
}

export function resetAuthRateLimit(req: Request): void {
  const key = `auth:${getClientIp(req)}`;
  rateBuckets.delete(key);
}

export function securityHeadersMiddleware(
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.setHeader(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=()',
  );
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');

  if (process.env.NODE_ENV === 'production') {
    res.setHeader(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com",
        "img-src 'self' https: data: blob:",
        "connect-src 'self' https://formsubmit.co",
        "object-src 'none'",
        "base-uri 'self'",
      ].join('; '),
    );
  }

  next();
}

export function hashPassword(password: string): {salt: string; hash: string} {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return {salt, hash: derived};
}

function verifyScryptPassword(
  password: string,
  salt: string,
  storedHashHex: string,
): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(storedHashHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function timingSafeComparePlain(input: string, secret: string): boolean {
  const digestA = crypto.createHash('sha256').update(input, 'utf8').digest();
  const digestB = crypto.createHash('sha256').update(secret, 'utf8').digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function readStoredAuthRecord(): StoredAuthRecord | null {
  try {
    if (!fs.existsSync(AUTH_FILE)) return null;
    const raw = fs.readFileSync(AUTH_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredAuthRecord>;
    if (typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
      return {
        salt: parsed.salt,
        hash: parsed.hash,
        claimedAt: typeof parsed.claimedAt === 'string' ? parsed.claimedAt : '',
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function getAdminAuthStatus(): {
  mode: 'env' | 'claimed' | 'unclaimed';
  configured: boolean;
} {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass && envPass.length > 0 && !envPass.startsWith('MY_')) {
    return {mode: 'env', configured: true};
  }
  const stored = readStoredAuthRecord();
  if (stored) {
    return {mode: 'claimed', configured: true};
  }
  return {mode: 'unclaimed', configured: false};
}

export function claimInitialAdminPasscode(passcode: string): {
  ok: boolean;
  error?: string;
} {
  const status = getAdminAuthStatus();
  if (status.mode !== 'unclaimed') {
    return {ok: false, error: 'تم إعداد كلمة مرور المالك مسبقاً.'};
  }

  if (passcode.length < 8 || passcode.length > 128) {
    return {
      ok: false,
      error: 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.',
    };
  }

  ensureDataDirectories();
  const {salt, hash} = hashPassword(passcode);
  const record: StoredAuthRecord = {
    salt,
    hash,
    claimedAt: new Date().toISOString(),
  };

  try {
    // Atomic exclusive create prevents race-condition overwrites
    fs.writeFileSync(AUTH_FILE, JSON.stringify(record, null, 2), {
      encoding: 'utf8',
      mode: 0o600,
      flag: 'wx',
    });
    return {ok: true};
  } catch {
    return {ok: false, error: 'تم إعداد كلمة المرور بالفعل.'};
  }
}

export function verifyAdminPasscode(passcode: string): boolean {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass && envPass.length > 0 && !envPass.startsWith('MY_')) {
    return timingSafeComparePlain(passcode, envPass);
  }
  const stored = readStoredAuthRecord();
  if (!stored) return false;
  return verifyScryptPassword(passcode, stored.salt, stored.hash);
}

function readStoredEmergencyRecord(): StoredAuthRecord | null {
  try {
    if (!fs.existsSync(EMERGENCY_AUTH_FILE)) return null;
    const raw = fs.readFileSync(EMERGENCY_AUTH_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredAuthRecord>;
    if (typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
      return {
        salt: parsed.salt,
        hash: parsed.hash,
        claimedAt: typeof parsed.claimedAt === 'string' ? parsed.claimedAt : '',
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function getEmergencyAuthStatus(): {
  mode: 'env' | 'stored' | 'unconfigured';
  configured: boolean;
} {
  const envEmergency = process.env.ADMIN_EMERGENCY_PASSCODE?.trim();
  if (
    envEmergency &&
    envEmergency.length > 0 &&
    !envEmergency.startsWith('MY_')
  ) {
    return {mode: 'env', configured: true};
  }
  const stored = readStoredEmergencyRecord();
  if (stored) {
    return {mode: 'stored', configured: true};
  }
  return {mode: 'unconfigured', configured: false};
}

export function verifyEmergencyPasscode(passcode: string): boolean {
  if (!passcode) return false;
  const envEmergency = process.env.ADMIN_EMERGENCY_PASSCODE?.trim();
  if (
    envEmergency &&
    envEmergency.length > 0 &&
    !envEmergency.startsWith('MY_')
  ) {
    return timingSafeComparePlain(passcode, envEmergency);
  }
  const stored = readStoredEmergencyRecord();
  if (!stored) return false;
  return verifyScryptPassword(passcode, stored.salt, stored.hash);
}

export function setPrimaryPasscodeFromRecovery(newPasscode: string): {
  ok: boolean;
  error?: string;
} {
  const status = getAdminAuthStatus();
  if (status.mode === 'env') {
    return {
      ok: false,
      error: 'كلمة المرور مُدارة حالياً عبر إعدادات البيئة (ADMIN_PASSCODE).',
    };
  }
  if (newPasscode.length < 8 || newPasscode.length > 128) {
    return {
      ok: false,
      error: 'يجب أن تتكون كلمة المرور الجديدة من 8 أحرف على الأقل.',
    };
  }

  ensureDataDirectories();
  const {salt, hash} = hashPassword(newPasscode);
  const record: StoredAuthRecord = {
    salt,
    hash,
    claimedAt: new Date().toISOString(),
  };
  fs.writeFileSync(AUTH_FILE, JSON.stringify(record, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
  return {ok: true};
}

export function updateEmergencyPasscode(
  newEmergencyPasscode: string,
): {ok: boolean; error?: string} {
  const emergencyStatus = getEmergencyAuthStatus();
  if (emergencyStatus.mode === 'env') {
    return {
      ok: false,
      error:
        'رمز الطوارئ مُدار حالياً عبر إعدادات البيئة (ADMIN_EMERGENCY_PASSCODE).',
    };
  }
  if (
    newEmergencyPasscode.length < 8 ||
    newEmergencyPasscode.length > 128
  ) {
    return {
      ok: false,
      error: 'يجب أن يتكون رمز الطوارئ الجديد من 8 أحرف على الأقل.',
    };
  }

  ensureDataDirectories();
  const {salt, hash} = hashPassword(newEmergencyPasscode);
  const record: StoredAuthRecord = {
    salt,
    hash,
    claimedAt: new Date().toISOString(),
  };
  fs.writeFileSync(EMERGENCY_AUTH_FILE, JSON.stringify(record, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
  return {ok: true};
}

export function updateClaimedPasscode(
  currentPasscode: string,
  newPasscode: string,
): {ok: boolean; error?: string} {
  const status = getAdminAuthStatus();
  if (status.mode === 'env') {
    return {
      ok: false,
      error: 'كلمة المرور مُدارة حالياً عبر إعدادات البيئة (ADMIN_PASSCODE).',
    };
  }
  if (!verifyAdminPasscode(currentPasscode)) {
    return {ok: false, error: 'كلمة المرور الحالية غير صحيحة.'};
  }
  if (newPasscode.length < 8 || newPasscode.length > 128) {
    return {
      ok: false,
      error: 'يجب أن تتكون كلمة المرور الجديدة من 8 أحرف على الأقل.',
    };
  }

  ensureDataDirectories();
  const {salt, hash} = hashPassword(newPasscode);
  const record: StoredAuthRecord = {
    salt,
    hash,
    claimedAt: new Date().toISOString(),
  };
  fs.writeFileSync(AUTH_FILE, JSON.stringify(record, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
  return {ok: true};
}

function signTokenPayload(encodedPayload: string): string {
  return crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
}

export function createSessionToken(options?: {recovery?: boolean}): {
  token: string;
  expiresAt: number;
} {
  const now = Date.now();
  const payload: SessionPayload = {
    sub: 'owner',
    jti: crypto.randomUUID(),
    iat: now,
    exp: now + SESSION_TTL_MS,
    recovery: Boolean(options?.recovery),
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url',
  );
  const signature = signTokenPayload(encodedPayload);
  return {
    token: `${encodedPayload}.${signature}`,
    expiresAt: payload.exp,
  };
}

export function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = signTokenPayload(encodedPayload);
  const sigBufA = Buffer.from(providedSig, 'utf8');
  const sigBufB = Buffer.from(expectedSig, 'utf8');
  if (sigBufA.length !== sigBufB.length) return null;
  if (!crypto.timingSafeEqual(sigBufA, sigBufB)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8'),
    ) as Partial<SessionPayload>;

    if (
      parsed.sub !== 'owner' ||
      typeof parsed.jti !== 'string' ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }

    if (parsed.exp <= Date.now()) return null;

    // Clean expired revocations opportunistically
    const now = Date.now();
    for (const [id, exp] of revokedTokens.entries()) {
      if (exp <= now) revokedTokens.delete(id);
    }

    if (revokedTokens.has(parsed.jti)) return null;
    return parsed as SessionPayload;
  } catch {
    return null;
  }
}

export function revokeSessionToken(token: string): void {
  const payload = verifySessionToken(token);
  if (payload) {
    revokedTokens.set(payload.jti, payload.exp);
  }
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

export function requireAdminAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({error: 'غير مصرح. يرجى تسجيل الدخول أولاً.'});
    return;
  }
  const session = verifySessionToken(token);
  if (!session) {
    res.status(401).json({error: 'انتهت الجلسة أو أنها غير صالحة.'});
    return;
  }
  next();
}

export function detectImageMagicBytes(
  buffer: Buffer,
): {ext: '.png' | '.jpg' | '.webp'; mime: string} | null {
  if (buffer.length < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return {ext: '.png', mime: 'image/png'};
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return {ext: '.jpg', mime: 'image/jpeg'};
  }

  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return {ext: '.webp', mime: 'image/webp'};
  }

  return null;
}

export function resolveSafeUploadPath(filename: string): string | null {
  if (!/^[a-zA-Z0-9_-]+\.(png|jpg|webp)$/.test(filename)) {
    return null;
  }
  const resolvedPath = path.resolve(UPLOAD_DIR, filename);
  if (!resolvedPath.startsWith(UPLOAD_DIR + path.sep)) {
    return null;
  }
  return resolvedPath;
}

function sanitizeHeaderSection(
  raw: unknown,
  fallback: SectionHeaderContent,
): SectionHeaderContent {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    kicker: cleanText(input.kicker, 120) || fallback.kicker,
    title: cleanText(input.title, 200) || fallback.title,
    description: cleanText(input.description, 600) || fallback.description,
  };
}

const CUSTOM_PAGE_ID_RE = /^page-[a-z0-9-]{2,48}$/;

function sanitizeProjects(
  raw: unknown,
  validCustomIds: Set<string>,
): PortfolioItem[] {
  if (!Array.isArray(raw)) return DEFAULT_SITE_CONTENT.projects;
  const sanitized: PortfolioItem[] = [];

  for (const entry of raw.slice(0, 80)) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Record<string, unknown>;
    const rawSection = typeof item.section === 'string' ? item.section.trim() : '';
    const section =
      rawSection === 'designs' ||
      rawSection === 'software' ||
      rawSection === 'apps' ||
      (CUSTOM_PAGE_ID_RE.test(rawSection) && validCustomIds.has(rawSection))
        ? rawSection
        : 'software';

    const title = cleanText(item.title, 180);
    if (!title) continue;

    const visualType =
      item.visualType === 'image' ||
      item.visualType === 'ui-grid' ||
      item.visualType === 'architecture' ||
      item.visualType === 'mobile-ui'
        ? item.visualType
        : section === 'apps'
          ? 'mobile-ui'
          : section === 'designs'
            ? 'ui-grid'
            : 'architecture';

    const accentTone =
      item.accentTone === 'blue' ||
      item.accentTone === 'amber' ||
      item.accentTone === 'slate'
        ? item.accentTone
        : 'blue';

    const image = sanitizeSafeUrl(item.image);
    const liveUrl = sanitizeSafeUrl(item.liveUrl);
    const repoUrl = sanitizeSafeUrl(item.repoUrl);

    const deliverables = Array.isArray(item.deliverables)
      ? item.deliverables
          .map((d) => cleanText(d, 220))
          .filter(Boolean)
          .slice(0, 10)
      : [];

    const stack = Array.isArray(item.stack)
      ? item.stack
          .map((s) => cleanText(s, 60))
          .filter(Boolean)
          .slice(0, 12)
      : [];

    sanitized.push({
      id: cleanText(item.id, 64) || `prj-${crypto.randomUUID().slice(0, 8)}`,
      section,
      category: cleanText(item.category, 80) || 'عام',
      title,
      subtitle: cleanText(item.subtitle, 280),
      year: cleanText(item.year, 16) || '2026',
      client: cleanText(item.client, 120) || 'عمل مستقل',
      image: image || undefined,
      liveUrl: liveUrl || undefined,
      repoUrl: repoUrl || undefined,
      visualType: image ? 'image' : visualType,
      accentTone,
      summary: cleanText(item.summary, 1200),
      deliverables,
      stack,
      outcome: cleanText(item.outcome, 300),
      featured: Boolean(item.featured),
    });
  }

  return sanitized;
}

export function sanitizeSiteContent(raw: unknown): SiteContent {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const def = DEFAULT_SITE_CONTENT;

  const homeRaw = (
    input.home && typeof input.home === 'object' ? input.home : {}
  ) as Record<string, unknown>;
  const aboutRaw = (
    input.about && typeof input.about === 'object' ? input.about : {}
  ) as Record<string, unknown>;
  const contactRaw = (
    input.contact && typeof input.contact === 'object' ? input.contact : {}
  ) as Record<string, unknown>;

  const metrics: MetricItem[] = Array.isArray(homeRaw.metrics)
    ? homeRaw.metrics
        .slice(0, 8)
        .map((m) => {
          const item = (m && typeof m === 'object' ? m : {}) as Record<string, unknown>;
          return {
            value: cleanText(item.value, 24),
            label: cleanText(item.label, 80),
          };
        })
        .filter((m) => m.value && m.label)
    : def.home.metrics;

  const bioParagraphs = Array.isArray(aboutRaw.bioParagraphs)
    ? aboutRaw.bioParagraphs
        .map((p) => cleanText(p, 1500))
        .filter(Boolean)
        .slice(0, 8)
    : def.about.bioParagraphs;

  const timeline: TimelineItem[] = Array.isArray(aboutRaw.timeline)
    ? aboutRaw.timeline
        .slice(0, 10)
        .map((t) => {
          const item = (t && typeof t === 'object' ? t : {}) as Record<string, unknown>;
          return {
            period: cleanText(item.period, 40),
            title: cleanText(item.title, 140),
            detail: cleanText(item.detail, 400),
          };
        })
        .filter((t) => t.title)
    : def.about.timeline;

  const capabilities: CapabilityGroup[] = Array.isArray(aboutRaw.capabilities)
    ? aboutRaw.capabilities
        .slice(0, 8)
        .map((c) => {
          const item = (c && typeof c === 'object' ? c : {}) as Record<string, unknown>;
          return {
            area: cleanText(item.area, 100),
            items: Array.isArray(item.items)
              ? item.items.map((x) => cleanText(x, 80)).filter(Boolean).slice(0, 12)
              : [],
          };
        })
        .filter((c) => c.area)
    : def.about.capabilities;

  const workflowSteps = Array.isArray(contactRaw.workflowSteps)
    ? contactRaw.workflowSteps
        .map((s) => cleanText(s, 200))
        .filter(Boolean)
        .slice(0, 8)
    : def.contact.workflowSteps;

  const socialLinks: ExternalLink[] = Array.isArray(contactRaw.socialLinks)
    ? contactRaw.socialLinks
        .slice(0, 12)
        .map((l) => {
          const item = (l && typeof l === 'object' ? l : {}) as Record<string, unknown>;
          const url = sanitizeSafeUrl(item.url);
          const label = cleanText(item.label, 60);
          return {
            id: cleanText(item.id, 64) || `lnk-${crypto.randomUUID().slice(0, 8)}`,
            label,
            url,
          };
        })
        .filter((l) => l.label && l.url)
    : def.contact.socialLinks;

  const topics: HomeTopicCard[] = Array.isArray(homeRaw.topics)
    ? homeRaw.topics
        .slice(0, 6)
        .map((t) => {
          const item = (t && typeof t === 'object' ? t : {}) as Record<string, unknown>;
          const id: HomeTopicCard['id'] =
            item.id === 'designs' ||
            item.id === 'software' ||
            item.id === 'apps'
              ? item.id
              : 'software';
          return {
            id,
            title: cleanText(item.title, 100),
            subtitle: cleanText(item.subtitle, 260),
            meta: cleanText(item.meta, 140),
          };
        })
        .filter((t) => t.title)
    : (def.home.topics ?? []);

  const customPages: CustomPageData[] = Array.isArray(input.customPages)
    ? input.customPages
        .slice(0, 14)
        .map((cp) => {
          const item = (cp && typeof cp === 'object' ? cp : {}) as Record<
            string,
            unknown
          >;
          const rawId = typeof item.id === 'string' ? item.id.trim() : '';
          const id = CUSTOM_PAGE_ID_RE.test(rawId)
            ? rawId
            : `page-${crypto.randomUUID().slice(0, 8)}`;
          const title = cleanText(item.title, 200);
          const coverImage = sanitizeSafeUrl(item.coverImage);
          return {
            id,
            kicker: cleanText(item.kicker, 120) || 'قسم مخصص',
            title: title || 'صفحة جديدة',
            description: cleanText(item.description, 600),
            coverImage: coverImage || undefined,
            bodyText: cleanText(item.bodyText, 5000) || undefined,
          };
        })
    : [];

  // Deduplicate custom pages by id
  const uniqueCustomPages: CustomPageData[] = [];
  const customPageMap = new Map<string, CustomPageData>();
  for (const cp of customPages) {
    if (!customPageMap.has(cp.id)) {
      customPageMap.set(cp.id, cp);
      uniqueCustomPages.push(cp);
    }
  }
  const validCustomIds = new Set(customPageMap.keys());

  const builtinMap = new Map(DEFAULT_SITE_PAGES.map((p) => [p.id, p]));
  const seenPageIds = new Set<string>();
  const sanitizedPages: SitePageConfig[] = [];

  if (Array.isArray(input.pages)) {
    for (const entry of input.pages.slice(0, 24)) {
      if (!entry || typeof entry !== 'object') continue;
      const item = entry as Record<string, unknown>;
      const rawId = typeof item.id === 'string' ? item.id.trim() : '';
      if (!rawId || seenPageIds.has(rawId)) continue;

      const builtinDef = builtinMap.get(rawId);
      if (builtinDef) {
        seenPageIds.add(rawId);
        sanitizedPages.push({
          id: rawId,
          navLabel: cleanText(item.navLabel, 40) || builtinDef.navLabel,
          kind: 'builtin',
          visible: rawId === 'home' ? true : item.visible !== false,
        });
      } else if (CUSTOM_PAGE_ID_RE.test(rawId) && validCustomIds.has(rawId)) {
        seenPageIds.add(rawId);
        const cp = customPageMap.get(rawId);
        sanitizedPages.push({
          id: rawId,
          navLabel: cleanText(item.navLabel, 40) || cp?.title || 'صفحة جديدة',
          kind: 'custom',
          visible: item.visible !== false,
        });
      }
    }
  }

  // Ensure all builtin pages exist so older saved content migrates cleanly
  for (const defPage of DEFAULT_SITE_PAGES) {
    if (!seenPageIds.has(defPage.id)) {
      seenPageIds.add(defPage.id);
      if (defPage.id === 'home') {
        sanitizedPages.unshift({...defPage});
      } else {
        sanitizedPages.push({...defPage});
      }
    }
  }

  // Ensure any customPages entries are present in pages list
  for (const cp of uniqueCustomPages) {
    if (!seenPageIds.has(cp.id)) {
      seenPageIds.add(cp.id);
      sanitizedPages.push({
        id: cp.id,
        navLabel: cleanText(cp.title, 40) || 'صفحة جديدة',
        kind: 'custom',
        visible: true,
      });
    }
  }

  return {
    brandName: cleanText(input.brandName, 80) || def.brandName,
    backdropImage: sanitizeSafeUrl(input.backdropImage) || def.backdropImage,
    portraitImage: sanitizeSafeUrl(input.portraitImage) || def.portraitImage,
    pages: sanitizedPages,
    customPages: uniqueCustomPages,
    home: {
      kicker: cleanText(homeRaw.kicker, 140) || def.home.kicker,
      headline: cleanText(homeRaw.headline, 240) || def.home.headline,
      lead: cleanText(homeRaw.lead, 700) || def.home.lead,
      primaryCta: cleanText(homeRaw.primaryCta, 60) || def.home.primaryCta,
      secondaryCta: cleanText(homeRaw.secondaryCta, 60) || def.home.secondaryCta,
      marqueeText: cleanText(homeRaw.marqueeText, 300) || def.home.marqueeText,
      metrics: metrics.length > 0 ? metrics : def.home.metrics,
      topics: topics.length > 0 ? topics : def.home.topics,
    },
    designsHeader: sanitizeHeaderSection(input.designsHeader, def.designsHeader),
    softwareHeader: sanitizeHeaderSection(input.softwareHeader, def.softwareHeader),
    appsHeader: sanitizeHeaderSection(input.appsHeader, def.appsHeader),
    about: {
      kicker: cleanText(aboutRaw.kicker, 80) || def.about.kicker,
      title: cleanText(aboutRaw.title, 200) || def.about.title,
      role: cleanText(aboutRaw.role, 140) || def.about.role,
      location: cleanText(aboutRaw.location, 140) || def.about.location,
      bioParagraphs:
        bioParagraphs.length > 0 ? bioParagraphs : def.about.bioParagraphs,
      timeline: timeline.length > 0 ? timeline : def.about.timeline,
      capabilities:
        capabilities.length > 0 ? capabilities : def.about.capabilities,
    },
    contact: {
      kicker: cleanText(contactRaw.kicker, 80) || def.contact.kicker,
      title: cleanText(contactRaw.title, 200) || def.contact.title,
      description: cleanText(contactRaw.description, 600) || def.contact.description,
      email: cleanText(contactRaw.email, 160) || def.contact.email,
      location: cleanText(contactRaw.location, 160) || def.contact.location,
      workflowSteps:
        workflowSteps.length > 0 ? workflowSteps : def.contact.workflowSteps,
      socialLinks,
    },
    projects: sanitizeProjects(input.projects, validCustomIds),
  };
}
