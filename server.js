import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isReusableLicense, isTrustedHttpsUrl } from './lib/media-policy.js';
import { makeWritingMessages, validateWritingInput } from './lib/writing.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const port = Number(process.env.PORT || 3000);
const USER_AGENT = 'OpenScope/1.0 (non-AI reference and Commons media search)';
const CACHE_TTL = 10 * 60 * 1000;
const cache = new Map();
const requestWindows = new Map();
const writingWindows = new Map();
const MEDIA_API = 'https://commons.wikimedia.org/w/api.php';
const WIKI_API = 'https://en.wikipedia.org/w/api.php';
const adultContentPattern = /\b(porn(?:ography)?|erotica|xxx|hentai|nude|naked|explicit sexual|sexually explicit|sexual intercourse|sex toy|fetish|onlyfans|adult video|strip club|prostitut(?:e|ion))\b/i;
function isAdultContent(...values) { return values.some(value => adultContentPattern.test(String(value || ''))); }

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.get('/health', (_req, res) => res.json({ ok: true, service: 'openscope-reference-search' }));
app.use(express.json({ limit: '16kb' }));
app.use('/api', (req, res, next) => {
  const now = Date.now();
  const key = String(req.ip || 'unknown');
  const current = requestWindows.get(key);
  if (!current || current.until < now) requestWindows.set(key, { count: 1, until: now + 60_000 });
  else if (++current.count > 60) return res.status(429).json({ error: 'Search limit reached. Please wait a minute and try again.' });
  next();
});
app.use(express.static(path.join(__dirname, 'public'), { etag: true, maxAge: '5m' }));

app.post('/api/write', async (req, res) => {
  const key = String(req.ip || 'unknown');
  const now = Date.now();
  const current = writingWindows.get(key);
  if (!current || current.until < now) writingWindows.set(key, { count: 1, until: now + 60_000 });
  else if (++current.count > 5) return res.status(429).json({ error: 'Writing limit reached. Please wait a minute and try again.' });

  const checked = validateWritingInput(req.body);
  
  try {
    const endpoint = `${baseUrl.replace(/\/+$/, '')}/chat/completions`;

    const upstream = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify({
        model: 'gemini-3.8-flash',
        messages: makeWritingMessages(checked.value),
        max_tokens: checked.value.maxTokens
      }),
      signal: AbortSignal.timeout(45000)
    });

    const responseBody = await upstream.text();

    if (!upstream.ok) {
      console.error('Gemini API error:', upstream.status, responseBody.slice(0, 2000));
      return res.status(502).json({
        error: 'Gemini API error. Check server logs.'
      });
    }

    const data = JSON.parse(responseBody);
    const text = data?.choices?.[0]?.message?.content;

    if (typeof text !== 'string' || !text.trim()) {
      console.error('Gemini returned no text:', responseBody.slice(0, 2000));
      return res.status(502).json({
        error: 'The writing service returned no text.'
      });
    }

    if (isAdultContent(checked.value.topic, text)) {
      return res.status(422).json({
        error: 'This request may involve adult content.'
      });
    }

    res.json({
      text: text.trim(),
      format: checked.value.format,
      mode: checked.value.mode
    });

  } catch (error) {
    console.error('AI writing failed:', error.message);

    const timedOut =
      error?.name === 'TimeoutError' ||
      error?.name === 'AbortError';

    res.status(timedOut ? 504 : 502).json({
      error: timedOut
        ? 'Writing took too long. Please try again.'
        : 'The writing service is temporarily unavailable.'
    });
  }
  

function cleanQuery(value) {
  return String(value || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);
}
function escapeText(value) {
  return String(value || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'").replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/\s+/g, ' ').trim();
}
function metaValue(meta, key) { return escapeText(meta?.[key]?.value || ''); }
function safeHttps(value, hostSuffix) {
  return isTrustedHttpsUrl(value, hostSuffix) ? new URL(value).href : '';
}
function queryUrl(endpoint, params) {
  const url = new URL(endpoint);
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
  return url;
}
async function fetchJson(url) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' }, signal: AbortSignal.timeout(15_000) });
    let data;
    if (response.ok) {
      data = await response.json();
      if (!data.error) return data;
    }
    const apiCode = String(data?.error?.code || '');
    const isBusy = response.status === 429 || response.status === 503 || /ratelimit|maxlag|too-busy/i.test(apiCode);
    if (isBusy && attempt < 2) {
      const retrySeconds = Number(response.headers.get('retry-after'));
      const waitMs = Number.isFinite(retrySeconds) && retrySeconds > 0 ? Math.min(5000, retrySeconds * 1000) : 750 * (attempt + 1);
      await response.body?.cancel().catch(() => {});
      await new Promise(resolve => setTimeout(resolve, waitMs));
      continue;
    }
    const error = new Error(isBusy ? 'Wikimedia search is temporarily busy. Please wait briefly and try again.' : (data?.error?.info || `Reference service returned ${response.status}.`));
    error.status = isBusy ? 503 : 502;
    const retrySeconds = Number(response.headers.get('retry-after'));
    error.retryAfter = Number.isFinite(retrySeconds) && retrySeconds > 0 ? String(retrySeconds) : '10';
    throw error;
  }
  throw new Error('Reference service is temporarily unavailable.');
}
let commonsRequestQueue = Promise.resolve();
let lastCommonsRequestAt = 0;
function fetchCommonsJson(url) {
  const task = commonsRequestQueue.then(async () => {
    const delay = Math.max(0, 400 - (Date.now() - lastCommonsRequestAt));
    if (delay) await new Promise(resolve => setTimeout(resolve, delay));
    lastCommonsRequestAt = Date.now();
    return fetchJson(url);
  });
  commonsRequestQueue = task.catch(() => {});
  return task;
}
async function cached(key, load) {
  const hit = cache.get(key);
  if (hit && hit.until > Date.now()) return hit.value;
  if (hit) cache.delete(key);
  const value = await load();
  cache.set(key, { until: Date.now() + CACHE_TTL, value });
  if (cache.size > 200) cache.delete(cache.keys().next().value);
  return value;
}
function getInfoSearchUrl(query) {
  return queryUrl(WIKI_API, {
    action: 'query', format: 'json', formatversion: 2, generator: 'search', gsrsearch: query,
    gsrnamespace: 0, gsrlimit: 6, prop: 'extracts|pageimages|info', inprop: 'url', exintro: 1,
    explaintext: 1, exchars: 1000, piprop: 'thumbnail', pithumbsize: 640
  });
}
function getCommonsSearchUrl(query, limit) {
  return queryUrl(MEDIA_API, { action: 'query', format: 'json', formatversion: 2, list: 'search', srsearch: query, srnamespace: 6, srlimit: limit });
}
function getFileInfoUrl(titles, includeMetadata) {
  return queryUrl(MEDIA_API, {
    action: 'query', format: 'json', formatversion: 2, titles: titles.join('|'), prop: 'imageinfo',
    iiprop: includeMetadata ? 'url|size|mime|mediatype|extmetadata' : 'url|size|mime|mediatype',
    iiurlwidth: 560,
    ...(includeMetadata ? { iiextmetadatafilter: 'LicenseShortName|Artist|Credit|AttributionRequired|UsageTerms|LicenseUrl' } : {})
  });
}
function normalizeArticle(page) {
  const title = String(page.title || '');
  return {
    title,
    extract: escapeText(page.extract || '').slice(0, 1200),
    thumbnail: safeHttps(page.thumbnail?.source, 'wikimedia.org'),
    sourceUrl: safeHttps(page.fullurl, 'wikipedia.org') || `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(' ', '_'))}`
  };
}
function normalizeMedia(page) {
  const info = page.imageinfo?.[0];
  if (!info) return null;
  const mediatype = String(info.mediatype || '').toUpperCase();
  const isVideo = mediatype === 'VIDEO' || String(info.mime || '').toLowerCase().startsWith('video/');
  const meta = info.extmetadata || {};
  const license = metaValue(meta, 'LicenseShortName') || metaValue(meta, 'UsageTerms');
  const reusableLicense = isReusableLicense(license);
  const title = String(page.title || 'Media file');
  const fileName = title.replace(/^File:/i, '');
  return {
    title: fileName,
    mediaType: isVideo ? 'video' : 'image',
    mime: String(info.mime || ''),
    width: Number(info.width || 0),
    height: Number(info.height || 0),
    size: Number(info.size || 0),
    previewUrl: safeHttps(info.thumburl || info.url, 'wikimedia.org'),
    originalUrl: safeHttps(info.url, 'wikimedia.org'),
    sourceUrl: `https://commons.wikimedia.org/wiki/${encodeURIComponent(title.replaceAll(' ', '_'))}`,
    downloadTitle: title,
    license,
    licenseUrl: safeHttps(metaValue(meta, 'LicenseUrl'), 'creativecommons.org') || safeHttps(metaValue(meta, 'LicenseUrl'), 'wikimedia.org'),
    artist: metaValue(meta, 'Artist'),
    credit: metaValue(meta, 'Credit'),
    attributionRequired: metaValue(meta, 'AttributionRequired').toLowerCase() === 'true',
    downloadable: Boolean(reusableLicense && info.url && safeHttps(info.url, 'wikimedia.org'))
  };
}

app.get('/api/info', async (req, res) => {
  const query = cleanQuery(req.query.q);
  if (query.length < 2) return res.status(400).json({ error: 'Enter at least two characters to search.' });
  try {
    const result = await cached(`info:${query.toLowerCase()}`, async () => {
      const data = await fetchJson(getInfoSearchUrl(query));
      const articles = (data.query?.pages || []).map(normalizeArticle).filter(item => item.title && item.extract && !isAdultContent(query, item.title, item.extract));
      return { query, source: 'English Wikipedia', sourceUrl: 'https://en.wikipedia.org/', articles };
    });
    res.json(result);
  } catch (error) {
    if (error.retryAfter) res.setHeader('Retry-After', error.retryAfter);
    res.status(error.status || 502).json({ error: error.message || 'Reference search is temporarily unavailable.' });
  }
});

app.get('/api/media', async (req, res) => {
  const query = cleanQuery(req.query.q);
  const type = req.query.type === 'video' ? 'video' : 'image';
  if (query.length < 2) return res.status(400).json({ error: 'Enter at least two characters to search.' });
  try {
    const result = await cached(`${type}:${query.toLowerCase()}`, async () => {
      const mediaQuery = type === 'video' ? `${query} filetype:video` : query;
      const hitsData = await fetchCommonsJson(getCommonsSearchUrl(mediaQuery, type === 'video' ? 50 : 18));
      const hits = hitsData.query?.search || [];
      const titles = hits.map(hit => hit.title).filter(Boolean);
      if (!titles.length) return { query, type, source: 'Wikimedia Commons', results: [] };
      const infoData = await fetchCommonsJson(getFileInfoUrl(titles, type !== 'video'));
      const pages = infoData.query?.pages || [];
      let results = pages.map(normalizeMedia).filter(Boolean).filter(item => (type === 'video' ? item.mediaType === 'video' : item.mediaType === 'image') && !isAdultContent(query, item.title, item.artist, item.credit));
      if (type === 'video' && results.length) {
        const detailed = await fetchCommonsJson(getFileInfoUrl(results.slice(0, 12).map(item => `File:${item.title}`), true));
        const lookup = new Map((detailed.query?.pages || []).map(page => [page.title.replace(/^File:/i, ''), normalizeMedia(page)]));
        results = results.map(item => lookup.get(item.title) || item);
      }
      return { query, type, source: 'Wikimedia Commons', results: results.slice(0, 12) };
    });
    res.json(result);
  } catch (error) {
    if (error.retryAfter) res.setHeader('Retry-After', error.retryAfter);
    res.status(error.status || 502).json({ error: error.message || 'Media search is temporarily unavailable.' });
  }
});

app.get('/api/media/download', async (req, res) => {
  const title = String(req.query.title || '').trim().slice(0, 255);
  if (!/^File:[^\r\n]+$/i.test(title)) return res.status(400).json({ error: 'A valid Commons file title is required.' });
  try {
    const data = await fetchCommonsJson(getFileInfoUrl([title], true));
    const page = (data.query?.pages || [])[0];
    const media = page && normalizeMedia(page);
    if (!media?.downloadable || !media.originalUrl) return res.status(403).json({ error: 'This file has no verified reusable license label. Open the source page to review permissions.' });
    return res.redirect(302, media.originalUrl);
  } catch (error) {
    if (!res.headersSent) {
      if (error.retryAfter) res.setHeader('Retry-After', error.retryAfter);
      res.status(error.status || 502).json({ error: error.message || 'Download service is temporarily unavailable.' });
    }
  }
});

app.use((_req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.listen(port, '0.0.0.0', () => console.log(`OpenScope listening on ${port}`));
