// Tiny example backend for the ONLINE leaderboard (no dependencies).
//   node tools/leaderboard-server.mjs        -> http://localhost:8787
// Then set CONFIG.LEADERBOARD_API_URL = 'http://localhost:8787' in src/js/data.js and rebuild.
// API:  POST /scores  {id,name,level,money,pets,xp}     GET /scores?cat=level|money|pets|xp
// Scores are kept in leaderboard.json next to this file, or in DATA_FILE if set (point it at a
// persistent disk/volume on your host). For production, add authentication and validation
// (players can send any numbers from the browser).
// Deploy: see render.yaml (Render), Dockerfile (Fly.io, Railway, any Docker host) and README.
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const FILE = process.env.DATA_FILE || join(dirname(fileURLToPath(import.meta.url)), 'leaderboard.json');
const PORT = process.env.PORT || 8787;
let scores = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {};
const CATS = ['level', 'money', 'pets', 'xp'];

const send = (res, code, body) => {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' });
  res.end(JSON.stringify(body));
};

// simple per-IP limit: at most 30 score posts per minute
const hits = new Map();
const limited = req => {
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim(), now = Date.now();
  const h = (hits.get(ip) || []).filter(t => now - t < 60000); h.push(now); hits.set(ip, h);
  if (hits.size > 5000) hits.clear();
  return h.length > 30;
};

createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (req.method === 'OPTIONS') return send(res, 204, {});
  if (url.pathname === '/' || url.pathname === '/health') return send(res, 200, { ok: true, players: Object.keys(scores).length });
  if (url.pathname === '/scores' && req.method === 'GET') {
    const cat = CATS.includes(url.searchParams.get('cat')) ? url.searchParams.get('cat') : 'level';
    return send(res, 200, Object.values(scores).sort((a, b) => b[cat] - a[cat]).slice(0, 100));
  }
  if (url.pathname === '/scores' && req.method === 'POST') {
    if (limited(req)) return send(res, 429, { error: 'slow down' });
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
}).listen(PORT, '0.0.0.0', () => console.log('Leaderboard server on port ' + PORT + ', data in ' + FILE));
