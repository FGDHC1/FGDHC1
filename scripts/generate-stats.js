// scripts/generate-stats.js
// Farben und Anzahl Tage kommen aus config/activity.yml + config/theme.yml (ueber scripts/config.js).
// Holt deine Contributions per GitHub GraphQL-API und baut daraus zwei SVGs:
//   stats-streak.svg   (Total / Current Streak / Longest Streak)
//   stats-activity.svg (Flaechendiagramm der letzten 90 Tage mit Peak-Punkt)

const fs = require('fs');

const USER = process.env.GH_USER;
const TOKEN = process.env.GITHUB_TOKEN;

const { config, theme: T, useTheme, MODES, label } = require('./config');
const L = config.activity.labels || {};
const GRAPH_DAYS = config.activity.days || 90;
const FONT = "'Segoe UI', Inter, system-ui, -apple-system, 'Helvetica Neue', Arial, sans-serif";
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// ---------- 1. Daten holen ----------
// Die API liefert pro Abfrage maximal 1 Jahr. Darum fragen wir jedes Jahr einzeln ab.
async function gql(query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `bearer ${TOKEN}`,
      'Content-Type': 'application/json',
      'User-Agent': 'fgdhc-stats',
    },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new Error(`GitHub API antwortete mit ${res.status}`);
  const json = await res.json();
  if (json.errors) throw new Error(JSON.stringify(json.errors));
  return json.data;
}

async function fetchDays() {
  // 1. In welchen Jahren gibt es Contributions?
  const yearsData = await gql(
    `query($login: String!) {
       user(login: $login) { contributionsCollection { contributionYears } }
     }`,
    { login: USER }
  );
  const years = yearsData.user.contributionsCollection.contributionYears;

  // 2. Jedes Jahr einzeln holen
  const byDate = new Map();
  const nowIso = new Date().toISOString();
  for (const year of years) {
    const from = `${year}-01-01T00:00:00Z`;
    const yearEnd = `${year}-12-31T23:59:59Z`;
    const to = yearEnd < nowIso ? yearEnd : nowIso;
    const data = await gql(
      `query($login: String!, $from: DateTime!, $to: DateTime!) {
         user(login: $login) {
           contributionsCollection(from: $from, to: $to) {
             contributionCalendar {
               weeks { contributionDays { date contributionCount } }
             }
           }
         }
       }`,
      { login: USER, from, to }
    );
    const weeks = data.user.contributionsCollection.contributionCalendar.weeks;
    for (const day of weeks.flatMap((w) => w.contributionDays)) {
      // Jahresgrenzen koennen doppelt vorkommen: den hoeheren Wert behalten
      const old = byDate.get(day.date) || 0;
      byDate.set(day.date, Math.max(old, day.contributionCount));
    }
  }
  return [...byDate.entries()].map(([date, count]) => ({ date, count }));
}

// ---------- 2. Kennzahlen berechnen ----------
function computeStats(rawDays, todayStr) {
  const days = rawDays
    .filter((d) => d.date <= todayStr)
    .sort((a, b) => (a.date < b.date ? -1 : 1));

  const total = days.reduce((sum, d) => sum + d.count, 0);

  // Longest Streak: laengste Folge von Tagen mit mindestens 1 Contribution
  let longest = { len: 0, start: null, end: null };
  let run = null;
  for (const d of days) {
    if (d.count > 0) {
      if (!run) run = { len: 0, start: d.date, end: d.date };
      run.len += 1;
      run.end = d.date;
      if (run.len > longest.len) longest = { ...run };
    } else {
      run = null;
    }
  }

  // Current Streak: rueckwaerts zaehlen; ein leerer "heute"-Tag bricht sie noch nicht
  let i = days.length - 1;
  if (i >= 0 && days[i].count === 0) i -= 1;
  const current = { len: 0, start: null, end: null };
  while (i >= 0 && days[i].count > 0) {
    if (!current.end) current.end = days[i].date;
    current.start = days[i].date;
    current.len += 1;
    i -= 1;
  }

  // Peak: Tag mit den meisten Contributions in den letzten GRAPH_DAYS Tagen
  const graph = days.slice(-GRAPH_DAYS);
  let peakIdx = -1;
  graph.forEach((d, idx) => {
    if (d.count > 0 && (peakIdx === -1 || d.count >= graph[peakIdx].count)) peakIdx = idx;
  });

  return { total, current, longest, graph, peakIdx };
}

// ---------- 3. SVGs bauen ----------
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const fmtDay = (iso, withYear = false) => {
  const [y, m, d] = iso.split('-').map(Number);
  return withYear ? `${d} ${MONTHS[m - 1]} ${y}` : `${d} ${MONTHS[m - 1]}`;
};
const fmtRange = (a, b, withYear = false) =>
  a ? `${fmtDay(a, withYear)} – ${fmtDay(b, withYear)}` : '–';

function renderStreakSvg(s) {
  const W = 900;
  const H = 150;
  const col = (cx, num, label, sub, hot) => // label/sub leer = nicht gezeichnet
 `
  <text x="${cx}" y="72" text-anchor="middle" font-size="40" font-weight="700" fill="${hot ? T.highlight : T.text}">${esc(num)}</text>
  ${label ? `<text x="${cx}" y="100" text-anchor="middle" font-size="14" font-weight="600" fill="${hot ? T.highlight : T.muted}">${esc(label)}</text>` : ''}
  ${sub ? `<text x="${cx}" y="121" text-anchor="middle" font-size="12" fill="${T.faint}">${esc(sub)}</text>` : ''}`;
  const hotDot = s.current.len > 0;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT}" role="img" aria-label="Contribution streaks">
  <title>Contribution streaks</title>
  <rect width="${W}" height="${H}" rx="18" fill="${T.bg}"/>
  <line x1="300" y1="36" x2="300" y2="114" stroke="${T.line}"/>
  <line x1="600" y1="36" x2="600" y2="114" stroke="${T.line}"/>${col(150, s.total, label(L, 'total', 'Total contributions'), label(L, 'totalSub', 'All time'), false)}${col(450, s.current.len, label(L, 'current', 'Current streak'), L.dates === false ? '' : fmtRange(s.current.start, s.current.end), hotDot)}${col(750, s.longest.len, label(L, 'longest', 'Longest streak'), L.dates === false ? '' : fmtRange(s.longest.start, s.longest.end, true), false)}
</svg>
`;
}

function renderActivitySvg(s) {
  const W = 900;
  const H = 240;
  const left = 56;
  const right = 868;
  const top = 72;
  const bottom = 192;

  const n = s.graph.length;
  const maxCount = s.peakIdx >= 0 ? s.graph[s.peakIdx].count : 0;
  const yTop = Math.max(4, Math.ceil(maxCount / 4) * 4);
  const x = (i) => (n > 1 ? left + (i / (n - 1)) * (right - left) : left);
  const y = (v) => bottom - (v / yTop) * (bottom - top);

  // Ein abgerundeter Balken pro Tag -> ehrlicher als eine Kurve bei Tageswerten
  const pitch = (right - left) / Math.max(n, 1);
  const bw = Math.max(2, pitch * 0.62);
  const bx = (i) => left + i * pitch + (pitch - bw) / 2;
  const bars = s.graph.map((d, i) => {
    if (d.count === 0) return `<rect x="${bx(i).toFixed(1)}" y="${bottom - 2}" width="${bw.toFixed(1)}" height="2" rx="1" fill="${T.line}"/>`;
    const h = Math.max(3, bottom - y(d.count));
    const hot = i === s.peakIdx;
    return `<rect x="${bx(i).toFixed(1)}" y="${(bottom - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="${Math.min(3, bw / 2).toFixed(1)}" fill="${hot ? T.highlight : T.accent}" fill-opacity="${hot ? 1 : (0.45 + 0.55 * d.count / yTop).toFixed(2)}"/>`;
  }).join('');
  const pts = s.graph.map((d, i) => [bx(i) + bw / 2, y(d.count)]);

  let grid = '';
  for (let k = 0; k <= 4; k += 1) {
    const v = (yTop / 4) * k;
    grid += `\n  <line x1="${left}" y1="${y(v).toFixed(1)}" x2="${right}" y2="${y(v).toFixed(1)}" stroke="${T.line}" ${k === 0 ? '' : 'stroke-dasharray="2 4"'}/>`;
    grid += `\n  <text x="${left - 12}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="${T.faint}">${v}</text>`;
  }

  let months = '';
  s.graph.forEach((d, i) => {
    if (d.date.endsWith('-01')) {
      const m = Number(d.date.split('-')[1]);
      months += `\n  <text x="${x(i).toFixed(1)}" y="216" font-size="11" fill="${T.faint}">${MONTHS[m - 1]}</text>`;
    }
  });

  const sum90 = s.graph.reduce((a, d) => a + d.count, 0);
  let peak = '';
  if (s.peakIdx >= 0) {
    const [px, py] = pts[s.peakIdx];
    const d = s.graph[s.peakIdx];
    const anchor = px > right - 130 ? 'end' : 'start';
    const tx = anchor === 'end' ? px - 8 : px + 8;
    const peakText = label(L, 'peak', 'Peak {n} · {date}', { n: d.count, date: fmtDay(d.date) });
    if (peakText) peak = `
  <text x="${tx.toFixed(1)}" y="${(py - 8).toFixed(1)}" text-anchor="${anchor}" font-size="12" font-weight="600" fill="${T.highlight}">${esc(peakText)}</text>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT}" role="img" aria-label="Contribution activity der letzten ${GRAPH_DAYS} Tage">
  <title>Contribution activity</title>
  <rect width="${W}" height="${H}" rx="18" fill="${T.bg}"/>
  <text x="32" y="40" font-size="15" font-weight="600" fill="${T.text}">${esc(label(L, 'chart', 'Last {days} days', { days: GRAPH_DAYS }))}</text>
  <text x="868" y="40" text-anchor="end" font-size="13" fill="${T.muted}">${esc(label(L, 'chartCount', '{n} contributions', { n: sum90 }))}</text>${grid}${months}
  ${bars}${peak}
</svg>
`;
}

// ---------- 4. Ablauf ----------
async function main() {
  if (!USER || !TOKEN) throw new Error('GH_USER und GITHUB_TOKEN muessen gesetzt sein');
  const days = await fetchDays();
  const todayStr = new Date().toISOString().slice(0, 10);
  const stats = computeStats(days, todayStr);

  fs.mkdirSync('assets', { recursive: true });
  // Einmal pro Modus: Farben aus config/activity.yml (palette:) bzw. theme.yml
  for (const mode of MODES) {
    useTheme('activity', mode);
    fs.writeFileSync(`assets/stats-streak-${mode}.svg`, renderStreakSvg(stats));
    fs.writeFileSync(`assets/stats-activity-${mode}.svg`, renderActivitySvg(stats));
  }
  console.log(
    `OK: total=${stats.total}, current=${stats.current.len}, longest=${stats.longest.len}`
  );
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = { computeStats, renderStreakSvg, renderActivitySvg };
