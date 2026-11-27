// scripts/config.js
// Liest alle Dateien aus config/, prueft sie gegen schemas/ und stellt die Farben bereit.
//
// Farben: T ist EIN gemeinsames Objekt. useTheme('stack') fuellt es mit der Palette,
// die fuer diese Karte gilt (palette: in stack.yml, sonst preset aus theme.yml),
// in der Variante dark oder light. Jede Karte wird einmal pro Modus gebaut.
// Alle Module lesen T -> nach useTheme() zeichnen sie automatisch in den richtigen Farben.

const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');
const Ajv = require('ajv');

const ROOT = path.join(__dirname, '..');
const NAMES = ['palettes', 'theme', 'header', 'about', 'stack', 'music', 'activity', 'guestbook'];

// strict:false erlaubt die Editor-Felder (markdownEnumDescriptions)
const ajv = new Ajv({ allErrors: true, strict: false });
ajv.addFormat('color', /^#[0-9a-fA-F]{6}$/);

function load(name) {
  const file = path.join(ROOT, 'config', `${name}.yml`);
  const data = yaml.load(fs.readFileSync(file, 'utf8'));
  const schemaFile = path.join(ROOT, 'schemas', `${name}.schema.json`);
  if (fs.existsSync(schemaFile)) {
    const validate = ajv.compile(JSON.parse(fs.readFileSync(schemaFile, 'utf8')));
    if (!validate(data)) {
      const msg = validate.errors.map((e) => `  config/${name}.yml ${e.instancePath || '/'}: ${e.message}`).join('\n');
      throw new Error(`Konfiguration ungueltig:\n${msg}`);
    }
  }
  return data;
}

const config = Object.fromEntries(NAMES.map((n) => [n, load(n)]));

// ---------- Tagesfarbe ----------
// preset: daily -> jeden Tag eine andere Palette aus theme.yml -> rotation.palettes
//   by: cycle   -> der Reihe nach, Tag fuer Tag (Liste beliebig lang)
//   by: weekday -> Liste mit 7 Eintraegen = Montag ... Sonntag
// Gerechnet wird mit dem Datum in rotation.timezone (Standard Europe/Zurich).
// Zum Testen / per "Run workflow" erzwingen: Umgebungsvariable PALETTE=ocean
function todayParts(tz) {
  const now = process.env.PALETTE_DATE ? new Date(process.env.PALETTE_DATE + 'T12:00:00Z') : new Date();
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short' })
    .formatToParts(now).map((x) => [x.type, x.value]));
  const dayNumber = Math.floor(Date.UTC(+p.year, +p.month - 1, +p.day) / 86400000); // Tage seit 1970
  const weekday = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(p.weekday); // 0 = Montag
  return { dayNumber, weekday };
}

function resolvePalette(name) {
  const forced = (process.env.PALETTE || '').trim();
  if (forced && forced !== 'auto' && name === config.theme.preset) return forced;
  if (name !== 'daily') return name;
  const r = config.theme.rotation || {};
  const list = r.palettes && r.palettes.length ? r.palettes : Object.keys(config.palettes);
  const { dayNumber, weekday } = todayParts(r.timezone || 'Europe/Zurich');
  if (r.by === 'weekday') return list[weekday % list.length];
  return list[dayNumber % list.length];
}

// Palette fuer eine Karte in einem Modus ('dark' | 'light')
function paletteFor(widget, mode = 'dark') {
  const own = widget && config[widget] && config[widget].palette;
  const name = resolvePalette(own || config.theme.preset);
  const preset = config.palettes[name];
  if (!preset) throw new Error(`Palette "${name}" gibt es nicht in config/palettes.yml`);
  // Overrides aus theme.yml gelten fuer alle Karten, die der Grund-Palette folgen
  const overrides = !own ? (config.theme.overrides || {})[mode] || {} : {};
  return { name, mode, art: preset.art, ...preset[mode], ...overrides };
}

const T = {};
function useTheme(widget, mode = 'dark') {
  for (const k of Object.keys(T)) delete T[k];
  Object.assign(T, paletteFor(widget, mode));
  return T;
}
useTheme(null);

const MODES = ['dark', 'light'];

// Texte aus der YAML holen:
//   Feld fehlt   -> Standardtext
//   Feld = ""    -> Text wird ausgeblendet
//   {name}       -> Platzhalter, z. B. "{n} contributions"
function label(obj, key, fallback, vars = {}) {
  const raw = obj && Object.prototype.hasOwnProperty.call(obj, key) ? obj[key] : fallback;
  if (raw === null || raw === '') return '';
  return String(raw).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
}

module.exports = { todayPalette: () => resolvePalette(config.theme.preset), config, theme: T, useTheme, paletteFor, MODES, label, ROOT };
