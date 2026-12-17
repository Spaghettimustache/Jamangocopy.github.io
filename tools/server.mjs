// Push-Up Gardens game server: multiplayer + online leaderboard. No dependencies (plain Node 18+).
//   node tools/server.mjs                -> http://localhost:8787  (ws://localhost:8787/ws)
//
// Multiplayer: players are grouped into servers ("rooms") of up to 6, one per plot.
//   client -> {t:'hello', name, str, pets, ex, room?}     server -> {t:'welcome', id, room, slot, players}
//   client -> {t:'s', s:[x,y,z,yaw,speed,flags,ex,phase]}  (10x per second)
//   client -> {t:'info', name, str, pets, ex, chain, owner}  /  {t:'hatch', pet}
//   client -> {t:'gift', to, g}  (owner panel only)  ->  target gets {t:'gift', from, g}
//   pet numbers are id + 1000 * variant (0 normal, 1 gold, 2 diamond)
//   server -> {t:'snap', p:[[id,...state]]} (10x per second), {t:'join'|'leave'|'info'|'hatch', ...}
// Leaderboard:  POST /scores {name,level,money,pets,xp}   GET /scores?cat=level|money|pets|xp
// Status:       GET /health, GET /servers
// Scores are kept in leaderboard.json next to this file, or in DATA_FILE if set.
// Players can send any numbers from a browser, so treat the board as for fun, not for prizes.
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const FILE = process.env.DATA_FILE || join(dirname(fileURLToPath(import.meta.url)), 'leaderboard.json');
const PORT = process.env.PORT || 8787;
const MAX_PLAYERS = 6;
let scores = {};
try { if (existsSync(FILE)) scores = JSON.parse(readFileSync(FILE, 'utf8')); } catch { scores = {}; }
const CATS = ['level', 'money', 'pets', 'xp'];
let dirty = false;
setInterval(() => { if (dirty) { dirty = false; try { writeFileSync(FILE, JSON.stringify(scores)); } catch (e) { console.error('save failed', e.message); } } }, 5000);

const clean = (s, n = 16) => String(s || 'Player').replace(/[<>&"'`\u0000-\u001f]/g, '').trim().slice(0, n) || 'Player';
const num = (v, max = 1e18) => Math.max(0, Math.min(max, Number(v) || 0));

/* ---------------- HTTP ---------------- */
const send = (res, code, body) => {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' });
  res.end(JSON.stringify(body));
};
const hits = new Map();
const limited = req => {
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim(), now = Date.now();
  const h = (hits.get(ip) || []).filter(t => now - t < 60000); h.push(now); hits.set(ip, h);
  if (hits.size > 5000) hits.clear();
  return h.length > 30;
};

const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (req.method === 'OPTIONS') return send(res, 204, {});
  if (url.pathname === '/' || url.pathname === '/health') return send(res, 200, { ok: true, game: 'push-up-gardens', online: clients.size, servers: rooms.size, scores: Object.keys(scores).length });
  if (url.pathname === '/servers') return send(res, 200, [...rooms.values()].map(r => ({ id: r.id, players: r.players.size, max: MAX_PLAYERS })));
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
        const name = clean(d.name), id = 'p_' + name;
        // owner mode (?=owner) can give itself anything, so it stays off the shared board
        if (d.owner) { delete scores[id]; dirty = true; return send(res, 200, { ok: true, hidden: true }); }
        const row = { id, name };
        for (const c of CATS) row[c] = num(d[c]);
        scores[id] = row; dirty = true;
        send(res, 200, { ok: true });
      } catch { send(res, 400, { error: 'bad json' }); }
    });
    return;
  }
  send(res, 404, { error: 'not found' });
});

/* ---------------- minimal WebSocket (RFC 6455) ---------------- */
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
function frame(data, op = 1) {
  const p = Buffer.isBuffer(data) ? data : Buffer.from(data);
  const n = p.length, head = n < 126 ? Buffer.alloc(2) : n < 65536 ? Buffer.alloc(4) : Buffer.alloc(10);
  head[0] = 0x80 | op;
  if (n < 126) head[1] = n;
  else if (n < 65536) { head[1] = 126; head.writeUInt16BE(n, 2); }
  else { head[1] = 127; head.writeBigUInt64BE(BigInt(n), 2); }
  return Buffer.concat([head, p]);
}
class Sock {
  constructor(socket) {
    this.s = socket; this.buf = Buffer.alloc(0); this.frag = []; this.open = true; this.alive = true;
    socket.setNoDelay(true);
    socket.on('data', d => this.onData(d));
    socket.on('close', () => this.close());
    socket.on('error', () => this.close());
  }
  onData(d) {
    this.buf = Buffer.concat([this.buf, d]);
    if (this.buf.length > 1 << 20) return this.close();
    for (;;) {
      if (this.buf.length < 2) return;
      const b0 = this.buf[0], b1 = this.buf[1], fin = b0 & 0x80, op = b0 & 0x0f, masked = b1 & 0x80;
      let len = b1 & 0x7f, off = 2;
      if (len === 126) { if (this.buf.length < 4) return; len = this.buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (this.buf.length < 10) return; len = Number(this.buf.readBigUInt64BE(2)); off = 10; }
      if (!masked || len > 65536) return this.close();            // clients must mask; keep messages small
      if (this.buf.length < off + 4 + len) return;
      const mask = this.buf.subarray(off, off + 4), payload = Buffer.from(this.buf.subarray(off + 4, off + 4 + len));
      for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3];
      this.buf = this.buf.subarray(off + 4 + len);
      if (op === 8) return this.close();
      if (op === 9) { this.raw(frame(payload, 10)); continue; }      // ping -> pong
      if (op === 10) { this.alive = true; continue; }
      if (op === 1 || op === 2 || op === 0) {
        this.frag.push(payload);
        if (fin) { const msg = Buffer.concat(this.frag).toString('utf8'); this.frag = []; this.onmessage && this.onmessage(msg); }
      }
    }
  }
  raw(b) { if (this.open && !this.s.destroyed) this.s.write(b); }
  send(text) { this.raw(frame(text)); }
  ping() { this.raw(frame(Buffer.alloc(0), 9)); }
  close() {
    if (!this.open) return; this.open = false;
    try { this.s.end(frame(Buffer.alloc(0), 8)); } catch { /* already gone */ }
    this.s.destroy();
    this.onclose && this.onclose();
  }
}
server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  if (new URL(req.url, 'http://x').pathname !== '/ws' || !key || clients.size > 3000) { socket.destroy(); return; }
  const accept = createHash('sha1').update(key + GUID).digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n');
  const ip = (req.headers['x-forwarded-for'] || socket.remoteAddress || '').split(',')[0].trim();
  onConnect(new Sock(socket), ip);
});

/* ---------------- game servers (rooms of 6, one player per plot) ---------------- */
const rooms = new Map(), clients = new Set();
let nextRoom = 1, nextId = 1;

function pickRoom(want) {
  const r = rooms.get(Number(want));
  if (r && r.players.size < MAX_PLAYERS) return r;
  // fullest room that still has space, so servers fill up and feel busy
  let best = null;
  for (const room of rooms.values()) if (room.players.size < MAX_PLAYERS && (!best || room.players.size > best.players.size)) best = room;
  if (best) return best;
  const room = { id: nextRoom++, players: new Map() };
  rooms.set(room.id, room);
  return room;
}
const pub = p => ({ id: p.id, slot: p.slot, name: p.name, str: p.str, pets: p.pets, ex: p.ex, chain: p.chain, owner: p.owner, x: p.s[0], z: p.s[2] });
const PET_MAX = 3000;
const okPet = x => Number.isInteger(x) && x >= 0 && x < PET_MAX;
const broadcast = (room, msg, except) => { const txt = JSON.stringify(msg); for (const p of room.players.values()) if (p !== except) p.sock.send(txt); };

function onConnect(sock, ip) {
  const me = { id: nextId++, sock, room: null, slot: -1, name: 'Player', str: 0, pets: [], ex: 0, s: [0, 0, 0, 0, 0, 1, 0, 0], ip, msgs: 0 };
  clients.add(me);
  sock.onmessage = text => {
    if (++me.msgs > 40) return;                                  // at most 40 messages per second
    let m; try { m = JSON.parse(text); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'hello' && !me.room) {
      Object.assign(me, readInfo(m));
      const room = pickRoom(m.room);
      const used = new Set([...room.players.values()].map(p => p.slot));
      for (let k = 0; k < MAX_PLAYERS; k++) if (!used.has(k)) { me.slot = k; break; }
      me.room = room;
      sock.send(JSON.stringify({ t: 'welcome', id: me.id, room: room.id, slot: me.slot, players: [...room.players.values()].map(pub) }));
      room.players.set(me.id, me);
      broadcast(room, { t: 'join', p: pub(me) }, me);
      return;
    }
    if (!me.room) return;
    if (m.t === 's' && Array.isArray(m.s) && m.s.length === 8) {
      const v = m.s.map(Number);
      if (v.every(Number.isFinite)) { me.s = v; me.s[5] = v[5] & 7; me.s[6] = Math.max(0, Math.min(99, v[6] | 0)); }
    } else if (m.t === 'info') {
      Object.assign(me, readInfo(m));
      broadcast(me.room, { t: 'info', id: me.id, name: me.name, str: me.str, pets: me.pets, ex: me.ex, chain: me.chain, owner: me.owner }, me);
    } else if (m.t === 'hatch' && okPet(m.pet)) {
      if ((me.hatchT || 0) < Date.now() - 2000) { me.hatchT = Date.now(); broadcast(me.room, { t: 'hatch', id: me.id, pet: m.pet }, me); }
    } else if (m.t === 'gift' && me.owner && Number.isInteger(m.to) && m.g && typeof m.g === 'object') {
      // owner panel gifts: relayed to one player (any server). Small objects only.
      const g = m.g, txt = JSON.stringify(g);
      if (txt.length > 200 || typeof g.k !== 'string') return;
      for (const c of clients) if (c.id === m.to && c.room) { c.sock.send(JSON.stringify({ t: 'gift', from: me.name, g })); break; }
    }
  };
  sock.onclose = () => {
    clients.delete(me);
    const room = me.room; if (!room) return;
    room.players.delete(me.id);
    broadcast(room, { t: 'leave', id: me.id });
    if (!room.players.size) rooms.delete(room.id);
  };
}
function readInfo(m) {
  return { name: clean(m.name), str: num(m.str, 1e9), ex: Math.max(0, Math.min(99, m.ex | 0)),
    chain: !!m.chain, owner: !!m.owner,
    pets: Array.isArray(m.pets) ? m.pets.filter(okPet).slice(0, 3) : [] };
}

// 10 snapshots a second per room
setInterval(() => {
  for (const room of rooms.values()) {
    if (room.players.size < 2) continue;
    const txt = JSON.stringify({ t: 'snap', p: [...room.players.values()].map(p => [p.id, ...p.s]) });
    for (const p of room.players.values()) p.sock.send(txt);
  }
}, 100);
setInterval(() => { for (const c of clients) c.msgs = 0; }, 1000);
// keep connections alive through proxies and drop dead ones
setInterval(() => { for (const c of clients) { if (!c.sock.alive) { c.sock.close(); continue; } c.sock.alive = false; c.sock.ping(); } }, 25000);

server.listen(PORT, '0.0.0.0', () => console.log(`Push-Up Gardens server on port ${PORT} (ws path /ws), scores in ${FILE}`));
