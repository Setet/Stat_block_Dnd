/**
 * Cloudflare Worker proxy for Stat_block_Dnd.
 *
 * Purpose:
 * - Fetch dnd.su pages server-side (bypasses browser CORS restrictions)
 * - Return HTML to the GitHub Pages frontend
 * - Cache responses to reduce load and improve speed
 *
 * Deploy (quick):
 * 1) https://dash.cloudflare.com/ -> Workers & Pages -> Create Worker
 * 2) Paste this file contents
 * 3) Deploy
 * 4) Copy Worker URL into js/config.js (DND_SU_PROXY_URL)
 */

const ALLOWED_HOST_SUFFIXES = ['dnd.su'];
const CACHE_TTL_SECONDS = 60 * 60; // 1 hour
const FETCH_TIMEOUT_MS = 15000;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // CORS preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }

    if (request.method !== 'GET') {
      return json({ error: 'Method not allowed' }, 405, request);
    }

    if (url.pathname === '/' || url.pathname === '/health') {
      return json({ ok: true, service: 'statblock-dndsu-proxy' }, 200, request);
    }

    if (url.pathname !== '/fetch') {
      return json({ error: 'Not found. Use /fetch?url=https://dnd.su/...' }, 404, request);
    }

    const targetRaw = url.searchParams.get('url');
    if (!targetRaw) {
      return json({ error: 'Missing "url" query parameter' }, 400, request);
    }

    let target;
    try {
      target = normalizeTargetUrl(targetRaw);
    } catch (err) {
      return json({ error: err.message || 'Invalid URL' }, 400, request);
    }

    // Cache by normalized target URL
    const cache = caches.default;
    const cacheKey = new Request(new URL('/fetch?url=' + encodeURIComponent(target.toString()), url.origin).toString(), {
      method: 'GET'
    });

    const cached = await cache.match(cacheKey);
    if (cached) {
      const headers = new Headers(cached.headers);
      applyCors(headers, request);
      headers.set('X-Proxy-Cache', 'HIT');
      return new Response(cached.body, { status: cached.status, headers });
    }

    try {
      const html = await fetchTargetHtml(target.toString());

      const headers = new Headers({
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': `public, max-age=${CACHE_TTL_SECONDS}`,
        'X-Proxy-Cache': 'MISS'
      });
      applyCors(headers, request);

      const response = new Response(html, { status: 200, headers });
      ctx.waitUntil(cache.put(cacheKey, response.clone()));
      return response;
    } catch (err) {
      const status = err && err.status ? err.status : 502;
      return json({ error: err.message || 'Failed to fetch target page' }, status, request);
    }
  }
};

function normalizeTargetUrl(raw) {
  let u;
  try {
    u = new URL(String(raw).trim());
  } catch {
    throw new Error('Invalid target URL');
  }

  if (!/^https?:$/.test(u.protocol)) {
    throw new Error('Only http/https URLs are allowed');
  }

  const host = u.hostname.toLowerCase();
  const allowed = ALLOWED_HOST_SUFFIXES.some(suffix => host === suffix || host.endsWith('.' + suffix));
  if (!allowed) {
    throw new Error('Only dnd.su URLs are allowed');
  }

  // Normalize: strip hash (not needed for server fetch)
  u.hash = '';
  return u;
}

async function fetchTargetHtml(targetUrl) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort('timeout'), FETCH_TIMEOUT_MS);

  try {
    const res = await fetch(targetUrl, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; StatBlockDnDProxy/1.0; +https://github.com/Setet/Stat_block_Dnd)',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'ru,en;q=0.8'
      }
    });

    if (!res.ok) {
      const err = new Error(`Target responded with HTTP ${res.status}`);
      err.status = 502;
      throw err;
    }

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (contentType && !contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
      // Still try to read, but warn via error-like behavior only if clearly not HTML.
      // Some servers omit/ mislabel content-type.
    }

    const text = await res.text();
    if (!text || text.length < 100) {
      const err = new Error('Target page response is empty');
      err.status = 502;
      throw err;
    }

    return text;
  } catch (err) {
    if (err && String(err).includes('timeout')) {
      const e = new Error('Timeout while fetching target page');
      e.status = 504;
      throw e;
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}

function corsHeaders(request) {
  const headers = new Headers();
  applyCors(headers, request);
  headers.set('Access-Control-Allow-Methods', 'GET, OPTIONS');
  headers.set('Access-Control-Allow-Headers', 'Content-Type');
  headers.set('Access-Control-Max-Age', '86400');
  return headers;
}

function applyCors(headers, request) {
  // Public read-only proxy for a static GitHub Pages app.
  // If you want to restrict, replace "*" with your Pages origin.
  const origin = request.headers.get('Origin') || '*';
  headers.set('Access-Control-Allow-Origin', origin === 'null' ? '*' : origin);
  headers.set('Vary', 'Origin');
}

function json(data, status, request) {
  const headers = new Headers({ 'Content-Type': 'application/json; charset=utf-8' });
  applyCors(headers, request);
  return new Response(JSON.stringify(data), { status, headers });
}
