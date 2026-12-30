/**
 * Normalizes a user-entered URL to http:// or https://.
 * Adds https:// when no scheme is provided. Rejects non-http(s) schemes.
 */
export function normalizeHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;

  // Reject explicit non-http(s) schemes (e.g. javascript:, data:, ftp:, tel:).
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
    return null;
  }

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!parsed.hostname || !parsed.hostname.includes('.')) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function canonicalUrlKey(url: string): string {
  return url.trim().toLowerCase().replace(/\/+$/, '');
}

export function extractDomain(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./i, '');
  } catch {
    return url;
  }
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;|&#x27;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Fetches a page's <title> with a short timeout. Never throws — returns null on failure.
 */
export async function fetchPageTitle(url: string, timeoutMs = 4000): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    if (!res.ok) return null;
    const html = await res.text();
    const match = html.slice(0, 100_000).match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    if (!match?.[1]) return null;
    const decoded = decodeHtmlEntities(match[1]);
    return decoded.length > 0 ? decoded.slice(0, 180) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
