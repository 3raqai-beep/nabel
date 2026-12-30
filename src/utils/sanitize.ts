export function sanitizeSafeUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  // Allow safe root-relative asset paths without traversal or protocol-relative //
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    if (trimmed.includes('..') || trimmed.includes('\\')) return '';
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function resolvePublicUrl(raw: unknown): string {
  const safe = sanitizeSafeUrl(raw);
  if (!safe) return '';
  if (safe.startsWith('/') && !safe.startsWith('//')) {
    const base =
      (typeof import.meta !== 'undefined' &&
        (import.meta as {env?: {BASE_URL?: string}}).env?.BASE_URL) ||
      '/';
    if (base && base !== '/') {
      const normalizedBase = base.endsWith('/') ? base : `${base}/`;
      if (!safe.startsWith(normalizedBase)) {
        return `${normalizedBase}${safe.slice(1)}`;
      }
    }
  }
  return safe;
}

export function cleanText(raw: unknown, maxLength = 500): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLength);
}
