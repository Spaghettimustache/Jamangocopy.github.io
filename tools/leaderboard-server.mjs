// Tiny example backend for the ONLINE leaderboard (no dependencies).
//   node tools/leaderboard-server.mjs        -> http://localhost:8787
// Then set CONFIG.LEADERBOARD_API_URL = 'http://localhost:8787' in src/js/data.js and rebuild.
// API:  POST /scores  {id,name,level,money,pets,xp}     GET /scores?cat=level|money|pets|xp
// Scores are kept in leaderboard.json next to this file. For production, add authentication
// and validation (players can send any numbers from the browser).
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const FILE = join(dirname(fileURLToPath(import.meta.url)), 'leaderboard.json');
const PORT = process.env.PORT || 8787;
let scores = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {};
const CATS = ['level', 'money', 'pets', 'xp'];

const send = (res, code, body) => {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' });
  res.end(JSON.stringify(body));
};

createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (req.method === 'OPTIONS') return send(res, 204, {});
  if (url.pathname === '/scores' && req.method === 'GET') {
    const cat = CATS.includes(url.searchParams.get('cat')) ? url.searchParams.get('cat') : 'level';
    return send(res, 200, Object.values(scores).sort((a, b) => b[cat] - a[cat]).slice(0, 100));
  }
  if (url.pathname === '/scores' && req.method === 'POST') {
    let body = '';
    req.on('data', c => { body += c; if (body.length > 4096) req.destroy(); });
    req.on('end', () => {
      try {
        const d = JSON.parse(body);
        // The game sends id 'me'; key players by name so each name has one row.
        const name = String(d.name || 'Player').replace(/[<>]/g, '').slice(0, 16);
        const row = { id: 'p_' + name, name };
        for (const c of CATS) row[c] = Math.max(0, Math.min(1e18, Number(d[c]) || 0));
        scores[row.id] = row;
        writeFileSync(FILE, JSON.stringify(scores));
        send(res, 200, { ok: true });
      } catch { send(res, 400, { error: 'bad json' }); }
    });
    return;
  }
  send(res, 404, { error: 'not found' });
}).listen(PORT, () => console.log('Leaderboard server on http://localhost:' + PORT));
