// Env: APP_PASSWORD (required), TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID (optional)
const http = require('http'), fs = require('fs');
const { APP_PASSWORD, TELEGRAM_BOT_TOKEN: BOT, TELEGRAM_CHAT_ID: CHAT, RENDER_EXTERNAL_URL, PORT = 3000 } = process.env;
const DB = __dirname + '/data.json';
let list = [];
try { list = JSON.parse(fs.readFileSync(DB)); } catch {}
const save = () => fs.writeFileSync(DB, JSON.stringify(list));

async function check(m) {
  if (m.busy || m.paused) return;
  m.busy = true; m.last = Date.now();
  let up = false, code = 0;
  try {
    const r = await fetch(m.url, { signal: AbortSignal.timeout(15000), headers: { 'User-Agent': 'MX-Uptime' } });
    code = r.status; up = r.ok; r.body?.cancel();
  } catch {}
  const was = m.history.at(-1)?.up;
  m.history = [...m.history, { up, code, ms: Date.now() - m.last, t: m.last }].slice(-500);
  delete m.busy; save();
  if (BOT && CHAT && (was === undefined ? !up : was !== up))
    fetch(`https://api.telegram.org/bot${BOT}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: CHAT, text: `${up ? '✅ UP' : '🔴 DOWN'}: ${m.name}\n${m.url}` }) }).catch(() => {});
}
setInterval(() => list.forEach(m => { if (Date.now() - (m.last || 0) >= m.every * 60000 - 1000) check(m); }), 10000);
// Keeps a free Render service awake
if (RENDER_EXTERNAL_URL) setInterval(() => fetch(RENDER_EXTERNAL_URL).catch(() => {}), 600000);

http.createServer((req, res) => {
  const send = (code, body, type = 'application/json') => { res.writeHead(code, { 'Content-Type': type + '; charset=utf-8' }); res.end(body); };
  if (req.url === '/') return send(200, fs.readFileSync(__dirname + '/index.html'), 'text/html');
  if (req.url !== '/api' || req.method !== 'POST') return send(404, '{}');
  let raw = '';
  req.on('data', c => { raw += c; if (raw.length > 1e5) req.destroy(); });
  req.on('end', () => {
    try {
      const { password, action, id, name, url, every } = JSON.parse(raw);
      if (!APP_PASSWORD || password !== APP_PASSWORD) return send(401, '{}');
      const m = list.find(x => x.id === id);
      if (action === 'add' && /^https?:\/\//i.test(url) && list.length < 50) {
        const n = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: String(name || url).slice(0, 60), url, every: Math.max(1, Number(every) || 5), history: [] };
        list.push(n); check(n);
      }
      if (action === 'pause' && m) m.paused = !m.paused;
      if (action === 'delete') list = list.filter(x => x !== m);
      save(); send(200, JSON.stringify(list));
    } catch { send(400, '{}'); }
  });
}).listen(PORT);
