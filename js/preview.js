/* ========== Размеры A4 landscape ========== */
const MM_TO_PX = 96 / 25.4;
const A4_W = 297 * MM_TO_PX;
const A4_H = 210 * MM_TO_PX;

function setPreviewSize(pagesCount) {
  currentPagesCount = Math.max(1, pagesCount | 0);
  preview.style.width = A4_W + 'px';
  preview.style.height = (A4_H * currentPagesCount) + 'px';
  applyPreviewScale();
}

function applyPreviewScale() {
  if (previewBox.hidden) return;
  const boxW = previewBox.clientWidth;
  if (!boxW) return;
  const scale = Math.min(1, boxW / A4_W);
  previewScaler.style.transform = scale();
  previewScaler.style.width = A4_W + 'px';
  previewScaler.style.height = (A4_H * currentPagesCount) + 'px';
  previewBox.style.height = (A4_H * currentPagesCount * scale) + 'px';
}

window.addEventListener('resize', () => {
  clearTimeout(window._pvT);
  window._pvT = setTimeout(applyPreviewScale, 120);
});

/* ========== Подгонка шрифта в листах ========== */
function fitAllSheets(iframe) {
  return new Promise(resolve => {
    const doc = iframe.contentDocument;
    const sheets = [...doc.querySelectorAll('.sheet')];
    const sizes = [];
    const MIN = 6.5;
    const STEP = 0.25;

    for (const sheet of sheets) {
      const content = sheet.querySelector('.sheet-content');
      if (!content) { sizes.push(12); continue; }
      let size = 12;
      sheet.style.fontSize = size + 'px';
      let guard = 0;
      while (content.scrollHeight > sheet.clientHeight && size > MIN && guard++ < 200) {
        size -= STEP;
        sheet.style.fontSize = size + 'px';
      }
      sizes.push(Number(size.toFixed(2)));
    }

    resolve(sizes);
  });
}