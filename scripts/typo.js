// scripts/typo.js
// Schriften laden und Text in SVG-Pfade umwandeln.
// GitHub laedt in <img>-SVGs keine Webfonts. Als Pfad sieht die Schrift trotzdem ueberall gleich aus.

const fs = require('fs');
const path = require('path');
const opentype = require('opentype.js');
const { config: C, theme: T, ROOT } = require('./config');

// ---------- Schriften ----------
const fontFile = (pkg, w) => {
  const file = path.join(ROOT, 'node_modules', '@fontsource', pkg, 'files', `${pkg}-latin-${w}-normal.woff`);
  if (!fs.existsSync(file)) throw new Error(`Schrift fehlt: ${pkg} ${w} (ist sie in package.json?)`);
  return opentype.loadSync(file);
};
const serif = C.theme.fonts.display === 'fraunces';
const F = {
  body: fontFile(C.theme.fonts.body, 400),
  bodyMed: fontFile(C.theme.fonts.body, 500),
  bodySemi: fontFile(C.theme.fonts.body, 600),
  display: fontFile(C.theme.fonts.display, serif ? 500 : 600),
  displayBold: fontFile(C.theme.fonts.display, serif ? 600 : 700),
};

// Text -> <path>. anchor: start | middle | end. tracking = Extra-Abstand pro Zeichen.
function text(str, { font = F.body, size = 14, x = 0, y = 0, fill = T.text, anchor = 'start', tracking = 0, opacity } = {}) {
  str = String(str);
  const width = measure(str, font, size, tracking);
  let cx = anchor === 'middle' ? x - width / 2 : anchor === 'end' ? x - width : x;
  let d = '';
  if (!tracking) {
    d = font.getPath(str, cx, y, size).toPathData(2);
  } else {
    for (const ch of str) {
      d += font.getPath(ch, cx, y, size).toPathData(2);
      cx += font.getAdvanceWidth(ch, size) + tracking;
    }
  }
  return `<path d="${d}" fill="${fill}"${opacity ? ` opacity="${opacity}"` : ''}/>`;
}
function measure(str, font, size, tracking = 0) {
  return tracking
    ? [...String(str)].reduce((w, ch) => w + font.getAdvanceWidth(ch, size) + tracking, 0)
    : font.getAdvanceWidth(String(str), size);
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const svg = (w, h, body, label) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">\n<title>${esc(label)}</title>\n${body}\n</svg>\n`;


module.exports = { F, text, measure, esc, svg, serif };
