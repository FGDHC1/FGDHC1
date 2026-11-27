// scripts/schemas.js
// Erzeugt die JSON-Schemas in schemas/. Sie machen zwei Dinge:
//   1. Autocomplete + Erklaerungen beim Tippen in VS Code (Extension "YAML" von Red Hat)
//   2. Pruefung im Workflow: Tippfehler stoppen den Build mit klarer Meldung
// Die Listen (Icons, Flaggen) kommen direkt aus den npm-Paketen -> immer aktuell.

const fs = require('fs');
const path = require('path');
const si = require('simple-icons');
const yaml = require('js-yaml');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'schemas');

// ---------- Listen fuer Autocomplete ----------
const icons = Object.values(si).filter((i) => i && i.slug).sort((a, b) => a.slug.localeCompare(b.slug));
const customIcons = fs.existsSync(path.join(ROOT, 'config/icons'))
  ? fs.readdirSync(path.join(ROOT, 'config/icons')).filter((f) => f.endsWith('.svg')).map((f) => f.replace(/\.svg$/, ''))
  : [];
// Paletten-Namen kommen aus config/palettes.yml
const flagDir = path.join(ROOT, 'node_modules/flag-icons/flags/4x3');
const flags = fs.readdirSync(flagDir).filter((f) => f.endsWith('.svg')).map((f) => f.replace(/\.svg$/, '')).sort();
const countries = require('flag-icons/country.json');
const countryName = Object.fromEntries(countries.map((c) => [c.code, c.name]));

const paletteNames = Object.keys(yaml.load(fs.readFileSync(path.join(ROOT, 'config/palettes.yml'), 'utf8')) || {});

// ---------- Bausteine ----------
const color = { type: 'string', pattern: '^#[0-9a-fA-F]{6}$', format: 'color', description: 'Hex-Farbe, z. B. "#6cc489"' };
const text = (description) => ({ type: 'string', description });
const lbl = (description, fallback) => ({ type: 'string', description: `${description}. Standard: "${fallback}". "" = ausblenden` });
const section = {
  type: 'object',
  description: 'Abschnittstitel ueber der Karte',
  additionalProperties: false,
  required: ['title'],
  properties: { title: text('Ueberschrift, "" = nur Punkt und Linie'), note: text('kleiner Text rechts, "" = keiner') },
};
const COLORS = ['bg', 'surface', 'surface2', 'line', 'text', 'muted', 'faint', 'accent', 'accentSoft', 'highlight'];
const variant = {
  type: 'object',
  additionalProperties: false,
  required: [...COLORS, 'layers', 'spotify'],
  properties: {
    ...Object.fromEntries(COLORS.map((k) => [k, color])),
    layers: { type: 'array', items: color, minItems: 5, maxItems: 5, description: '5 Motivfarben, hinten -> vorne' },
    spotify: { ...color, description: 'Hintergrund der Now-playing-Karte (Text dort ist immer weiss)' },
  },
};
const partial = { type: 'object', additionalProperties: false, properties: Object.fromEntries(COLORS.map((k) => [k, color])) };
const palette = {
  type: 'string',
  description: 'Eigene Palette nur fuer diese Karte. Leer = Palette aus theme.yml, daily = jeden Tag eine andere',
  enum: ['', 'daily', ...paletteNames],
};
const schema = (title, properties, required = []) => ({
  $schema: 'http://json-schema.org/draft-07/schema#',
  title,
  type: 'object',
  additionalProperties: false,
  required,
  properties,
});

// Eigene Icons zuerst; ein Name, den es auch bei simple-icons gibt (z. B. "apple"), nur EINMAL (enum darf keine Duplikate haben)
const iconNames = [
  ...customIcons.map((c) => ({ slug: c, desc: `eigenes Icon (config/icons/${c}.svg)` })),
  ...icons.filter((i) => !customIcons.includes(i.slug)).map((i) => ({ slug: i.slug, desc: i.title })),
];

const iconSlug = {
  description: 'Icon-Name von simpleicons.org, oder eine Datei in config/icons/. Unbekannt = Kachel mit Initialen.',
  type: 'string',
  // anyOf: Vorschlaege aus der Liste, aber jeder Text ist erlaubt (z. B. "bazzite")
  anyOf: [
    { enum: iconNames.map((n) => n.slug), markdownEnumDescriptions: iconNames.map((n) => n.desc) },
    { pattern: '^[a-z0-9.+-]+$' },
  ],
};

const schemas = {
  palettes: {
    $schema: 'http://json-schema.org/draft-07/schema#',
    title: 'Farbpaletten',
    type: 'object',
    additionalProperties: {
      type: 'object',
      additionalProperties: false,
      required: ['art', 'dark', 'light'],
      properties: {
        art: { enum: ['leaves', 'waves', 'dunes'], description: 'Motiv im Header' },
        dark: { ...variant, description: 'Farben fuer GitHub dunkel' },
        light: { ...variant, description: 'Farben fuer GitHub hell' },
      },
    },
  },

  theme: schema('Grund-Palette und Schriften', {
    preset: { enum: ['daily', ...paletteNames], description: 'Palette aus config/palettes.yml, oder daily = jeden Tag eine andere (siehe rotation)' },
    rotation: {
      type: 'object',
      additionalProperties: false,
      description: 'Nur fuer preset: daily',
      properties: {
        by: { enum: ['cycle', 'weekday'], description: 'cycle = der Reihe nach, Tag fuer Tag · weekday = 7 Eintraege, Montag bis Sonntag' },
        palettes: { type: 'array', minItems: 1, items: { enum: paletteNames }, description: 'Welche Paletten in welcher Reihenfolge' },
        timezone: { type: 'string', description: 'Zeitzone fuer den Tageswechsel, z. B. Europe/Zurich' },
      },
    },
    overrides: {
      type: 'object',
      additionalProperties: false,
      description: 'einzelne Farben der Palette ueberschreiben, pro Modus',
      properties: { dark: partial, light: partial },
    },
    fonts: {
      type: 'object',
      additionalProperties: false,
      properties: {
        display: { enum: ['space-grotesk', 'fraunces', 'inter'], description: 'Schrift fuer Titel' },
        body: { enum: ['inter'], description: 'Schrift fuer Text' },
      },
    },
  }, ['preset', 'fonts']),

  header: schema('Header-Banner', {
    palette,
    greeting: text('kleine Zeile ueber dem Namen'),
    name: text('grosser Name'),
    tagline: text('Zeile unter dem Namen'),
    tags: { type: 'array', items: { type: 'string' }, maxItems: 5, description: 'Pillen unten (max. 5)' },
    fireflies: { type: 'boolean', description: 'Lichtpunkte im Banner' },
  }, []),

  about: schema('About-Karte', {
    palette,
    section,
    labels: {
      type: 'object',
      additionalProperties: false,
      properties: { profile: lbl('Ueberschrift links', 'Profile'), languages: lbl('Ueberschrift rechts', 'Languages') },
    },
    profile: {
      type: 'array',
      description: 'Zeilen links: [Beschriftung, Wert]',
      maxItems: 8,
      items: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: 2 },
    },
    languages: {
      type: 'array',
      maxItems: 8,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'flag', 'level'],
        properties: {
          name: text('Name der Sprache'),
          flag: { enum: flags, markdownEnumDescriptions: flags.map((f) => countryName[f] || f), description: 'Laendercode der Flagge' },
          level: { type: 'integer', minimum: 0, maximum: 5, description: '0 bis 5 gefuellte Balken' },
          label: {
            type: 'string',
            description: 'Text rechts',
            anyOf: [{ enum: ['Native', 'Fluent', 'Advanced', 'Intermediate', 'Basics', 'Learning'] }, {}],
          },
        },
      },
    },
  }, ['section', 'profile', 'languages']),

  stack: schema('Stack-Karte', {
    palette,
    section,
    groups: {
      type: 'array',
      maxItems: 5,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['items'],
        properties: {
          title: text('Gruppenname, "" = ausblenden'),
          note: text('kleiner Zusatz neben dem Namen'),
          items: {
            type: 'array',
            maxItems: 18,
            items: {
              anyOf: [
                iconSlug,
                {
                  type: 'object',
                  additionalProperties: false,
                  required: ['icon'],
                  properties: { icon: iconSlug, label: text('eigene Beschriftung statt der automatischen') },
                },
              ],
            },
          },
        },
      },
    },
  }, ['section', 'groups']),

  music: schema('Music-Abschnitt', {
    palette,
    section,
    nowPlaying: {
      type: 'object',
      additionalProperties: false,
      required: ['uid'],
      properties: {
        uid: text('deine uid bei spotify-github-profile.kittinanx.com'),
        theme: { enum: ['default', 'compact', 'natemoo-re', 'novatorem', 'karaoke', 'spotify-embed', 'apple'] },
      },
    },
    onRepeat: {
      type: 'object',
      additionalProperties: false,
      required: ['provider'],
      properties: {
        provider: { enum: ['none', 'lastfm', 'spotify'], markdownEnumDescriptions: ['keine zweite Karte', 'Last.fm, 1 Secret (LASTFM_API_KEY)', 'eigene Spotify-App, 3 Secrets'] },
        user: text('Last.fm-Benutzername (nur bei lastfm)'),
        count: { type: 'integer', minimum: 1, maximum: 6 },
        range: { enum: ['week', 'month', 'half-year', 'all-time'] },
        title: lbl('Ueberschrift der Karte', 'On repeat'),
        rangeLabel: lbl('Text oben rechts', 'automatisch, z. B. last 4 weeks'),
      },
    },
  }, ['section', 'nowPlaying', 'onRepeat']),

  activity: schema('Activity-Karten', {
    palette,
    section,
    days: { type: 'integer', minimum: 30, maximum: 180, description: 'Tage im Balkendiagramm' },
    labels: {
      type: 'object',
      additionalProperties: false,
      properties: {
        total: lbl('Beschriftung links', 'Total contributions'),
        totalSub: lbl('kleine Zeile links', 'All time'),
        current: lbl('Beschriftung Mitte', 'Current streak'),
        longest: lbl('Beschriftung rechts', 'Longest streak'),
        dates: { type: 'boolean', description: 'Datumsbereiche unter den Streaks zeigen' },
        chart: lbl('Titel Diagramm, {days} = Anzahl Tage', 'Last {days} days'),
        chartCount: lbl('rechts oben, {n} = Summe', '{n} contributions'),
        peak: lbl('Markierung am hoechsten Balken, {n} {date}', 'Peak {n} · {date}'),
      },
    },
  }, ['section']),

  guestbook: schema('Guestbook', {
    palette,
    section,
    button: text('Text auf dem Button'),
    issue: { type: 'integer', minimum: 1, description: 'Nummer des Guestbook-Issues' },
    labels: {
      type: 'object',
      additionalProperties: false,
      properties: {
        lastSigned: lbl('Zeile ueber der Tabelle, {user} {date}', 'Last signed by {user} · {date}'),
        colGuest: lbl('Spaltentitel links', 'Guest'),
        colMessage: lbl('Spaltentitel rechts', 'Message'),
        mapCaption: lbl('Text unter der Karte, {pins} {guests}', '{pins} on the map · {guests} total'),
      },
    },
  }, ['section', 'issue']),
};

fs.mkdirSync(OUT, { recursive: true });
for (const [name, s] of Object.entries(schemas)) {
  fs.writeFileSync(path.join(OUT, `${name}.schema.json`), JSON.stringify(s, null, 2) + '\n');
}

// VS Code: welches Schema gehoert zu welcher Datei
const vscode = path.join(ROOT, '.vscode');
fs.mkdirSync(vscode, { recursive: true });
fs.writeFileSync(path.join(vscode, 'settings.json'), JSON.stringify({
  'yaml.schemas': Object.fromEntries(Object.keys(schemas).map((n) => [`./schemas/${n}.schema.json`, `config/${n}.yml`])),
}, null, 2) + '\n');
fs.writeFileSync(path.join(vscode, 'extensions.json'), JSON.stringify({ recommendations: ['redhat.vscode-yaml'] }, null, 2) + '\n');

if (require.main === module) console.log(`Schemas: ${Object.keys(schemas).length} Dateien, ${icons.length} Icons, ${flags.length} Flaggen`);
module.exports = { names: Object.keys(schemas) };