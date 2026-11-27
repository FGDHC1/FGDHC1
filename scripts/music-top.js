// scripts/music-top.js
// Baut assets/music-top-dark.svg + -light.svg ("On repeat"): deine meistgehoerten Songs in der Profil-Palette.
// Quelle laut config/music.yml -> onRepeat.provider:
//   lastfm  -> Secret LASTFM_API_KEY (Spotify bei Last.fm verbinden, keine Spotify-App noetig)
//   spotify -> Secrets SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET, SPOTIFY_REFRESH_TOKEN
//   none    -> nichts zu tun
// Format 580 x 445: genau gleich hoch wie die Now-playing-Karte (320 x 445) daneben.

const fs = require('fs');
const path = require('path');
const { config: C, theme: T, ROOT, useTheme, MODES, label } = require('./config');
const { F, text, esc, svg } = require('./typo');

const R = C.music.onRepeat;
const OUT = (mode) => path.join(ROOT, 'assets', `music-top-${mode}.svg`);
const W = 580;
const H = 445;
const COUNT = R.count || 5;
const RANGE = R.range || 'month';
const AUTO = { week: 'last 7 days', month: 'last 4 weeks', 'half-year': 'last 6 months', 'all-time': 'all time' }[RANGE];
// rangeLabel fehlt = automatisch passend zu range, "" = ausgeblendet
const LABEL = label(R, 'rangeLabel', AUTO);

// ---------- Quellen ----------
async function getJson(url, options) {
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`${new URL(url).host}: HTTP ${res.status} ${await res.text()}`);
  return res.json();
}

async function fromLastfm() {
  const key = process.env.LASTFM_API_KEY;
  if (!key || !R.user) return null;
  const period = { week: '7day', month: '1month', 'half-year': '6month', 'all-time': 'overall' }[RANGE];
  const api = (params) => `https://ws.audioscrobbler.com/2.0/?${new URLSearchParams({ ...params, api_key: key, format: 'json' })}`;
  const data = await getJson(api({ method: 'user.gettoptracks', user: R.user, period, limit: COUNT }));
  const rows = [];
  for (const t of data.toptracks.track) {
    // Last.fm liefert bei Top-Tracks keine echten Cover mehr -> ueber track.getInfo das Album-Cover holen
    let image = null;
    try {
      const info = await getJson(api({ method: 'track.getInfo', artist: t.artist.name, track: t.name }));
      const imgs = (info.track.album && info.track.album.image) || [];
      image = (imgs.find((i) => i.size === 'large') || imgs.find((i) => i.size === 'medium') || {})['#text'] || null;
    } catch (e) { /* ohne Cover weiter */ }
    rows.push({ title: t.name, artist: t.artist.name, image });
  }
  return rows;
}

async function fromSpotify() {
  const { SPOTIFY_CLIENT_ID: id, SPOTIFY_CLIENT_SECRET: secret, SPOTIFY_REFRESH_TOKEN: refresh } = process.env;
  if (!id || !secret || !refresh) return null;
  // Refresh-Token -> frisches Access-Token (gilt 1 Stunde)
  const token = await getJson('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refresh }),
  });
  const range = { week: 'short_term', month: 'short_term', 'half-year': 'medium_term', 'all-time': 'long_term' }[RANGE];
  const data = await getJson(`https://api.spotify.com/v1/me/top/tracks?time_range=${range}&limit=${COUNT}`, {
    headers: { Authorization: `Bearer ${token.access_token}` },
  });
  return data.items.map((t) => ({
    title: t.name,
    artist: t.artists.map((a) => a.name).join(', '),
    image: ([...t.album.images].sort((a, b) => a.width - b.width).find((i) => i.width >= 64) || t.album.images[0] || {}).url,
  }));
}

// Cover direkt ins SVG einbetten: GitHub blockiert externe Bilder innerhalb von SVGs.
async function embed(url) {
  if (!url) return null;
  try {
    const res = await fetch(url);
    const type = res.headers.get('content-type') || 'image/jpeg';
    return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString('base64')}`;
  } catch (e) {
    return null;
  }
}

// ---------- SVG ----------
const FONT = "'Segoe UI', Inter, system-ui, -apple-system, 'Helvetica Neue', Arial, 'Noto Sans', sans-serif";
const cut = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);

function card(rows) {
  const rowH = Math.min(62, (H - 104) / Math.max(rows.length, 1));
  let b = `<rect width="${W}" height="${H}" rx="18" fill="${T.bg}"/>`;
  const title = label(R, 'title', 'On repeat');
  if (title) b += text(title, { font: F.display, size: 24, x: 32, y: 54 });
  if (LABEL) b += text(LABEL, { size: 13, x: W - 32, y: 52, anchor: 'end', fill: T.faint });
  b += `<line x1="32" y1="76" x2="${W - 32}" y2="76" stroke="${T.line}"/>`;
  rows.forEach((r, i) => {
    const top = 92 + i * rowH;
    const cy = top + rowH / 2;
    const s = 46;
    b += text(String(i + 1), { font: F.bodySemi, size: 14, x: 44, y: cy + 5, anchor: 'middle', fill: i === 0 ? T.highlight : T.faint });
    b += `<clipPath id="c${i}"><rect x="66" y="${cy - s / 2}" width="${s}" height="${s}" rx="8"/></clipPath>`;
    b += r.cover
      ? `<image href="${r.cover}" x="66" y="${cy - s / 2}" width="${s}" height="${s}" clip-path="url(#c${i})" preserveAspectRatio="xMidYMid slice"/>`
      : `<rect x="66" y="${cy - s / 2}" width="${s}" height="${s}" rx="8" fill="${T.surface2}"/>`;
    // Songtitel als normaler Text: koennen japanische, kyrillische ... Zeichen enthalten
    b += `<text x="128" y="${cy - 3}" font-family="${FONT}" font-size="15" font-weight="600" fill="${T.text}">${esc(cut(r.title, 44))}</text>`;
    b += `<text x="128" y="${cy + 17}" font-family="${FONT}" font-size="13" fill="${T.muted}">${esc(cut(r.artist, 54))}</text>`;
    if (i < rows.length - 1) b += `<line x1="128" y1="${top + rowH}" x2="${W - 32}" y2="${top + rowH}" stroke="${T.line}" stroke-opacity=".5"/>`;
  });
  return svg(W, H, b, `Top tracks, ${LABEL}: ${rows.map((r) => `${r.title} by ${r.artist}`).join('; ')}`);
}

// ---------- Ablauf ----------
async function main() {
  if (R.provider === 'none') return console.log('Music: onRepeat.provider = none, nichts zu tun.');
  const rows = R.provider === 'lastfm' ? await fromLastfm() : await fromSpotify();
  if (!rows) {
    for (const mode of MODES) {
      useTheme('music', mode);
      if (!fs.existsSync(OUT(mode))) fs.writeFileSync(OUT(mode), card([{ title: 'Not connected yet', artist: 'see SETUP.md' }]));
    }
    return console.log(`Music: Secrets fuer "${R.provider}" fehlen, Karte bleibt wie sie ist.`);
  }
  for (const r of rows) r.cover = await embed(r.image);
  for (const mode of MODES) {
    useTheme('music', mode);
    fs.writeFileSync(OUT(mode), card(rows));
  }
  console.log(`Music: ${rows.length} Top-Tracks von ${R.provider} (${LABEL})`);
}

if (require.main === module) main().catch((err) => { console.error(err); process.exit(1); });
module.exports = { card };
