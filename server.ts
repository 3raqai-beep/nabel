import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import {DEFAULT_SITE_CONTENT} from './src/data/portfolioData.ts';
import type {ContactMessage, SiteContent} from './src/types/cms.ts';
import {cleanText} from './src/utils/sanitize.ts';
import {
  CONTENT_FILE,
  MESSAGES_FILE,
  claimInitialAdminPasscode,
  createRateLimiter,
  createSessionToken,
  detectImageMagicBytes,
  ensureDataDirectories,
  extractBearerToken,
  getAdminAuthStatus,
  getEmergencyAuthStatus,
  requireAdminAuth,
  resetAuthRateLimit,
  resolveSafeUploadPath,
  revokeSessionToken,
  sanitizeSiteContent,
  securityHeadersMiddleware,
  setPrimaryPasscodeFromRecovery,
  updateClaimedPasscode,
  updateEmergencyPasscode,
  verifyAdminPasscode,
  verifyEmergencyPasscode,
  verifySessionToken,
} from './server/security.ts';
import {
  optimizeExistingOversizedAssets,
  optimizeUploadedImage,
  type ImageUploadTarget,
} from './server/imageOptimizer.ts';

ensureDataDirectories();

function loadSiteContent(): SiteContent {
  try {
    if (!fs.existsSync(CONTENT_FILE)) {
      fs.writeFileSync(
        CONTENT_FILE,
        JSON.stringify(DEFAULT_SITE_CONTENT, null, 2),
        'utf8',
      );
      return DEFAULT_SITE_CONTENT;
    }
    const raw = fs.readFileSync(CONTENT_FILE, 'utf8');
    return sanitizeSiteContent(JSON.parse(raw));
  } catch {
    return DEFAULT_SITE_CONTENT;
  }
}

function saveSiteContent(content: SiteContent): void {
  fs.writeFileSync(CONTENT_FILE, JSON.stringify(content, null, 2), 'utf8');
}

function loadMessages(): ContactMessage[] {
  try {
    if (!fs.existsSync(MESSAGES_FILE)) return [];
    const raw = fs.readFileSync(MESSAGES_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveMessages(messages: ContactMessage[]): void {
  fs.writeFileSync(MESSAGES_FILE, JSON.stringify(messages, null, 2), 'utf8');
}

async function startServer() {
  void optimizeExistingOversizedAssets();
  const app = express();
  const isProd = process.env.NODE_ENV === 'production';

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(securityHeadersMiddleware);
  app.use(express.json({limit: '12mb'}));

  const generalApiLimiter = createRateLimiter({
    name: 'api-general',
    windowMs: 60 * 1000,
    maxRequests: 120,
  });

  const authRateLimiter = createRateLimiter({
    name: 'auth',
    windowMs: 15 * 60 * 1000,
    maxRequests: 6,
    blockDurationMs: 15 * 60 * 1000,
  });

  const contactRateLimiter = createRateLimiter({
    name: 'contact',
    windowMs: 15 * 60 * 1000,
    maxRequests: 10,
  });

  app.use('/api', generalApiLimiter);

  // Public: Read current site content
  app.get('/api/content', (_req, res) => {
    res.json(loadSiteContent());
  });

  // Public: Submit contact form inquiry (saves locally + relays to owner email)
  app.post('/api/contact', contactRateLimiter, async (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;
    const name = cleanText(body.name, 120);
    const email = cleanText(body.email, 160);
    const projectType = cleanText(body.projectType, 120);
    const message = cleanText(body.message, 2000);

    if (!name || !email || !message) {
      res.status(400).json({
        error: 'يرجى تعبئة الاسم والبريد الإلكتروني وتفاصيل المشروع.',
      });
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({error: 'يرجى إدخال بريد إلكتروني صحيح.'});
      return;
    }

    const entry: ContactMessage = {
      id: `msg-${crypto.randomUUID().slice(0, 8)}`,
      name,
      email,
      projectType: projectType || 'استفسار عام',
      message,
      createdAt: new Date().toISOString(),
    };

    const existing = loadMessages();
    const updated = [entry, ...existing].slice(0, 200);
    saveMessages(updated);

    const currentContent = loadSiteContent();
    const recipientEmail = (currentContent.contact.email || '3raq.ai@gmail.com').trim();
    const siteOrigin =
      typeof req.headers.origin === 'string' && req.headers.origin.startsWith('http')
        ? req.headers.origin
        : `https://${req.get('host') || '3raqai-beep.github.io'}`;

    let emailSent = false;
    let needsActivation = false;

    try {
      const payload = new URLSearchParams({
        name,
        email,
        _replyto: email,
        _subject: `رسالة جديدة من موقع ${currentContent.brandName}: ${entry.projectType}`,
        projectType: entry.projectType,
        message,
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
            Origin: siteOrigin,
            Referer: `${siteOrigin}/`,
          },
          body: payload.toString(),
          signal: AbortSignal.timeout(8000),
        },
      );

      if (fsRes.ok) {
        const fsData = (await fsRes.json().catch(() => ({}))) as {
          success?: boolean | string;
          message?: string;
        };
        if (fsData.success === true || fsData.success === 'true') {
          emailSent = true;
        } else if (
          typeof fsData.message === 'string' &&
          fsData.message.toLowerCase().includes('activat')
        ) {
          needsActivation = true;
        }
      }
    } catch {
      // Saved locally in messages.json; client can still retry or offer direct compose links
    }

    res.status(201).json({
      ok: true,
      emailSent,
      needsActivation,
    });
  });

  // Public: Check whether owner passcode is configured (env / claimed / unclaimed)
  app.get('/api/admin/status', (_req, res) => {
    const emergency = getEmergencyAuthStatus();
    res.json({
      ...getAdminAuthStatus(),
      emergencyConfigured: emergency.configured,
      emergencyMode: emergency.mode,
    });
  });

  // First-run setup: atomically claim owner passcode if unclaimed & ADMIN_PASSCODE unset
  app.post('/api/admin/setup', authRateLimiter, (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;
    const passcode = typeof body.passcode === 'string' ? body.passcode : '';

    const result = claimInitialAdminPasscode(passcode);
    if (!result.ok) {
      res.status(400).json({error: result.error});
      return;
    }

    resetAuthRateLimit(req);
    const session = createSessionToken({recovery: false});
    res.status(201).json({
      token: session.token,
      expiresAt: session.expiresAt,
      mode: 'claimed',
      recovery: false,
    });
  });

  // Admin Login (supports both primary passcode and hidden emergency passcode)
  app.post('/api/admin/login', authRateLimiter, (req, res) => {
    const status = getAdminAuthStatus();
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;
    const passcode = typeof body.passcode === 'string' ? body.passcode : '';

    if (passcode && status.mode !== 'unclaimed' && verifyAdminPasscode(passcode)) {
      resetAuthRateLimit(req);
      const session = createSessionToken({recovery: false});
      res.json({
        token: session.token,
        expiresAt: session.expiresAt,
        mode: status.mode,
        recovery: false,
      });
      return;
    }

    if (passcode && verifyEmergencyPasscode(passcode)) {
      resetAuthRateLimit(req);
      const session = createSessionToken({recovery: true});
      res.json({
        token: session.token,
        expiresAt: session.expiresAt,
        mode: status.mode,
        recovery: true,
      });
      return;
    }

    if (status.mode === 'unclaimed') {
      res.status(409).json({
        error: 'يرجى تعيين كلمة مرور المالك أولاً.',
        requiresSetup: true,
      });
      return;
    }

    res.status(401).json({error: 'كلمة المرور غير صحيحة.'});
  });

  // Emergency Reset: Reset primary passcode using the hidden emergency passcode
  app.post('/api/admin/emergency-reset', authRateLimiter, (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;
    const emergencyPasscode =
      typeof body.emergencyPasscode === 'string' ? body.emergencyPasscode : '';
    const newPasscode =
      typeof body.newPasscode === 'string' ? body.newPasscode : '';

    if (!verifyEmergencyPasscode(emergencyPasscode)) {
      res.status(401).json({error: 'رمز الطوارئ غير صحيح.'});
      return;
    }

    const result = setPrimaryPasscodeFromRecovery(newPasscode);
    if (!result.ok) {
      res.status(400).json({error: result.error});
      return;
    }

    resetAuthRateLimit(req);
    const nextSession = createSessionToken({recovery: false});
    res.json({
      ok: true,
      token: nextSession.token,
      expiresAt: nextSession.expiresAt,
      mode: 'claimed',
      recovery: false,
    });
  });

  // Admin Logout (revokes current session token)
  app.post('/api/admin/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) {
      revokeSessionToken(token);
    }
    res.json({ok: true});
  });

  // Admin: Verify active session
  app.get('/api/admin/session', requireAdminAuth, (req, res) => {
    const token = extractBearerToken(req);
    const session = token ? verifySessionToken(token) : null;
    res.json({
      authenticated: true,
      recovery: Boolean(session?.recovery),
      ...getAdminAuthStatus(),
      emergencyMode: getEmergencyAuthStatus().mode,
    });
  });

  // Admin: Change primary passcode (recovery sessions can set a new one without old passcode)
  app.post('/api/admin/change-password', requireAdminAuth, (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;
    const currentPasscode =
      typeof body.currentPasscode === 'string' ? body.currentPasscode : '';
    const newPasscode =
      typeof body.newPasscode === 'string' ? body.newPasscode : '';

    const oldToken = extractBearerToken(req);
    const session = oldToken ? verifySessionToken(oldToken) : null;
    const status = getAdminAuthStatus();

    const result = session?.recovery
      ? setPrimaryPasscodeFromRecovery(newPasscode)
      : status.mode === 'unclaimed'
        ? claimInitialAdminPasscode(newPasscode)
        : updateClaimedPasscode(currentPasscode, newPasscode);

    if (!result.ok) {
      res.status(400).json({error: result.error});
      return;
    }

    if (oldToken) revokeSessionToken(oldToken);
    const nextSession = createSessionToken({recovery: false});
    res.json({
      ok: true,
      token: nextSession.token,
      expiresAt: nextSession.expiresAt,
      mode: 'claimed',
      recovery: false,
    });
  });

  // Admin: Update hidden emergency passcode
  app.post(
    '/api/admin/change-emergency-password',
    requireAdminAuth,
    (req, res) => {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
        string,
        unknown
      >;
      const currentPasscode =
        typeof body.currentPasscode === 'string' ? body.currentPasscode : '';
      const newEmergencyPasscode =
        typeof body.newEmergencyPasscode === 'string'
          ? body.newEmergencyPasscode
          : '';

      const token = extractBearerToken(req);
      const session = token ? verifySessionToken(token) : null;
      const status = getAdminAuthStatus();

      if (!session?.recovery && status.mode !== 'unclaimed') {
        if (!verifyAdminPasscode(currentPasscode)) {
          res.status(400).json({error: 'الرمز السري الحالي غير صحيح.'});
          return;
        }
      }

      const result = updateEmergencyPasscode(newEmergencyPasscode);
      if (!result.ok) {
        res.status(400).json({error: result.error});
        return;
      }

      res.json({ok: true});
    },
  );

  // Admin: Update full site content
  app.put('/api/admin/content', requireAdminAuth, (req, res) => {
    const sanitized = sanitizeSiteContent(req.body);
    saveSiteContent(sanitized);
    res.json(sanitized);
  });

  // Admin: Reset site content to defaults
  app.post('/api/admin/content/reset', requireAdminAuth, (_req, res) => {
    saveSiteContent(DEFAULT_SITE_CONTENT);
    res.json(DEFAULT_SITE_CONTENT);
  });

  // Admin: Safe Image Upload with Magic-Byte Verification, Sharp WebP Optimization & Path Confinement
  app.post('/api/admin/upload', requireAdminAuth, async (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;
    const rawDataUrl = typeof body.dataUrl === 'string' ? body.dataUrl.trim() : '';
    const target: ImageUploadTarget =
      body.target === 'backdrop' || body.target === 'portrait'
        ? body.target
        : 'card';

    const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=\s]+)$/i.exec(
      rawDataUrl,
    );
    if (!match) {
      res.status(400).json({
        error: 'صيغة الصورة غير مدعومة. المسموح فقط: PNG، JPEG، WebP.',
      });
      return;
    }

    const base64Payload = match[2].replace(/\s+/g, '');
    const inputBuffer = Buffer.from(base64Payload, 'base64');

    if (inputBuffer.length === 0 || inputBuffer.length > 8 * 1024 * 1024) {
      res.status(400).json({
        error: 'حجم الصورة يجب أن يكون أقل من 8 ميغابايت.',
      });
      return;
    }

    const magic = detectImageMagicBytes(inputBuffer);
    if (!magic) {
      res.status(400).json({
        error: 'الملف المرفوع لا يطابق توقيع صورة صالحة.',
      });
      return;
    }

    try {
      const optimized = await optimizeUploadedImage(inputBuffer, target);
      ensureDataDirectories();
      const filename = `img_${crypto.randomUUID().replace(/-/g, '')}${optimized.ext}`;
      const targetPath = resolveSafeUploadPath(filename);
      if (!targetPath) {
        res.status(400).json({error: 'اسم ملف غير صالح.'});
        return;
      }

      fs.writeFileSync(targetPath, optimized.buffer);
      res.status(201).json({
        url: `/uploads/${filename}`,
        filename,
        size: optimized.buffer.length,
        width: optimized.width,
        height: optimized.height,
        optimized: true,
      });
    } catch {
      res.status(400).json({
        error: 'تعذر تحويل الصورة أو قراءة بياناتها بشكل سليم.',
      });
    }
  });

  // Admin: List uploaded media files safely
  app.get('/api/admin/uploads', requireAdminAuth, (_req, res) => {
    ensureDataDirectories();
    try {
      const files = fs.readdirSync(path.resolve(process.cwd(), 'data', 'uploads'));
      const items = files
        .map((filename) => {
          const resolved = resolveSafeUploadPath(filename);
          if (!resolved) return null;
          const stat = fs.statSync(resolved);
          if (!stat.isFile()) return null;
          return {
            filename,
            url: `/uploads/${filename}`,
            size: stat.size,
            createdAt: stat.mtime.toISOString(),
            mtimeMs: stat.mtimeMs,
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null)
        .sort((a, b) => b.mtimeMs - a.mtimeMs)
        .map(({filename, url, size, createdAt}) => ({
          filename,
          url,
          size,
          createdAt,
        }));
      res.json(items);
    } catch {
      res.json([]);
    }
  });

  // Admin: Delete an uploaded image safely with path confinement
  app.delete('/api/admin/uploads/:filename', requireAdminAuth, (req, res) => {
    const resolved = resolveSafeUploadPath(req.params.filename || '');
    if (!resolved || !fs.existsSync(resolved)) {
      res.status(404).json({error: 'الصورة غير موجودة.'});
      return;
    }
    try {
      fs.unlinkSync(resolved);
      res.json({ok: true});
    } catch {
      res.status(500).json({error: 'تعذر حذف الملف من الخادم.'});
    }
  });

  // Admin: Read & Delete contact messages
  app.get('/api/admin/messages', requireAdminAuth, (_req, res) => {
    res.json(loadMessages());
  });

  app.delete('/api/admin/messages/:id', requireAdminAuth, (req, res) => {
    const id = cleanText(req.params.id, 64);
    const messages = loadMessages();
    const filtered = messages.filter((m) => m.id !== id);
    saveMessages(filtered);
    res.json({ok: true});
  });

  // Serve uploaded images safely with nosniff & confinement
  app.get('/uploads/:filename', (req, res) => {
    const resolved = resolveSafeUploadPath(req.params.filename || '');
    if (!resolved || !fs.existsSync(resolved)) {
      res.status(404).end();
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(resolved);
  });

  const httpServer = http.createServer(app);

  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: {server: httpServer},
        hmr:
          process.env.DISABLE_HMR === 'true'
            ? false
            : {server: httpServer},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
