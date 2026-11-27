// scripts/guestbook.js
// Baut das Guestbook: Tabelle im README, guestbook.json und guestbook-map.svg.
//
//   node scripts/guestbook.js           -> Kommentare von GitHub holen + alles neu bauen
//                                         (braucht env GITHUB_TOKEN, GITHUB_REPOSITORY, ISSUE_NUMBER)
//   node scripts/guestbook.js --render  -> nur aus guestbook.json neu zeichnen (z. B. neue Farben)

const fs = require('fs');
const path = require('path');
const { config, theme: T, ROOT, useTheme, MODES, label } = require('./config');
const L = config.guestbook.labels || {};
const { copyFlag } = require('./flags');

const FILES = {
  json: path.join(ROOT, 'guestbook.json'),
  map: (mode) => path.join(ROOT, `guestbook-map-${mode}.svg`),
  readme: path.join(ROOT, 'README.md'),
};
const WORLD_URL = 'https://raw.githubusercontent.com/holtzy/D3-graph-gallery/master/DATA/world.geojson';

// ---------- Land aus dem Profil-Standort erraten ----------
const nameToCode = {
  'afghanistan': 'AF', 'albania': 'AL', 'algeria': 'DZ', 'andorra': 'AD',
  'angola': 'AO', 'argentina': 'AR', 'armenia': 'AM', 'australia': 'AU',
  'austria': 'AT', 'azerbaijan': 'AZ', 'österreich': 'AT',
  'bahamas': 'BS', 'bahrain': 'BH', 'bangladesh': 'BD', 'barbados': 'BB',
  'belarus': 'BY', 'belgium': 'BE', 'belgien': 'BE', 'belize': 'BZ',
  'benin': 'BJ', 'bhutan': 'BT', 'bolivia': 'BO', 'bosnia': 'BA',
  'botswana': 'BW', 'brazil': 'BR', 'brasil': 'BR', 'brunei': 'BN',
  'bulgaria': 'BG', 'burkina faso': 'BF', 'burundi': 'BI',
  'cambodia': 'KH', 'cameroon': 'CM', 'canada': 'CA', 'cape verde': 'CV',
  'central african republic': 'CF', 'chad': 'TD', 'chile': 'CL',
  'china': 'CN', 'colombia': 'CO', 'comoros': 'KM', 'congo': 'CG',
  'costa rica': 'CR', 'croatia': 'HR', 'cuba': 'CU', 'cyprus': 'CY',
  'czech republic': 'CZ', 'czechia': 'CZ', 'tschechien': 'CZ',
  'denmark': 'DK', 'dänemark': 'DK', 'djibouti': 'DJ', 'dominica': 'DM',
  'dominican republic': 'DO',
  'ecuador': 'EC', 'egypt': 'EG', 'ägypten': 'EG', 'el salvador': 'SV',
  'equatorial guinea': 'GQ', 'eritrea': 'ER', 'estonia': 'EE',
  'eswatini': 'SZ', 'ethiopia': 'ET',
  'fiji': 'FJ', 'finland': 'FI', 'finnland': 'FI', 'france': 'FR',
  'frankreich': 'FR',
  'gabon': 'GA', 'gambia': 'GM', 'georgia': 'GE', 'germany': 'DE',
  'deutschland': 'DE', 'ghana': 'GH', 'greece': 'GR', 'griechenland': 'GR',
  'grenada': 'GD', 'guatemala': 'GT', 'guinea': 'GN',
  'guinea-bissau': 'GW', 'guyana': 'GY',
  'haiti': 'HT', 'honduras': 'HN', 'hungary': 'HU', 'ungarn': 'HU',
  'iceland': 'IS', 'island': 'IS', 'india': 'IN', 'indonesia': 'ID',
  'iran': 'IR', 'iraq': 'IQ', 'ireland': 'IE', 'irland': 'IE',
  'israel': 'IL', 'italy': 'IT', 'italien': 'IT', 'ivory coast': 'CI',
  "cote d'ivoire": 'CI',
  'jamaica': 'JM', 'japan': 'JP', 'jordan': 'JO',
  'kazakhstan': 'KZ', 'kenya': 'KE', 'kiribati': 'KI', 'kuwait': 'KW',
  'kyrgyzstan': 'KG',
  'laos': 'LA', 'latvia': 'LV', 'lebanon': 'LB', 'lesotho': 'LS',
  'liberia': 'LR', 'libya': 'LY', 'liechtenstein': 'LI', 'lithuania': 'LT',
  'luxembourg': 'LU', 'luxemburg': 'LU',
  'madagascar': 'MG', 'malawi': 'MW', 'malaysia': 'MY', 'maldives': 'MV',
  'mali': 'ML', 'malta': 'MT', 'marshall islands': 'MH', 'mauritania': 'MR',
  'mauritius': 'MU', 'mexico': 'MX', 'mexiko': 'MX', 'micronesia': 'FM',
  'moldova': 'MD', 'monaco': 'MC', 'mongolia': 'MN', 'montenegro': 'ME',
  'morocco': 'MA', 'marokko': 'MA', 'mozambique': 'MZ', 'myanmar': 'MM',
  'namibia': 'NA', 'nauru': 'NR', 'nepal': 'NP', 'netherlands': 'NL',
  'niederlande': 'NL', 'new zealand': 'NZ', 'neuseeland': 'NZ',
  'nicaragua': 'NI', 'niger': 'NE', 'nigeria': 'NG', 'north korea': 'KP',
  'north macedonia': 'MK', 'norway': 'NO', 'norwegen': 'NO',
  'oman': 'OM',
  'pakistan': 'PK', 'palau': 'PW', 'palestine': 'PS', 'panama': 'PA',
  'papua new guinea': 'PG', 'paraguay': 'PY', 'peru': 'PE',
  'philippines': 'PH', 'poland': 'PL', 'polen': 'PL', 'portugal': 'PT',
  'qatar': 'QA',
  'romania': 'RO', 'rumänien': 'RO', 'russia': 'RU', 'russland': 'RU',
  'rwanda': 'RW',
  'saint kitts and nevis': 'KN', 'saint lucia': 'LC',
  'saint vincent': 'VC', 'samoa': 'WS', 'san marino': 'SM',
  'sao tome and principe': 'ST', 'saudi arabia': 'SA',
  'saudi-arabien': 'SA', 'senegal': 'SN', 'serbia': 'RS', 'serbien': 'RS',
  'seychelles': 'SC', 'sierra leone': 'SL', 'singapore': 'SG',
  'singapur': 'SG', 'slovakia': 'SK', 'slowakei': 'SK',
  'slovenia': 'SI', 'slowenien': 'SI', 'solomon islands': 'SB',
  'somalia': 'SO', 'south africa': 'ZA', 'südafrika': 'ZA',
  'south korea': 'KR', 'korea': 'KR', 'south sudan': 'SS', 'spain': 'ES',
  'spanien': 'ES', 'sri lanka': 'LK', 'sudan': 'SD', 'suriname': 'SR',
  'sweden': 'SE', 'schweden': 'SE', 'switzerland': 'CH', 'schweiz': 'CH',
  'syria': 'SY',
  'taiwan': 'TW', 'tajikistan': 'TJ', 'tanzania': 'TZ', 'thailand': 'TH',
  'timor-leste': 'TL', 'togo': 'TG', 'tonga': 'TO',
  'trinidad and tobago': 'TT', 'tunisia': 'TN', 'turkey': 'TR',
  'türkei': 'TR', 'türkiye': 'TR', 'turkmenistan': 'TM', 'tuvalu': 'TV',
  'uganda': 'UG', 'ukraine': 'UA', 'united arab emirates': 'AE',
  'uae': 'AE', 'united kingdom': 'GB', 'uk': 'GB', 'england': 'GB',
  'scotland': 'GB', 'wales': 'GB', 'united states': 'US', 'usa': 'US',
  'uruguay': 'UY', 'uzbekistan': 'UZ',
  'vanuatu': 'VU', 'vatican': 'VA', 'vatikan': 'VA', 'venezuela': 'VE',
  'vietnam': 'VN',
  'yemen': 'YE',
  'zambia': 'ZM', 'zimbabwe': 'ZW',
};

function countryCode(location) {
  if (!location) return '';
  const loc = location.toLowerCase().trim();
  for (const [name, code] of Object.entries(nameToCode)) {
    if (loc.includes(name)) return code;
  }
  const two = location.trim().match(/\b([A-Za-z]{2})\b$/);
  if (two && !['ST', 'DR', 'MR', 'MS'].includes(two[1].toUpperCase())) return two[1].toUpperCase();
  return '';
}

function flagImg(location) {
  const code = countryCode(location);
  if (!code) return '';
  try {
    const src = copyFlag(code);
    return ` <img src="${src}" width="20" height="15" alt="${code}" title="${code}">`;
  } catch (e) {
    return ''; // unbekannter Code -> einfach keine Flagge
  }
}

// "22.06.2026, 12:39:31" -> Date. new Date() versteht dieses Format nicht.
function parseDate(s) {
  const m = String(s).match(/(\d{2})\.(\d{2})\.(\d{4}),?\s*(\d{2}):(\d{2}):(\d{2})/);
  return m ? new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5], +m[6]) : new Date(s);
}
function formatDate(iso) {
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

// ---------- Tabelle ----------
function generateTable(entries) {
  if (entries.length === 0) return '_No entries yet. Be the first to sign!_\n';
  const latest = [...entries].sort((a, b) => parseDate(b.date) - parseDate(a.date))[0];
  const last = label(L, 'lastSigned', 'Last signed by {user} · {date}', {
    user: `<a href="https://github.com/${latest.username}">@${latest.username}</a>`,
    date: latest.date.split(',')[0],
  });
  const lines = [
    ...(last ? [`<sub>${last}</sub>`, ''] : []),
    `| ${label(L, 'colGuest', 'Guest')} | ${label(L, 'colMessage', 'Message')} |`,
    '|:--|:--|',
  ];
  for (const e of entries) {
    const avatar = `<img src="https://avatars.githubusercontent.com/${e.username}?s=96" width="48" height="48" alt="@${e.username}">`;
    const msg = (e.message || '').replace(/\|/g, '\\|').replace(/(\r\n|\r|\n)/g, ' ');
    const day = e.date.split(',')[0];
    lines.push(`| ${avatar}<br>**[@${e.username}](https://github.com/${e.username})**${flagImg(e.location)}<br><sub>${day}</sub> | ${msg} |`);
  }
  return lines.join('\n') + '\n';
}

// ---------- Karte ----------
function generateMapSVG(entries, world) {
  const W = 900;
  const LAT_TOP = 84;
  const LAT_BOTTOM = -58; // ohne Antarktis
  const H = Math.round((W * (LAT_TOP - LAT_BOTTOM)) / 360);
  const project = (lon, lat) => [
    Math.round(((lon + 180) / 360) * W * 10) / 10,
    Math.round(((LAT_TOP - lat) / (LAT_TOP - LAT_BOTTOM)) * H * 10) / 10,
  ];
  const toPath = (g) => {
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    return polys.map((poly) => poly.map((ring) =>
      ring.map((c, i) => {
        const [x, y] = project(c[0], Math.max(LAT_BOTTOM - 2, c[1]));
        return `${i === 0 ? 'M' : 'L'}${x},${y}`;
      }).join('') + 'Z').join('')).join('');
  };
  const land = world.features
    .filter((f) => f.properties && f.properties.name !== 'Antarctica')
    .map((f) => { try { return toPath(f.geometry); } catch (e) { return ''; } })
    .join('');

  const pinned = entries.filter((e) => e.lat !== null && e.lon !== null);
  const pins = pinned.map((e) => {
    const [x, y] = project(e.lon, e.lat);
    return `<g><title>@${e.username}${e.location ? ' – ' + e.location : ''}</title>` +
      `<circle cx="${x}" cy="${y}" r="13" fill="${T.highlight}" opacity=".16"/>` +
      `<circle cx="${x}" cy="${y}" r="5.5" fill="${T.highlight}" stroke="${T.bg}" stroke-width="2"/></g>`;
  }).join('');

  const n = pinned.length;
  const caption = label(L, 'mapCaption', '{pins} on the map · {guests} total', {
    pins: `${n} pin${n !== 1 ? 's' : ''}`,
    guests: `${entries.length} guest${entries.length !== 1 ? 's' : ''}`,
  });
  const font = "'Segoe UI', Inter, system-ui, -apple-system, Arial, sans-serif";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H + 44}" width="${W}" height="${H + 44}" font-family="${font}" role="img" aria-label="Guestbook map">
  <defs><clipPath id="c"><rect width="${W}" height="${H + 44}" rx="18"/></clipPath></defs>
  <g clip-path="url(#c)">
    <rect width="${W}" height="${H + 44}" fill="${T.bg}"/>
    <g transform="translate(0,8)"><path d="${land}" fill="${T.surface2}" stroke="${T.line}" stroke-width=".6" stroke-linejoin="round"/>${pins}</g>
  </g>
${caption ? `  <circle cx="32" cy="${H + 22}" r="4.5" fill="${T.highlight}"/>
  <text x="46" y="${H + 27}" font-size="13" fill="${T.muted}">${caption}</text>
` : ''}</svg>\n`;
}

// ---------- Daten von GitHub holen ----------
async function fetchComments() {
  const [owner, name] = process.env.GITHUB_REPOSITORY.split('/');
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${process.env.GITHUB_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: `query($owner:String!, $name:String!, $issue:Int!) {
        repository(owner:$owner, name:$name) { issue(number:$issue) {
          comments(first:100) { nodes { author { login __typename ... on User { location } } bodyText updatedAt } }
        } } }`,
      variables: { owner, name, issue: Number(process.env.ISSUE_NUMBER) },
    }),
  });
  const json = await res.json();
  if (json.errors) throw new Error(JSON.stringify(json.errors));
  return json.data.repository.issue.comments.nodes.filter((c) => c.author && c.author.__typename !== 'Bot');
}

async function geocode(location) {
  try {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(location)}&format=json&limit=1`;
    const data = await (await fetch(url, { headers: { 'User-Agent': 'github-guestbook-action' } })).json();
    if (data.length) return { lat: parseFloat(data[0].lat), lon: parseFloat(data[0].lon) };
  } catch (e) {
    console.log(`Geocoding fehlgeschlagen fuer "${location}": ${e.message}`);
  }
  return { lat: null, lon: null };
}

function readStored() {
  try { return JSON.parse(fs.readFileSync(FILES.json, 'utf8')); } catch (e) { return []; }
}

async function syncFromGitHub() {
  const comments = await fetchComments();
  const stored = Object.fromEntries(readStored().map((e) => [e.username, e]));
  for (const c of comments) {
    const username = c.author.login;
    const location = c.author.location || null;
    const old = stored[username];
    const coords = old && old.location === location ? { lat: old.lat, lon: old.lon }
      : location ? await geocode(location) : { lat: null, lon: null };
    stored[username] = { username, message: c.bodyText.trim(), date: formatDate(c.updatedAt), location, ...coords };
  }
  const active = new Set(comments.map((c) => c.author.login));
  return Object.values(stored).filter((e) => active.has(e.username));
}

// ---------- Ablauf ----------
async function main() {
  const renderOnly = process.argv.includes('--render');
  const entries = renderOnly ? readStored() : await syncFromGitHub();
  entries.sort((a, b) => parseDate(a.date) - parseDate(b.date));

  const world = await (await fetch(WORLD_URL)).json();
  fs.writeFileSync(FILES.json, JSON.stringify(entries, null, 2) + '\n');
  for (const mode of MODES) {
    useTheme('guestbook', mode);
    fs.writeFileSync(FILES.map(mode), generateMapSVG(entries, world));
  }

  const readme = fs.readFileSync(FILES.readme, 'utf8');
  const marker = /<!-- Guestbook -->\n[\s\S]*?<!-- \/Guestbook -->/;
  if (!marker.test(readme)) throw new Error('README.md: Marker <!-- Guestbook --> ... <!-- /Guestbook --> fehlen');
  fs.writeFileSync(FILES.readme, readme.replace(marker, `<!-- Guestbook -->\n${generateTable(entries)}<!-- /Guestbook -->`));
  console.log(`Guestbook: ${entries.length} Eintraege`);
}

if (require.main === module) {
  main().catch((err) => { console.error(err); process.exit(1); });
}
module.exports = { generateTable, generateMapSVG, countryCode, parseDate };
