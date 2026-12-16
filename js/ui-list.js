/* ========== Утилиты ========== */
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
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
        <input type="checkbox" id="" value="" checked> +
        <span></span>;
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
  statusEl.textContent = Найдено блоков:  (из  файл(ов)). Отметьте нужные.;
}

/* ========== Загрузка по ссылке dnd.su ========== */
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

async function fetchHtmlFromUrl(url) {
  const attempts = [
    { url: url, options: {} },
    { url: 'https://api.allorigins.win/raw?url=' + encodeURIComponent(url), options: {} },
    { url: 'https://corsproxy.io/?url=' + encodeURIComponent(url), options: {} }
  ];

  let lastError = null;
  for (const attempt of attempts) {
    try {
      const res = await fetch(attempt.url, attempt.options);
      if (!res.ok) throw new Error(HTTP );
      const text = await res.text();
      if (!text || text.length < 100) throw new Error('Пустой ответ.');
      return text;
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error('Не удалось загрузить страницу.');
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
    const txt = await fetchHtmlFromUrl(url);
    const doc = new DOMParser().parseFromString(txt, 'text/html');
    const found = discover(doc);
    if (!found.length) {
      statusEl.textContent = 'На странице не удалось найти статблоки.';
      return;
    }

    candidates = found.map((el, i) => ({ source: url, blockEl: el, label: labelFor(el, i) }));
    renderCandidates();
    statusEl.textContent = Загружено по ссылке: найдено блоков . Отметьте нужные.;
  } catch (e) {
    statusEl.textContent = 'Не удалось загрузить ссылку. Попробуйте скачать HTML со страницы и загрузить файлом. (' + e.message + ')';
  } finally {
    loadUrlBtn.disabled = false;
  }
}