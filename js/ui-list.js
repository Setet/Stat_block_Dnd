/* ========== Утилиты ========== */
function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* ========== Список кандидатов ========== */
function renderCandidates() {
  candidateList.innerHTML = '';
  if (!candidates.length) {
    candidateList.innerHTML = '<div class="hint" style="margin:8px 4px">Статблоки не найдены.</div>';
  } else {
    candidates.forEach((c, i) => {
      const id = 'cand' + i;
      const wrap = document.createElement('label');
      wrap.htmlFor = id;
      wrap.innerHTML =
        `<input type="checkbox" id="${id}" value="${i}" checked>` +
        `<span>${escapeHtml(c.label)}</span>`;
      candidateList.append(wrap);
    });
  }

  resetResults();
  buildBtn.disabled = candidates.length === 0;
  printBtn.disabled = true;
  updateRemoveBtn();
}

function updateRemoveBtn() {
  const anyChecked = !!candidateList.querySelector('input[type=checkbox]:checked');
  removeSelectedBtn.disabled = candidates.length === 0 || !anyChecked;
}

function resetResults() {
  resultHtml = '';
  previewBox.hidden = true;
  if (preview) preview.srcdoc = '';
  empty.hidden = false;
  empty.style.display = '';
}

/* ========== Загрузка файлов ========== */
async function loadFiles(fileList) {
  candidates = [];
  const files = [...fileList];
  if (!files.length) return;

  for (const f of files) {
    let txt;
    try { txt = await f.text(); } catch (e) { continue; }
    const doc = new DOMParser().parseFromString(txt, 'text/html');
    const found = discover(doc);
    found.forEach((el) => {
      candidates.push({ source: f.name, blockEl: el, label: labelFor(el, candidates.length) });
    });
  }

  renderCandidates();
  statusEl.textContent = `Найдено блоков: ${candidates.length} (из ${files.length} файл(ов)). Отметьте нужные.`;
}

/* ========== Загрузка по ссылке dnd.su ========== */
function getProxyBaseUrl() {
  const cfg = window.APP_CONFIG || {};
  const raw = String(cfg.DND_SU_PROXY_URL || '').trim();
  if (!raw) return '';
  return raw.replace(/\/+$/, '');
}

function buildProxyFetchUrl(proxyBase, targetUrl) {
  // Можно указать как базовый URL воркера, так и полный путь /fetch
  const base = proxyBase.endsWith('/fetch') ? proxyBase : (proxyBase + '/fetch');
  return base + '?url=' + encodeURIComponent(targetUrl);
}

function normalizeDndSuUrl(input) {
  const raw = String(input || '').trim();
  if (!raw) throw new Error('Ссылка пустая.');
  let url;
  try {
    url = new URL(raw);
  } catch (e) {
    throw new Error('Некорректная ссылка.');
  }
  if (!/^https?:$/i.test(url.protocol)) throw new Error('Поддерживаются только http/https ссылки.');
  const host = url.hostname.toLowerCase();
  if (host !== 'dnd.su' && host !== 'www.dnd.su' && !host.endsWith('.dnd.su')) {
    throw new Error('Поддерживаются только ссылки на dnd.su.');
  }
  return url.toString();
}

async function fetchTextWithTimeout(url, options = {}, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    if (!text || text.length < 100) throw new Error('Пустой ответ.');
    return text;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchHtmlFromUrl(url) {
  const proxyBase = getProxyBaseUrl();
  const attempts = [];

  // 1) Свой прокси (рекомендуется, стабильно)
  if (proxyBase) {
    attempts.push({
      name: 'Собственный прокси',
      url: buildProxyFetchUrl(proxyBase, url)
    });
  }

  // 2) Прямая загрузка (может не сработать из-за CORS, но попробовать дешево)
  attempts.push({ name: 'Прямая загрузка', url: url });

  // 3) Публичные CORS-прокси (резерв)
  attempts.push({
    name: 'Публичный прокси allorigins',
    url: 'https://api.allorigins.win/raw?url=' + encodeURIComponent(url)
  });
  attempts.push({
    name: 'Публичный прокси corsproxy.io',
    url: 'https://corsproxy.io/?url=' + encodeURIComponent(url)
  });

  const errors = [];
  for (const attempt of attempts) {
    try {
      const text = await fetchTextWithTimeout(attempt.url, {}, 15000);
      return { html: text, source: attempt.name };
    } catch (err) {
      const msg = err && err.name === 'AbortError' ? 'таймаут' : (err && err.message ? err.message : String(err));
      errors.push(`${attempt.name}: ${msg}`);
    }
  }

  const details = errors.length ? (' Попытки: ' + errors.join(' | ')) : '';
  throw new Error('Не удалось загрузить страницу.' + details);
}

async function loadFromUrl() {
  let url;
  try {
    url = normalizeDndSuUrl(urlInput.value);
  } catch (e) {
    statusEl.textContent = e.message;
    return;
  }

  statusEl.textContent = 'Загружаю страницу dnd.su...';
  loadUrlBtn.disabled = true;
  try {
    const { html: txt, source } = await fetchHtmlFromUrl(url);
    const doc = new DOMParser().parseFromString(txt, 'text/html');
    const found = discover(doc);
    if (!found.length) {
      statusEl.textContent = 'На странице не удалось найти статблоки. Попробуйте другую ссылку или загрузите HTML-файл вручную.';
      return;
    }

    candidates = found.map((el, i) => ({ source: url, blockEl: el, label: labelFor(el, i) }));
    renderCandidates();
    statusEl.textContent = `Загружено по ссылке (${source}): найдено блоков ${candidates.length}. Отметьте нужные.`;
  } catch (e) {
    const proxyHint = getProxyBaseUrl()
      ? ''
      : ' Настройте свой прокси в js/config.js (см. README и worker/cloudflare-worker.js) для стабильной работы.';
    statusEl.textContent = 'Не удалось загрузить ссылку. Скачайте страницу как HTML и загрузите файлом.' + proxyHint + ' ' + (e && e.message ? e.message : '');
  } finally {
    loadUrlBtn.disabled = false;
  }
}
