// scripts/spotify-auth.js
// NUR fuer onRepeat.provider: spotify. EINMALIG lokal ausfuehren, um dein Spotify-Refresh-Token zu bekommen.
// Du kannst dafuer deine BESTEHENDE Spotify-App nehmen: einfach die Redirect-URI unten zusaetzlich eintragen.
// Das Token kommt danach als Secret ins Repo und wird nie committet.
//
//   SPOTIFY_CLIENT_ID=xxx SPOTIFY_CLIENT_SECRET=yyy node scripts/spotify-auth.js
//   (Windows PowerShell:  $env:SPOTIFY_CLIENT_ID="xxx"; $env:SPOTIFY_CLIENT_SECRET="yyy"; node scripts/spotify-auth.js)
//
// In der Spotify-App muss als Redirect URI exakt stehen:  http://127.0.0.1:8888/callback
// (Spotify erlaubt "localhost" nicht mehr, nur die Loopback-IP.)

const http = require('http');

const ID = process.env.SPOTIFY_CLIENT_ID;
const SECRET = process.env.SPOTIFY_CLIENT_SECRET;
const REDIRECT = 'http://127.0.0.1:8888/callback';
if (!ID || !SECRET) {
  console.error('Bitte SPOTIFY_CLIENT_ID und SPOTIFY_CLIENT_SECRET als Umgebungsvariablen setzen.');
  process.exit(1);
}

const authUrl = 'https://accounts.spotify.com/authorize?' + new URLSearchParams({
  client_id: ID,
  response_type: 'code',
  redirect_uri: REDIRECT,
  scope: 'user-top-read',
});

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, REDIRECT);
  if (url.pathname !== '/callback') return res.end();
  const code = url.searchParams.get('code');
  const tokenRes = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(`${ID}:${SECRET}`).toString('base64'),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: REDIRECT }),
  });
  const data = await tokenRes.json();
  if (!data.refresh_token) {
    res.end('Fehler, siehe Terminal.');
    console.error(data);
  } else {
    res.end('Fertig! Du kannst dieses Fenster schliessen und ins Terminal schauen.');
    console.log('\nSPOTIFY_REFRESH_TOKEN =\n' + data.refresh_token + '\n');
    console.log('-> Als Repo-Secret speichern, dann dieses Terminal leeren.');
  }
  server.close();
});

server.listen(8888, '127.0.0.1', () => {
  console.log('Oeffne diesen Link im Browser und erlaube den Zugriff:\n\n' + authUrl + '\n');
});
