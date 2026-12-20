const $ = (id) => document.getElementById(id);
const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;
document.querySelectorAll('[data-voice-target]').forEach((button) => {
  if (!SpeechRecognitionAPI) { button.disabled = true; button.title = 'Speech recognition is not supported in this browser. Try Chrome or Edge.'; return; }
  button.addEventListener('click', async () => {
    const target = $(button.dataset.voiceTarget);
    const status = button.dataset.voiceTarget === 'query' ? $('status') : $('writingStatus');
    const recognition = new SpeechRecognitionAPI();
    recognition.lang = navigator.language || 'en-US'; recognition.continuous = false; recognition.interimResults = false; recognition.maxAlternatives = 1;
    button.disabled = true; button.classList.add('is-listening'); button.setAttribute('aria-pressed', 'true');
    status.className = 'status-line loading'; status.textContent = 'Requesting microphone access…';
    recognition.onresult = (event) => {
      const transcript = String(event.results?.[0]?.[0]?.transcript || '').trim();
      if (!transcript) { status.textContent = 'No speech detected. Try again.'; return; }
      const command = transcript.toLowerCase().trim();
      if (/^(clear|erase) (search|query|brief|topic)$/.test(command)) { target.value = ''; status.className = 'status-line'; status.textContent = 'Cleared.'; return; }
      if (button.dataset.voiceTarget === 'query') {
        target.value = transcript.replace(/^search(?: for)?\s+/i, '').trim(); target.dispatchEvent(new Event('input', { bubbles: true }));
        status.className = 'status-line'; $('searchForm').requestSubmit();
      } else if (/^(generate|create|write) (it|this|the draft|writing)$/.test(command)) {
        status.className = 'status-line'; $('writingForm').requestSubmit();
      } else {
        target.value = target.value ? `${target.value.trim()} ${transcript}` : transcript;
        target.dispatchEvent(new Event('input', { bubbles: true })); target.focus(); status.className = 'status-line'; status.textContent = 'Voice input added. Say “generate writing” or use the button when ready.';
      }
    };
    recognition.onerror = (event) => {
      const messages = { 'not-allowed': 'Microphone access is blocked. Allow microphone access in your browser settings.', 'service-not-allowed': 'Speech recognition is blocked by this browser or network.', 'no-speech': 'No speech detected. Try again.', 'audio-capture': 'No microphone was found.' };
      status.className = 'status-line error'; status.textContent = messages[event.error] || `Speech recognition failed (${event.error || 'unknown error'}). Try again.`;
    };
    recognition.onend = () => { button.disabled = false; button.classList.remove('is-listening'); button.setAttribute('aria-pressed', 'false'); };
    try {
      if (!window.isSecureContext) throw new Error('secure-context');
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('microphone-unavailable');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      status.className = 'status-line loading'; status.textContent = 'Listening… Speak now.';
      recognition.start();
    } catch (error) {
      button.disabled = false; button.classList.remove('is-listening'); button.setAttribute('aria-pressed', 'false'); status.className = 'status-line error';
      status.textContent = error?.name === 'NotAllowedError' ? 'Microphone access was denied. Allow microphone access in your browser settings, then try again.' : error?.message === 'secure-context' ? 'Microphone access requires a secure HTTPS page.' : error?.name === 'NotFoundError' || error?.message === 'microphone-unavailable' ? 'No microphone is available in this browser or device.' : 'Could not access the microphone. Check browser permissions and try again.';
    }
  });
});
const state = { mode: 'info', query: '', request: 0 };
const sourceLabels = { info: 'Reference summaries · English Wikipedia', image: 'Openly licensed images · Wikimedia Commons', video: 'Openly licensed video files · Wikimedia Commons' };

function setMode(mode) {
  state.mode = mode;
  document.querySelectorAll('.mode-tab').forEach((tab) => {
    const active = tab.dataset.mode === mode;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-selected', String(active));
  });
  $('sourceNote').textContent = sourceLabels[mode];
  if (state.query) search();
  else $('status').textContent = mode === 'info' ? 'Search reference summaries from Wikipedia.' : `Search ${mode === 'image' ? 'licensed images' : 'video files'} from Wikimedia Commons.`;
}
function safeLink(url) {
  if (typeof url !== 'string' || !url.trim()) return '';
  try { const parsed = new URL(url, location.origin); return ['https:', 'http:'].includes(parsed.protocol) ? parsed.href : ''; }
  catch { return ''; }
}
function updateImageSearchLinks(query) {
  const panel = $('externalImageSearch');
  if (query.trim().length < 2) { panel.hidden = true; return; }
  const google = new URL('https://www.google.com/search');
  google.searchParams.set('tbm', 'isch'); google.searchParams.set('q', query);
  const pinterest = new URL('https://www.pinterest.com/search/pins/');
  pinterest.searchParams.set('q', query);
  $('googleImagesLink').href = google.href; $('pinterestSearchLink').href = pinterest.href; panel.hidden = false;
}
function makeAnchor(text, href, className = 'source-link') {
  const a = document.createElement('a'); a.className = className; a.textContent = text; a.href = safeLink(href) || '#';
  a.target = '_blank'; a.rel = 'noopener noreferrer'; return a;
}
function showEmpty(message) { const card = document.createElement('div'); card.className = 'empty-card'; card.textContent = message; $('results').replaceChildren(card); }
function renderInfo(data) {
  const articles = data.articles || []; $('results').replaceChildren();
  if (!articles.length) return showEmpty('No matching reference pages were found. Try a broader topic or different spelling.');
  const lead = articles[0]; const grid = document.createElement('div'); grid.className = 'info-grid';
  if (articles.length === 1) grid.style.gridTemplateColumns = '1fr';
  const leadCard = document.createElement('article'); leadCard.className = 'lead-card'; const copy = document.createElement('div'); copy.className = 'lead-copy';
  const kicker = document.createElement('div'); kicker.className = 'result-kicker'; kicker.textContent = 'REFERENCE OVERVIEW';
  const title = document.createElement('h2'); title.textContent = lead.title; const extract = document.createElement('p'); extract.textContent = lead.extract;
  copy.append(kicker, title, extract, makeAnchor('Read the Wikipedia source', lead.sourceUrl, 'article-link')); leadCard.append(copy);
  if (lead.thumbnail) { const img = document.createElement('img'); img.className = 'lead-image'; img.src = safeLink(lead.thumbnail); img.alt = `Illustration for ${lead.title}`; img.loading = 'lazy'; leadCard.append(img); }
  const stack = document.createElement('div'); stack.className = 'article-stack';
  articles.slice(1).forEach((article) => { const card = document.createElement('article'); card.className = 'article-card'; const h = document.createElement('h3'); h.textContent = article.title; const p = document.createElement('p'); p.textContent = article.extract; card.append(h, p, makeAnchor('Open source', article.sourceUrl)); stack.append(card); });
  grid.append(leadCard); if (articles.length > 1) grid.append(stack);
  const note = document.createElement('p'); note.className = 'media-disclaimer'; note.textContent = 'These are excerpts from English Wikipedia, not generated answers. Read the linked article and its citations to verify details and context.'; $('results').append(grid, note);
}
function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  const units = ['B', 'KB', 'MB', 'GB']; let n = bytes; let i = 0;
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; } return `${n.toFixed(i ? 1 : 0)} ${units[i]}`;
}
function makeMediaCard(item) {
  const card = document.createElement('article'); card.className = 'media-card'; const source = safeLink(item.sourceUrl);
  if (item.mediaType === 'video' && item.originalUrl) {
    const video = document.createElement('video'); video.className = 'media-preview video'; video.controls = true; video.preload = 'none'; video.playsInline = true;
    if (item.previewUrl) video.poster = safeLink(item.previewUrl);
    const sourceNode = document.createElement('source'); sourceNode.src = safeLink(item.originalUrl); sourceNode.type = item.mime || ''; video.append(sourceNode); video.append('Your browser may not support this Wikimedia video format. Use the source or download link.'); card.append(video);
  } else if (item.previewUrl) { const image = document.createElement('img'); image.className = 'media-preview'; image.src = safeLink(item.previewUrl); image.alt = item.title; image.loading = 'lazy'; card.append(image); }
  const body = document.createElement('div'); body.className = 'media-body'; const title = document.createElement('h3'); title.className = 'media-title'; title.textContent = item.title;
  const lic = document.createElement('p'); lic.className = 'license-row'; const mark = document.createElement('span'); mark.className = 'license-mark'; mark.textContent = '©'; mark.setAttribute('aria-hidden', 'true'); const licText = document.createElement('span'); licText.textContent = item.license ? `License: ${item.license}` : 'License details: open source page'; lic.append(mark, licText);
  const credit = document.createElement('p'); credit.className = 'credit-line'; const bits = []; if (item.artist) bits.push(`By ${item.artist}`); if (item.credit && item.credit !== item.artist) bits.push(item.credit); if (item.width && item.height) bits.push(`${item.width} × ${item.height}`); if (item.size) bits.push(formatBytes(item.size)); credit.textContent = bits.join(' · ') || 'Creator details on source page';
  const actions = document.createElement('div'); actions.className = 'media-actions'; actions.append(makeAnchor('Source & license', source, 'source-pill')); if (item.licenseUrl) actions.append(makeAnchor('License terms', item.licenseUrl, 'source-pill'));
  if (item.downloadable) { const download = document.createElement('a'); download.className = 'download-link'; download.textContent = item.mediaType === 'video' ? 'Open original video' : 'Open original image'; download.href = `/api/media/download?title=${encodeURIComponent(item.downloadTitle)}`; download.target = '_blank'; download.rel = 'noopener noreferrer'; download.setAttribute('aria-label', `${download.textContent}: ${item.title}`); actions.append(download); }
  else { const unavailable = document.createElement('span'); unavailable.className = 'source-pill'; unavailable.textContent = 'Review download rights'; actions.append(unavailable); }
  body.append(title, lic, credit, actions); card.append(body); return card;
}
function renderMedia(data) {
  const results = data.results || []; $('results').replaceChildren();
  if (!results.length) return showEmpty(`No matching ${data.type === 'video' ? 'video files' : 'images'} were found in Wikimedia Commons. Try another wording. Some topics have more images than video files.`);
  const note = document.createElement('p'); note.className = 'media-disclaimer'; note.textContent = 'Media is hosted by Wikimedia Commons. Check each file page for exact reuse terms and attribution requirements; a download link appears only when the API reports a recognizable license.';
  const grid = document.createElement('div'); grid.className = 'media-grid'; results.forEach((item) => grid.append(makeMediaCard(item))); $('results').append(note, grid);
}
async function search() {
  const query = $('query').value.trim();
  updateImageSearchLinks(query);
  if (query.length < 2) { $('query').focus(); $('status').textContent = 'Enter at least two characters to search.'; return; }
  state.query = query; const sequence = ++state.request; $('searchButton').disabled = true; $('status').className = 'status-line loading'; $('status').textContent = state.mode === 'info' ? 'Looking up reference pages…' : `Searching Wikimedia Commons ${state.mode === 'image' ? 'images' : 'video files'}…`; $('results').replaceChildren();
  try {
    const endpoint = state.mode === 'info' ? '/api/info' : `/api/media?type=${encodeURIComponent(state.mode)}`;
    const response = await fetch(`${endpoint}${endpoint.includes('?') ? '&' : '?'}q=${encodeURIComponent(query)}`, { headers: { Accept: 'application/json' } }); const data = await response.json();
    if (sequence !== state.request) return; if (!response.ok) throw new Error(data.error || 'Search is temporarily unavailable.'); $('status').className = 'status-line';
    const count = state.mode === 'info' ? data.articles.length : data.results.length; $('status').textContent = `${count} ${state.mode === 'info' ? 'reference pages' : state.mode === 'image' ? 'licensed images' : 'video files'} for “${query}” · ${data.source}`;
    if (state.mode === 'info') renderInfo(data); else renderMedia(data);
  } catch (error) { if (sequence !== state.request) return; $('status').className = 'status-line error'; $('status').textContent = error.message; showEmpty('Try again in a moment, or open the source sites directly.'); }
  finally { if (sequence === state.request) $('searchButton').disabled = false; }
}
async function generateWriting(event) {
  event.preventDefault(); const form = $('writingForm'); if (!form.reportValidity()) return;
  const payload = Object.fromEntries(new FormData(form)); const button = $('generateButton'); const status = $('writingStatus');
  button.disabled = true; status.className = 'status-line loading'; status.textContent = 'Creating your writing…'; $('writingOutputPanel').hidden = true;
  try {
    const response = await fetch('/api/write', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(payload) });
    const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Writing could not be generated.');
    $('writingOutput').textContent = data.text; $('outputMeta').textContent = `${data.mode === 'outline' ? 'Outline' : 'Draft'} · ${data.format}`;
    $('writingOutputPanel').hidden = false; status.className = 'status-line'; status.textContent = 'Your AI-generated text is ready. Review it before use.';
  } catch (error) { status.className = 'status-line error'; status.textContent = error.message; }
  finally { button.disabled = false; }
}

$('writingForm').addEventListener('submit', generateWriting);
$('copyOutput').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('writingOutput').textContent); $('copyOutput').textContent = 'Copied'; setTimeout(() => { $('copyOutput').textContent = 'Copy'; }, 1600); }
  catch { $('writingStatus').className = 'status-line error'; $('writingStatus').textContent = 'Copy was blocked by this browser. Select the text to copy it.'; }
});
$('downloadOutput').addEventListener('click', () => {
  const text = $('writingOutput').textContent; const blob = new Blob([text], { type: 'text/plain;charset=utf-8' }); const url = URL.createObjectURL(blob); const a = document.createElement('a');
  a.href = url; a.download = `openscope-${$('writingFormat').value}-${$('writingMode').value}.txt`; a.click(); URL.revokeObjectURL(url);
});
document.querySelectorAll('.mode-tab').forEach((tab) => tab.addEventListener('click', () => setMode(tab.dataset.mode)));
document.querySelectorAll('.topic-chip').forEach((chip) => chip.addEventListener('click', () => { $('query').value = chip.dataset.query; setMode(state.mode); search(); }));
$('searchForm').addEventListener('submit', (event) => { event.preventDefault(); search(); });
