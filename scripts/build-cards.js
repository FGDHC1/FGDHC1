// scripts/build-cards.js
// Baut alle statischen Karten aus config/*.yml:
//   header.svg · about.svg · stack.svg · btn-guestbook.svg · title-*-dark/light.svg
// und den Music-Block im README (Now playing + On repeat nebeneinander oder alleine).

const fs = require('fs');
const path = require('path');
const si = require('simple-icons');
const { config: C, theme: T, useTheme, MODES, label, ROOT } = require('./config');
const { F, text, measure, esc, svg, serif } = require('./typo');
const { flagSymbol } = require('./flags');

const OUT = path.join(ROOT, 'assets');
const W = 900;

function write(name, content) {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, name), content);
  console.log('  ✓ assets/' + name);
}

// ---------- Icons: simple-icons, eigene Datei oder Initialen ----------
const icons = Object.fromEntries(Object.values(si).filter((i) => i && i.slug).map((i) => [i.slug, i]));

// "docker" oder { icon: "docker", label: "..." } -> { slug, label, draw(x, y, size, color) }
function resolveItem(item) {
  const slug = typeof item === 'string' ? item : item.icon;
  const custom = path.join(ROOT, 'config', 'icons', `${slug}.svg`);
  const known = icons[slug];
  const nice = slug.replace(/[-_.]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  const label = (typeof item === 'object' && item.label) || (known && known.title) || nice;

  if (fs.existsSync(custom)) {
    // Eigene SVG: Inhalt uebernehmen, alles in der Akzentfarbe einfaerben
    const raw = fs.readFileSync(custom, 'utf8');
    const wh = raw.match(/<svg[^>]*\swidth="([\d.]+)"[^>]*\sheight="([\d.]+)"/);   // ohne viewBox: aus width/height ableiten
    const vb = (raw.match(/viewBox="([^"]+)"/) || [, wh ? `0 0 ${wh[1]} ${wh[2]}` : '0 0 24 24'])[1];
    const inner = raw.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/fill="(?!none)[^"]*"/g, '');
    return { slug, label, draw: (x, y, s, c) => `<svg x="${x}" y="${y}" width="${s}" height="${s}" viewBox="${vb}" fill="${c}">${inner}</svg>` };
  }
  if (known) {
    return { slug, label, draw: (x, y, s, c) => `<g transform="translate(${x},${y}) scale(${s / 24})"><path d="${known.path}" fill="${c}"/></g>` };
  }
  // Kein Icon gefunden: Initialen (z. B. "Ba" fuer bazzite)
  console.log(`  ℹ kein Icon fuer "${slug}" -> Initialen (eigene Datei: config/icons/${slug}.svg)`);
  const initials = label.split(' ').length > 1 ? label.split(' ').map((w) => w[0]).join('').slice(0, 2) : label.slice(0, 2);
  return { slug, label, draw: (x, y, s, c) => text(initials, { font: F.displayBold, size: s * 0.72, x: x + s / 2, y: y + s * 0.78, anchor: 'middle', fill: c }) };
}

// ---------- 1. Header ----------
function leaf(x, y, len, wid, rot, fill) {
  const p = `M0,0 C${wid},${-len * 0.25} ${wid * 0.8},${-len * 0.75} 0,${-len} C${-wid * 0.8},${-len * 0.75} ${-wid},${-len * 0.25} 0,0Z`;
  return `<g transform="translate(${x},${y}) rotate(${rot})"><path d="${p}" fill="${fill}"/><path d="M0,0 L0,${-len * 0.93}" stroke="${T.bg}" stroke-width="1.4" stroke-opacity=".55"/></g>`;
}

function pill(label, x, y) {
  const w = measure(label, F.bodyMed, 12.5) + 26;
  const s = `<rect x="${x}" y="${y}" width="${w.toFixed(1)}" height="28" rx="14" fill="none" stroke="${T.line}" stroke-width="1.2"/>` +
    text(label, { font: F.bodyMed, size: 12.5, x: x + w / 2, y: y + 18.5, anchor: 'middle', fill: T.muted });
  return { w, s };
}

// Motiv 2/3: Wellen (dunkle Paletten) bzw. Duenen mit Sonne (helle Palette)
function waves(H, L, sun) {
  let art = sun ? `<circle cx="745" cy="128" r="62" fill="${T.accentSoft}" opacity=".55"/>` : '';
  const curves = [
    `M300,${H} C440,190 580,140 700,165 C800,186 860,150 ${W},138 V${H}Z`,
    `M420,${H} C540,214 660,186 770,204 C830,214 870,196 ${W},188 V${H}Z`,
    `M540,${H} C640,236 750,222 ${W},226 V${H}Z`,
    `M660,${H} C740,256 820,250 ${W},254 V${H}Z`,
  ];
  curves.forEach((d, i) => { art += `<path d="${d}" fill="${L[i + (sun ? 0 : 1)]}"/>`; });
  art += `<path d="${curves[0].replace(/ V\d+Z$/, '')}" fill="none" stroke="${T.accent}" stroke-opacity=".35" stroke-width="1.2"/>`;
  return art;
}

function header(mode) {
  useTheme('header', mode);
  const H = 280;
  const h = C.header;
  const L = T.layers;
  let art = '';
  if (T.art === 'leaves') {
    // [x, y, Laenge, Breite, Drehung, Farbstufe 0-4]
    const layout = [
      [930, 10, 230, 62, -128, 0], [935, 140, 250, 66, -100, 0], [915, 300, 230, 60, -62, 0],
      [905, 60, 200, 54, -112, 1], [915, 215, 210, 56, -78, 1], [800, 300, 170, 46, -20, 1],
      [895, 120, 175, 48, -96, 2], [870, 270, 160, 44, -48, 2], [880, -5, 150, 42, -140, 2],
      [880, 175, 140, 40, -86, 3], [835, 300, 120, 34, -32, 3],
      [870, 230, 105, 30, -66, 4],
    ];
    art = layout.map(([x, y, l, w, r, i]) => leaf(x, y, l, w, r, L[i])).join('');
  } else {
    art = waves(H, L, T.art === 'dunes');
  }
  if (h.fireflies !== false && T.art !== 'dunes') {
    for (const [x, y] of [[640, 70], [700, 190], [610, 225], [735, 112]]) {
      art += `<circle cx="${x}" cy="${y}" r="7" fill="${T.highlight}" opacity=".12"/><circle cx="${x}" cy="${y}" r="2" fill="${T.highlight}" opacity=".85"/>`;
    }
  }
  const glow = T.mode === 'light' ? '#ffffff' : L[1];
  let b = `<defs><clipPath id="card"><rect width="${W}" height="${H}" rx="18"/></clipPath>` +
    `<radialGradient id="glow" cx="0.12" cy="0.1" r="0.8"><stop offset="0" stop-color="${glow}" stop-opacity=".7"/><stop offset="1" stop-color="${T.bg}" stop-opacity="0"/></radialGradient></defs>` +
    `<g clip-path="url(#card)"><rect width="${W}" height="${H}" fill="${T.bg}"/><rect width="${W}" height="${H}" fill="url(#glow)"/>${art}</g>`;
  // Leere Texte ("") werden einfach nicht gezeichnet
  if (h.greeting) b += text(h.greeting, { font: F.bodyMed, size: 16, x: 52, y: 70, fill: T.muted });
  if (h.name) b += text(h.name, { font: F.displayBold, size: 72, x: 48, y: 140, tracking: serif ? 0 : -1 });
  if (h.tagline) b += text(h.tagline, { size: 19, x: 52, y: 182, opacity: 0.88 });
  let px = 52;
  for (const tag of h.tags || []) {
    const p = pill(tag, px, 208);
    b += p.s;
    px += p.w + 8;
  }
  write(`header-${mode}.svg`, svg(W, H, b, [h.name, h.tagline].filter(Boolean).join(' — ') || 'Header'));
}

// ---------- 2. Abschnittstitel (hell + dunkel, GitHub waehlt per <picture>) ----------
function sectionTitle(slug, { title, note }, mode) {
  useTheme(slug, mode);
  // Liegt direkt auf dem GitHub-Hintergrund: Textfarbe der jeweiligen Variante
  const H = 64;
  const size = serif ? 30 : 27;
  const tw = title ? measure(title, F.display, size) : -14;
  let b = `<circle cx="6" cy="${H / 2 + 6}" r="5" fill="${T.accent}"/>`;
  if (title) b += text(title, { font: F.display, size, x: 22, y: H / 2 + 16, fill: T.text });
  const noteW = note ? measure(note, F.body, 13) : 0;
  const ruleEnd = note ? W - noteW - 16 : W;
  b += `<line x1="${(36 + tw).toFixed(1)}" y1="${H / 2 + 7}" x2="${ruleEnd.toFixed(1)}" y2="${H / 2 + 7}" stroke="${T.line}" stroke-width="1.2"/>`;
  if (note) b += text(note, { size: 13, x: W, y: H / 2 + 11.5, anchor: 'end', fill: T.faint });
  write(`title-${slug}-${mode}.svg`, svg(W, H, b, title || slug));
}

// ---------- 3. About + Sprachen ----------
function about(mode) {
  useTheme('about', mode);
  const { profile, languages } = C.about;
  const rows = Math.max(profile.length, languages.length, 1);
  const H = 92 + (rows - 1) * 40 + 50;
  let b = `<rect width="${W}" height="${H}" rx="18" fill="${T.bg}"/>`;
  b += `<line x1="450" y1="36" x2="450" y2="${H - 36}" stroke="${T.line}" stroke-width="1.2"/>`;

  const L = C.about.labels || {};
  const head1 = label(L, 'profile', 'Profile');
  if (head1) b += text(head1, { font: F.bodySemi, size: 13, x: 40, y: 50, fill: T.muted });
  profile.forEach(([k, v], i) => {
    const y = 92 + i * 40;
    b += text(k, { size: 14, x: 40, y, fill: T.faint });
    b += text(v, { font: F.bodyMed, size: 15.5, x: 140, y });
  });

  const head2 = label(L, 'languages', 'Languages');
  if (head2) b += text(head2, { font: F.bodySemi, size: 13, x: 490, y: 50, fill: T.muted });
  languages.forEach((lang, i) => {
    const y = 92 + i * 40;
    b += flagSymbol(lang.flag, 490, y - 13.5, 24, 18, `lf${i}${mode[0]}`);
    b += text(lang.name, { font: F.bodyMed, size: 15.5, x: 526, y });
    for (let k = 0; k < 5; k += 1) {
      b += `<rect x="${682 + k * 22}" y="${y - 9}" width="18" height="6" rx="3" fill="${k < lang.level ? T.accent : T.line}"/>`;
    }
    if (lang.label) b += text(lang.label, { size: 13, x: 860, y, anchor: 'end', fill: T.faint });
  });
  const alt = `Languages: ${languages.map((l) => `${l.name} ${l.label || ''}`.trim()).join(', ')}`;
  write(`about-${mode}.svg`, svg(W, H, b, alt));
}

// ---------- 4. Stack ----------
function stack(mode) {
  useTheme('stack', mode);
  const PER_ROW = 9;
  const pitch = 92;
  const tile = 58;
  const tileRow = 104;   // Hoehe einer Kachelreihe inkl. Beschriftung
  const head = 28;       // Gruppen-Ueberschrift

  // Erst alles aufloesen und Hoehe berechnen
  const groups = C.stack.groups.map((g) => ({ ...g, items: g.items.map(resolveItem) }));
  let y = 34;
  const layout = groups.map((g) => {
    const lines = Math.ceil(g.items.length / PER_ROW);
    const top = y;
    y += head + lines * tileRow + 10;
    return { g, top };
  });
  const H = y + 14;

  let b = `<rect width="${W}" height="${H}" rx="18" fill="${T.bg}"/>`;
  layout.forEach(({ g, top }, gi) => {
    if (gi > 0) b += `<line x1="40" y1="${top - 12}" x2="${W - 40}" y2="${top - 12}" stroke="${T.line}" stroke-opacity=".6"/>`;
    const lw = g.title ? measure(g.title, F.bodySemi, 13) : -8;
    if (g.title) b += text(g.title, { font: F.bodySemi, size: 13, x: 40, y: top + 12, fill: T.muted });
    if (g.note) b += text(g.title ? `· ${g.note}` : g.note, { size: 13, x: 48 + lw, y: top + 12, fill: T.faint });
    g.items.forEach((item, i) => {
      const cx = 40 + tile / 2 + 5 + (i % PER_ROW) * pitch;
      const ty = top + head + Math.floor(i / PER_ROW) * tileRow;
      b += `<rect x="${cx - tile / 2}" y="${ty}" width="${tile}" height="${tile}" rx="14" fill="${T.surface}" stroke="${T.line}" stroke-width="1"/>`;
      b += item.draw(cx - 13, ty + 16, 26, T.accentSoft);
      const label = item.label.length > 15 ? item.label.slice(0, 14) + '…' : item.label;
      b += text(label, { size: 11.5, x: cx, y: ty + tile + 20, anchor: 'middle', fill: T.muted });
    });
  });
  const alt = groups.map((g) => `${g.title}: ${g.items.map((i) => i.label).join(', ')}`).join('. ');
  write(`stack-${mode}.svg`, svg(W, H, b, alt));
}

// ---------- 5. Guestbook-Button ----------
function button(mode) {
  useTheme('guestbook', mode);
  const label = C.guestbook.button || 'Sign the guestbook'; // Button braucht Text
  const w = Math.ceil(measure(label, F.bodySemi, 15) + 78);
  const H = 50;
  let b = `<rect width="${w}" height="${H}" rx="25" fill="${T.accent}"/>`;
  b += text(label, { font: F.bodySemi, size: 15, x: 26, y: 30.5, fill: T.bg });
  const ax = w - 38;
  b += `<path d="M${ax},25 H${ax + 14} M${ax + 9},20 L${ax + 14},25 L${ax + 9},30" stroke="${T.bg}" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  write(`btn-guestbook-${mode}.svg`, svg(w, H, b, label));
}

// ---------- 6. README-Bloecke zwischen Markern ersetzen ----------
function replaceBlock(readme, name, content) {
  const re = new RegExp(`<!-- ${name} -->[\\s\\S]*?<!-- /${name} -->`);
  if (!re.test(readme)) throw new Error(`README.md: Marker <!-- ${name} --> ... <!-- /${name} --> fehlen`);
  return readme.replace(re, `<!-- ${name} -->\n${content}\n<!-- /${name} -->`);
}

// <picture>: GitHub zeigt je nach Modus des Besuchers die dark- oder light-Datei
function picture(dark, light, attrs) {
  return `<picture><source media="(prefers-color-scheme: dark)" srcset="${dark}"><img src="${light}" ${attrs}></picture>`;
}

function musicBlock() {
  const m = C.music;
  const base = 'https://spotify-github-profile.kittinanx.com/api/view';
  const url = (mode) => {
    useTheme('music', mode);
    return `${base}?` + new URLSearchParams({
      uid: m.nowPlaying.uid, cover_image: 'true', theme: m.nowPlaying.theme || 'default', show_offline: 'true',
      background_color: T.spotify.slice(1), bar_color: (mode === 'light' ? T.accentSoft : T.accent).slice(1), bar_color_cover: 'false',
      border_radius: '18', interchange: 'true', profanity: 'false', hide_remaster: 'true',
    });
  };
  const link = `${base}?uid=${m.nowPlaying.uid}&redirect=true`;
  const alone = m.onRepeat.provider === 'none';
  // Breiten so, dass beide Karten gleich hoch sind: 320x445 und 580x445
  const now = `<a href="${link}">${picture(url('dark'), url('light'), `width="${alone ? '40%' : '35%'}" alt="Now playing on Spotify"`)}</a>`;
  const top = alone ? '' : ' ' + picture('assets/music-top-dark.svg', 'assets/music-top-light.svg', 'width="63.5%" alt="Top tracks"');
  return `<p align="center">${now}${top}</p>`;
}

function readmeBlocks() {
  const file = path.join(ROOT, 'README.md');
  let readme = fs.readFileSync(file, 'utf8');
  readme = replaceBlock(readme, 'Music', musicBlock());
  // Guestbook-Link: Repo kommt in der Action automatisch aus GITHUB_REPOSITORY (z. B. FGDHC1/FGDHC1_Test)
  readme = readme.replace(/https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/issues\/\d+/, (_, current) =>
    `https://github.com/${process.env.GITHUB_REPOSITORY || current}/issues/${C.guestbook.issue}`);
  fs.writeFileSync(file, readme);
  console.log('  ✓ README.md (Music-Block, Guestbook-Link)');
}

console.log('Building cards from config/ …');
for (const mode of MODES) {
  header(mode);
  about(mode);
  stack(mode);
  button(mode);
  for (const name of ['about', 'music', 'stack', 'activity', 'guestbook']) sectionTitle(name, C[name].section, mode);
}
readmeBlocks();