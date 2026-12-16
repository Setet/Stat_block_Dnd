/* ========== Печать ========== */
printBtn.addEventListener('click', () => {
  if (previewBox.hidden) return;
  try {
    preview.contentWindow.focus();
    preview.contentWindow.print();
  } catch (e) {
    const w = window.open('', '_blank');
    if (w) {
      w.document.open();
      w.document.write(resultHtml);
      w.document.close();
      w.focus();
      setTimeout(() => w.print(), 300);
    }
  }
});

/* ========== Сборка ========== */
buildBtn.addEventListener('click', () => {
  const checked = [...candidateList.querySelectorAll('input[type=checkbox]:checked')].map(c => Number(c.value));
  const ids = checked.length ? checked : candidates.map((_, i) => i);
  if (!ids.length) return;

  const sheetHtmls = ids.map((idx, k) => {
    const c = candidates[idx];
    const clone = cleanClone(c.blockEl);
    renderAbilities(clone);
    return `<main class="sheet" data-sheet-id="${k}"><div class="sheet-content">${clone.innerHTML}</div></main>`;
  });

  const pagesHtml = [];
  for (let i = 0; i < sheetHtmls.length; i += 2) {
    const pair = sheetHtmls.slice(i, i + 2).join('\n');
    pagesHtml.push(`<div class="page-a4">${pair}</div>`);
  }
  const pagesCount = Math.ceil(ids.length / 2);

  resultHtml = `<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Статблоки D&D</title>
<style>
@page{size:A4 landscape;margin:0}
*{box-sizing:border-box}
html,body{margin:0;background:#ddd6cd;color:#29231f;font:12px/1.22 Georgia,"Times New Roman",serif}
.pages{display:block;padding:0;margin:0}
.page-a4{
  width:297mm;height:210mm;background:#fff;
  display:grid;grid-template-columns:148.5mm 148.5mm;
  margin:0;break-after:page;page-break-after:always;
}
.page-a4:last-child{break-after:auto;page-break-after:auto}
.sheet{
  width:148.5mm;height:210mm;padding:7mm 8mm;
  background:#fffdf9;overflow:hidden;display:flex;flex-direction:column;
  border-right:1px dashed #d8cbbd;
}
.page-a4 > .sheet:last-child{border-right:0}
.sheet-content{flex:1 1 auto;min-height:0;overflow:hidden}
h1,h2,h3,h4{color:#792727;font-family:Georgia,"Times New Roman",serif;margin:0}
h1{font-size:1.7em;line-height:1.1;margin:0 0 .25em;border-bottom:2px double #792727;padding-bottom:.25em}
h2{font-size:1.2em;margin:.45em 0 .15em;border-bottom:1px solid #b98d7c;padding-bottom:.08em}
h3{font-size:1.05em;margin:.35em 0 .15em}
p{margin:.15em 0} ul,ol{margin:.15em 0 .22em;padding-left:1.3em} li{margin:0}
a{color:#71302a} strong,b{color:#30251f}
table{border-collapse:collapse;max-width:100%;margin:.22em 0}
td,th{padding:.07em .3em;border:1px solid #d9cbbd}
hr{border:0;border-top:1px solid #b98d7c;margin:.35em 0}
img{max-width:100%;height:auto}
ul.params{list-style:none;padding-left:0;margin:0}
ul.params > li{padding:.07em 0;border-bottom:1px dotted #e2d6c8}
ul.params > li:last-child{border-bottom:0}
table.abilities{margin:.35em 0;width:100%;table-layout:fixed;text-align:center}
table.abilities th{background:#f3e9df;font-size:.85em;letter-spacing:.4px;padding:.06em 0;color:#5a1d1d;border:1px solid #c9b6a4}
table.abilities td{padding:.15em 0;font-weight:700;font-size:1.02em;border:1px solid #c9b6a4}
table.abilities .ab-mod{font-size:.85em;color:#71665d;font-weight:400}
@media print{
  @page{size:A4 landscape;margin:0}
  html,body{background:#fff;margin:0}
  .page-a4{box-shadow:none;margin:0}
}
</style></head>
<body>
<div class="pages">${pagesHtml.join('\n')}</div>
</body></html>`;

  empty.hidden = true;
  empty.style.display = 'none';
  previewBox.hidden = false;
  setPreviewSize(pagesCount);
  preview.srcdoc = resultHtml;

  const onLoad = async () => {
    preview.removeEventListener('load', onLoad);
    const sizes = await fitAllSheets(preview);
    let patched = resultHtml;
    sizes.forEach((s, i) => {
      if (typeof s === 'number' && s !== 12) {
        patched = patched.replace(
          new RegExp(`data-sheet-id="${i}"`),
          `data-sheet-id="${i}" style="font-size:${s}px"`
        );
      }
    });
    resultHtml = patched;
    const onLoad2 = () => {
      preview.removeEventListener('load', onLoad2);
      setPreviewSize(pagesCount);
    };
    preview.addEventListener('load', onLoad2);
    preview.srcdoc = resultHtml;
    statusEl.textContent = `Готово. Статблоков: ${ids.length}. Листов A4: ${pagesCount}. Шрифт: ${sizes.map(s => s + 'px').join(', ')}.`;
    printBtn.disabled = false;
  };
  preview.addEventListener('load', onLoad);
});

/* ========== События ========== */
fileInput.addEventListener('change', () => loadFiles(fileInput.files));

loadUrlBtn.addEventListener('click', loadFromUrl);
urlInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    loadFromUrl();
  }
});

checkAllBtn.addEventListener('click', () => {
  candidateList.querySelectorAll('input[type=checkbox]').forEach(c => c.checked = true);
  updateRemoveBtn();
});
uncheckAllBtn.addEventListener('click', () => {
  candidateList.querySelectorAll('input[type=checkbox]').forEach(c => c.checked = false);
  updateRemoveBtn();
});
candidateList.addEventListener('change', updateRemoveBtn);

removeSelectedBtn.addEventListener('click', () => {
  const toRemove = new Set(
    [...candidateList.querySelectorAll('input[type=checkbox]:checked')].map(c => Number(c.value))
  );
  if (!toRemove.size) return;
  candidates = candidates.filter((_, i) => !toRemove.has(i));
  renderCandidates();
  statusEl.textContent = candidates.length
    ? `Осталось блоков: ${candidates.length}.`
    : 'Список пуст — загрузите файл или ссылку.';
});

/* ========== Drag&drop ========== */
const drop = document.querySelector('.drop');
drop.addEventListener('dragover', e => { e.preventDefault(); drop.style.background = '#f1e8df'; });
drop.addEventListener('dragleave', () => drop.style.background = '#fbf8f3');
drop.addEventListener('drop', e => {
  e.preventDefault();
  drop.style.background = '#fbf8f3';
  if (e.dataTransfer.files.length) loadFiles(e.dataTransfer.files);
});
