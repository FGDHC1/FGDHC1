// scripts/flags.js
// Flaggen als Vektorgrafik aus dem Paket "flag-icons" (MIT-Lizenz).
// Warum nicht Emoji? Windows hat in seiner Emoji-Schrift keine Laenderflaggen,
// Chrome/Edge zeigen dort nur "CH". Vektor-SVGs sind dagegen bei jedem Zoom scharf.

const fs = require('fs');
const path = require('path');
const { ROOT } = require('./config');

const FLAG_DIR = path.join(ROOT, 'node_modules', 'flag-icons', 'flags', '4x3');

function readFlag(code) {
  const file = path.join(FLAG_DIR, `${String(code).toLowerCase()}.svg`);
  if (!fs.existsSync(file)) throw new Error(`Flagge "${code}" gibt es nicht (ISO-Code wie ch, de, gb)`);
  return fs.readFileSync(file, 'utf8');
}

// Flagge IN eine andere SVG einbetten (fuer about.svg).
// IDs werden umbenannt, damit sich mehrere Flaggen in einer Datei nicht stoeren.
function flagSymbol(code, x, y, w, h, uid) {
  const raw = readFlag(code);
  const viewBox = raw.match(/viewBox="([^"]+)"/)[1];
  let inner = raw.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  inner = inner
    .replace(/id="([^"]+)"/g, `id="${uid}-$1"`)
    .replace(/url\(#([^)]+)\)/g, `url(#${uid}-$1)`)
    .replace(/href="#([^"]+)"/g, `href="#${uid}-$1"`);
  return `<defs><clipPath id="${uid}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3.5"/></clipPath></defs>` +
    `<g clip-path="url(#${uid})"><svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${viewBox}" preserveAspectRatio="none">${inner}</svg></g>` +
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3.5" fill="none" stroke="#000" stroke-opacity=".2" stroke-width=".8"/>`;
}

// Flagge als eigene Datei ins Repo kopieren (fuer die Guestbook-Tabelle).
// Liegt dann unter assets/flags/ch.svg und laedt von GitHub selbst.
function copyFlag(code) {
  const c = String(code).toLowerCase();
  const dir = path.join(ROOT, 'assets', 'flags');
  fs.mkdirSync(dir, { recursive: true });
  const target = path.join(dir, `${c}.svg`);
  if (!fs.existsSync(target)) fs.writeFileSync(target, readFlag(c));
  return `assets/flags/${c}.svg`;
}

module.exports = { flagSymbol, copyFlag };
