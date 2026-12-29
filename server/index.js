import http from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomInt } from 'node:crypto';
import { WebSocketServer } from 'ws';
import { Match } from './match.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
const rooms = new Map();

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x').pathname;
  if (url === '/override.json') { // which sprites have been replaced by hand
    const files = await readdir(path.join(root, 'public', 'override')).catch(() => []);
    res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify(files.filter(f => f.endsWith('.png')).map(f => f.slice(0, -4))));
  }
  const base = url.startsWith('/shared/') ? root : path.join(root, 'public');
  const file = path.join(base, url === '/' ? 'index.html' : url);
  if (!file.startsWith(path.join(root, 'public')) && !file.startsWith(path.join(root, 'shared'))) { res.writeHead(404); return res.end(); }
  try { const data = await readFile(file); res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' }); res.end(data); }
  catch { res.writeHead(404); res.end('Not found'); }
});

const wss = new WebSocketServer({ server, maxPayload: 2048,
  // the game messages repeat themselves, so compressing them saves most of the bandwidth
  perMessageDeflate: { zlibDeflateOptions: { level: 3, memLevel: 7 }, serverMaxWindowBits: 13, threshold: 128 } });
wss.on('connection', ws => {
  let room, player;
  ws.on('error', () => {});
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'join' && !player) {
      let code = String(m.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      if (!code) do { code = String(randomInt(1000, 10000)); } while (rooms.has(code));
      if (!rooms.has(code)) rooms.set(code, new Match(code, () => rooms.delete(code)));
      room = rooms.get(code); player = room.join(ws, m.token);
      if (!player) ws.send(JSON.stringify({ t: 'error', msg: 'That room already has two players.' }));
    } else if (player) room.message(player, m);
  });
  ws.on('close', () => player && room.leave(player, ws));
});
server.listen(process.env.PORT || 3000, () => console.log('Gladiator Arena on port', server.address().port));
