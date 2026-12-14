// BUREAU OF OBSERVATION · signal.bureauofobservation.com
// POST /register  {email, hp, lang, src, token?}  ->  {n, record, ingest, fixity, repeat}
// Keeps the address, the time, a fixity code. No IP is stored (only an hourly salted hash for the rate limit).

const MON = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
const p2 = (n) => String(n).padStart(2, '0');
const dtg = (d) => p2(d.getUTCDate()) + p2(d.getUTCHours()) + p2(d.getUTCMinutes()) + 'Z ' + MON[d.getUTCMonth()] + ' ' + String(d.getUTCFullYear()).slice(2);
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const LIMIT_PER_HOUR = 120; // generous: visitors at one venue share one IP

async function sha256hex(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

function cors(req, env) {
  const o = req.headers.get('Origin') || '';
  const ok = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).includes(o);
  return ok ? { 'Access-Control-Allow-Origin': o, 'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' } : null;
}

const json = (body, status, h) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...(h || {}) } });

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const h = cors(req, env);
    if (req.method === 'OPTIONS') return h ? new Response(null, { status: 204, headers: h }) : new Response(null, { status: 403 });
    if (url.pathname !== '/register') return new Response('RES 51R', { status: 404 });
    if (req.method !== 'POST') return new Response(null, { status: 405 });
    if (!h) return json({ error: 'origin' }, 403);

    let b;
    try { b = await req.json(); } catch { return json({ error: 'bad' }, 400, h); }
    // Honeypot: a field people never see. Bots that fill it get a quiet fake success.
    if (b.hp) return json({ n: 0, record: 'BORA RES 51R RCV 0000', ingest: dtg(new Date()), fixity: '00000000', repeat: false }, 200, h);

    const email = String(b.email || '').trim().toLowerCase();
    if (!EMAIL.test(email) || email.length > 254) return json({ error: 'email' }, 400, h);

    // Optional Turnstile check.
    if (env.TURNSTILE_SECRET) {
      const fd = new FormData();
      fd.append('secret', env.TURNSTILE_SECRET); fd.append('response', String(b.token || ''));
      const ip = req.headers.get('CF-Connecting-IP'); if (ip) fd.append('remoteip', ip);
      const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: fd });
      const v = await r.json();
      if (!v.success) return json({ error: 'challenge' }, 403, h);
    }

    // Rate limit by hashed IP per hour.
    const now = new Date();
    const hour = now.toISOString().slice(0, 13);
    const ipk = hour + ':' + (await sha256hex((req.headers.get('CF-Connecting-IP') || '?') + '|' + hour + '|bora')).slice(0, 24);
    if (Math.random() < 0.02) await env.DB.prepare('DELETE FROM hits WHERE k < ?1').bind(hour).run();
    const hit = await env.DB.prepare('INSERT INTO hits (k, count) VALUES (?1, 1) ON CONFLICT(k) DO UPDATE SET count = count + 1 RETURNING count').bind(ipk).first();
    if (hit && hit.count > LIMIT_PER_HOUR) return json({ error: 'rate' }, 429, h);

    // Already registered: return the same record, do not add a second row.
    const old = await env.DB.prepare('SELECT n, created_at, fixity FROM receivers WHERE email = ?1').bind(email).first();
    if (old) return json({ n: old.n, record: 'BORA RES 51R RCV ' + String(old.n).padStart(4, '0'), ingest: dtg(new Date(old.created_at)), fixity: old.fixity, repeat: true }, 200, h);

    const created = now.toISOString();
    const lang = String(b.lang || '').slice(0, 16), src = String(b.src || '').slice(0, 32);
    const ins = await env.DB.prepare('INSERT INTO receivers (email, created_at, fixity, lang, src) VALUES (?1, ?2, ?3, ?4, ?5) RETURNING n')
      .bind(email, created, 'pending', lang, src).first();
    const fixity = (await sha256hex(ins.n + '|' + email + '|' + created)).slice(0, 8).toUpperCase();
    await env.DB.prepare('UPDATE receivers SET fixity = ?1 WHERE n = ?2').bind(fixity, ins.n).run();
    return json({ n: ins.n, record: 'BORA RES 51R RCV ' + String(ins.n).padStart(4, '0'), ingest: dtg(now), fixity, repeat: false }, 200, h);
  },
};
