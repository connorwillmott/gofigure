// Serve only this demo and the shipped CSS and preset renderer it reuses.
const {createServer} = require('node:http');
const {readFileSync} = require('node:fs');
const {resolve, extname} = require('node:path');

const dist = resolve(__dirname, '../../dist');
const routes = new Map([
  ['/', resolve(__dirname, 'index.html')],
  ['/store.css', resolve(__dirname, 'store.css')],
  ['/theme.css', resolve(__dirname, 'theme.css')],
  ['/store.js', resolve(__dirname, 'store.js')],
  ['/packs.js', resolve(__dirname, 'packs.js')],
  ['/avatars.js', resolve(dist, 'avatars.js')],
]);
for (const file of ['game-menu.css', 'friends/friends.css', 'achievements.css',
                    'players.css', 'guest-scores.css', 'avatars.css']) {
  routes.set('/' + file, resolve(dist, file));
}
const types = {'.html':'text/html', '.js':'text/javascript', '.css':'text/css'};
createServer((req, res) => {
  const file = routes.get(req.url);
  if (!file || req.method !== 'GET') return res.writeHead(404).end();
  res.writeHead(200, {
    'Content-Type': types[extname(file)] + '; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(readFileSync(file));
}).listen(8769, '127.0.0.1', () => console.log('http://127.0.0.1:8769/'));

