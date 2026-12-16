const ABILITY_ORDER = ['СИЛ', 'ЛОВ', 'ТЕЛ', 'ИНТ', 'МДР', 'ХАР'];
const ABILITY_TITLE_MAP = {
  'сила': 'СИЛ',
  'ловкость': 'ЛОВ',
  'телосложение': 'ТЕЛ',
  'интеллект': 'ИНТ',
  'мудрость': 'МДР',
  'харизма': 'ХАР'
};

function extractAbilitiesMap(clone) {
  const container = clone.querySelector('li.abilities, ul.abilities, .abilities');
  let source = container || clone;
  const map = {};
  const stats = [...source.querySelectorAll('.stat, [title]')]
    .filter(el => el.matches('.stat') || ABILITY_TITLE_MAP[(el.getAttribute('title') || '').toLowerCase()]);
  for (const st of stats) {
    const title = (st.getAttribute('title') || '').toLowerCase().trim();
    const code = ABILITY_TITLE_MAP[title];
    if (!code) continue;
    const divs = st.querySelectorAll(':scope > div');
    let value = '—', mod = '';
    if (divs.length >= 2) {
      const raw = (divs[1].textContent || '').replace(/\u00a0/g, ' ').trim();
      const m = raw.match(/^(-?\d{1,2})\s*(?:\(\s*([+\-−]?\d+)\s*\))?/);
      if (m) { value = m[1]; mod = m[2] || ''; }
    } else {
      const raw = (st.textContent || '').replace(/\u00a0/g, ' ');
      const m = raw.match(/(-?\d{1,2})\s*(?:\(\s*([+\-−]?\d+)\s*\))?/);
      if (m) { value = m[1]; mod = m[2] || ''; }
    }
    if (!(code in map)) map[code] = { value, mod };
  }
  return map;
}

function renderAbilities(clone) {
  const container = clone.querySelector('li.abilities, ul.abilities, .abilities');
  if (!container) return;
  const map = extractAbilitiesMap(clone);
  if (Object.keys(map).length < 3) return;
  const table = document.createElement('table');
  table.className = 'abilities';
  const head = ABILITY_ORDER.map(c => `<th>${c}</th>`).join('');
  const cells = ABILITY_ORDER.map(code => {
    const d = map[code];
    if (!d) return `<td><span class="ab-val">—</span></td>`;
    return `<td><span class="ab-val">${d.value}</span>${d.mod ? ` <span class="ab-mod">(${d.mod})</span>` : ''}</td>`;
  }).join('');
  table.innerHTML = `<tr>${head}</tr><tr>${cells}</tr>`;
  container.replaceWith(table);
}

function cleanClone(node) {
  const clone = node.cloneNode(true);
  clone.querySelectorAll('script,style,noscript,iframe,form,button,nav,footer,header,aside').forEach(x => x.remove());
  clone.querySelectorAll('.card-menu, .card__footer').forEach(x => x.remove());
  clone.querySelectorAll('a[href^="javascript:"], a[onclick]').forEach(x => x.remove());
  clone.querySelectorAll(
    'sup, .tooltip, .tooltipstered, .no-decor, ' +
    '.icon-dice, .svg, .rolled-hits, .skill-bonus-roll, ' +
    '[tooltip-for]'
  ).forEach(x => x.remove());
  clone.querySelectorAll('*').forEach(el => {
    [...el.attributes].forEach(a => {
      const n = a.name.toLowerCase();
      if (/^on/.test(n) || n === 'srcdoc') { el.removeAttribute(a.name); return; }
      if (n === 'style') el.removeAttribute('style');
      if ((n === 'href' || n === 'src') && /^\s*javascript:/i.test(a.value)) el.removeAttribute(a.name);
    });
    if (el.tagName === 'A') {
      const href = el.getAttribute('href');
      if (href && !href.startsWith('#')) {
        try { el.target = '_blank'; el.rel = 'noopener noreferrer'; } catch (e) {}
      }
    }
  });
  const all = [...clone.querySelectorAll('p,div,span,li')];
  for (let i = all.length - 1; i >= 0; i--) {
    const el = all[i];
    if (!el.parentNode) continue;
    if (el.querySelector('img,table,ul,ol,hr')) continue;
    const txt = (el.textContent || '').replace(/\u00a0/g, ' ').trim();
    if (txt === '') el.remove();
  }
  [...clone.querySelectorAll('br')].forEach(br => {
    const prev = br.previousSibling;
    if (!prev || prev.nodeName === 'BR' || (prev.nodeType === 3 && !prev.textContent.trim())) br.remove();
  });
  return clone;
}

const JUNK_SELECTOR_RE = /(^|[\s_-])(comment|comments|reply|replies|review|reviews|form|nav|menu|sidebar|footer|header|advert|ads?|banner|cookie|social|share|related|pagination|breadcrumb|widget|subscribe|newsletter|popup|modal|tooltip)([\s_-]|$)/i;

function looksLikeJunk(el) {
  const idc = ((el.id || '') + ' ' + (typeof el.className === 'string' ? el.className : '')).trim();
  return idc ? JUNK_SELECTOR_RE.test(idc) : false;
}

function looksLikeStatblock(el) {
  if (el.querySelector('ul.params, .params, .abilities, li.abilities, div.stat')) return true;
  const t = (el.innerText || el.textContent || '').toLowerCase();
  if (/класс доспех|armor class|хиты|hit points/.test(t)) return true;
  if (/скорост|speed/.test(t) && /(сила|ловкость|телосложение|интеллект|мудрость|харизма|strength|dexterity|constitution|intelligence|wisdom|charisma)/.test(t)) return true;
  const statLike = el.querySelectorAll('.stat, div.stat, [title]');
  let count = 0;
  for (const s of statLike) {
    const title = (s.getAttribute('title') || '').toLowerCase();
    if (/^(сила|ловкость|телосложение|интеллект|мудрость|харизма|strength|dexterity|constitution|intelligence|wisdom|charisma)$/.test(title)) count++;
  }
  return count >= 3;
}

function score(el) {
  const t = (el.innerText || el.textContent || '').toLowerCase();
  let s = Math.min(t.length / 180, 30);
  if (el.querySelector('ul.params,.params,.stat-block,.statblock,.abilities,li.abilities,div.stat')) s += 50;
  if (/класс доспех|armor class|хиты|hit points|сила|strength/.test(t)) s += 15;
  if (/действия|actions|особенности|traits|скорост|speed/.test(t)) s += 10;
  if (el.matches('.card-wrapper')) s += 12;
  if (t.length < 120) s -= 30;
  return s;
}

function discover(doc) {
  let found = [...doc.querySelectorAll('.card-wrapper,.stat-block,.statblock,[class*="monster-stat"]')];
  if (!found.length) {
    const all = [...doc.body.querySelectorAll('div,section,article')].filter(el => el.children.length > 2);
    found = all;
  }
  found = found.filter((el, i) => !found.some((other, j) => i !== j && other.contains(el) && score(other) >= score(el)));
  found = found.filter(el => !looksLikeJunk(el) && looksLikeStatblock(el));
  if (!found.length) found = [doc.body];
  return found.sort((a, b) => score(b) - score(a)).slice(0, 50);
}

function labelFor(el, i) {
  const h = el.querySelector('h1,h2,h3,.card-title,.name');
  let name = h?.textContent?.trim().replace(/\s+/g, ' ');
  if (!name) name = (el.innerText || '').trim().split('\n').find(x => x.trim()) || 'Блок ' + (i + 1);
  return name.slice(0, 90);
}
