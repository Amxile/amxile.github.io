/* The live screen of /rinko/: one tube that stays on the page while the text works it. WebGL2 and Web Audio, no
   dependencies. A small relative of RINKŌ SCOPE, written for this page: it makes its own sound and draws those very samples.
   Beam: every stretch of the line gets the light of the time spent on it, so slow is bright (Gaussian spot, erf ends).
   Phosphor: colours and fading times as in RINKŌ SCOPE (RCA 1961, Tektronix 1966, Dyall 1948); how far a slow layer may
   build up, how long it may stay outside the seven strips, and the 30 ms of the eye, are settings. Loudness: ITU-R BS.1770 K-weighting, 400 ms and 3 s. */
(() => {
  const root = document.getElementById('scope'); if (!root) return;
  const face = root.querySelector('.face'), cv = root.querySelector('canvas.light'), ov = root.querySelector('canvas.wire'), g2 = ov.getContext('2d');
  const gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return;   // the stills stay
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), TAU = Math.PI * 2, SR = 48000;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
  const $ = (s, r = root) => r.querySelector(s), $$ = (s, r = root) => [...r.querySelectorAll(s)];

  /* ---------- phosphors: flash colour, afterglow colour, share and time constant of four layers ---------- */
  const PH = [
    ['P31', [0, 1, .2578], [0, 1, .2578], [.97659, .01529, .00569, .00243], [.0015, .0299, .2206, 1.8639]],
    ['P20', [.5986, .6941, 0], [.5986, .6941, 0], [.99658, .00293, .00043, .00007], [0, .0293, .2415, 2.03]],
    ['P7', [.1654, .3181, .9361], [.1713, .4094, .0138], [.67233, .06837, .1073, .152], [.0016, .0353, .5204, 7.2483]],
    ['P11', [0, .209, .4715], [0, .209, .4715], [.99028, .00766, .00168, .00039], [0, .0207, .1688, 1.4942]],
    ['P4', [.2439, .3901, .4994], [.2439, .3901, .4994], [.98954, .00788, .00202, .00056], [.0014, .0278, .2017, 1.6263]],
    ['P12', [.4401, .0538, 0], [.4401, .0538, 0], [0, 1, 0, 0], [0, .0912, 1, 1]],
    ['P14', [.2707, .0707, 2.569], [.5969, .233, 0], [.71772, .10783, .09345, .081], [.0017, .0289, .4122, 6.6395]]
  ].map(([n, a, b, w, tau]) => { const m = Math.max(...a.map((v, i) => (v + b[i]) / 2)); return { n, a: a.map(v => v / m), b: b.map(v => v / m), w, tau }; });
  const css = p => `rgb(${PH[p].a.map(v => Math.round(255 * Math.pow(clamp(v), 1 / 2.2))).join(',')})`;

  /* ---------- state ---------- */
  const MODES = ['xy', 'gonio', 'sweep', 'loud', 'spec'];
  const RATIO = [null, [1, 1], [4, 5], [3, 4], [2, 3], [1, 2]];        // left : right; the first stop is the bureau's seal
  const REST = { xy: [.8, .3], gonio: [.5, .5], sweep: [0, .4], loud: [.4, .7], spec: [.3, .6] };
  const S = { m: 'xy', x: 0, y: .5, tx: 0, ty: .5, auto: null, drum: 0, turn: 0, tturn: 0, strips: false, ph: 0, pick: -1, drag: false, touched: false, t: 0, lum: 1 };
  let was = 'xy', morph = 1;                                             // the mode being left, and how far the new one has come

  /* ---------- the sound ---------- */
  const N = 1 << 17, M = N - 1, L = new Float32Array(N), R = new Float32Array(N); let wi = 0;
  const table = c => { const t = new Float32Array(2049); for (let i = 0; i <= 2048; i++) for (let n = 1; n < 40; n++) { const k = c(n) * (n > 1 ? Math.sin(Math.PI * n / 40) / (Math.PI * n / 40) : 1); if (k) t[i] += k * Math.sin(n * i / 2048 * TAU); } return t; };
  const WAVE = [table(n => n === 1 ? 1 : 0), table(n => n % 2 ? (n % 4 === 1 ? 1 : -1) * 8 / (Math.PI * n) ** 2 : 0), table(n => n % 2 ? 3.2 / Math.PI / n : 0), table(n => 1.7 / Math.PI / n * (n % 2 ? 1 : -1))];
  const look = (t, p) => { const f = (p - Math.floor(p)) * 2048, i = f | 0; return t[i] + (t[i + 1] - t[i]) * (f - i); };
  const seal = (() => {                                                  // the seal in one stroke: round the ring, and over it five times
    const C = 300, r0 = 249.06, st = [[[447.5, 102.5], [102.5, 447.5]], [[217.66, 532.34], [400, 350], [400, 150], [303.53, 53.53]], [[296.47, 53.53], [200, 150], [200, 350], [382.34, 532.34]], [[497.5, 447.5], [152.5, 102.5]]]
      .map(s => s.map(([x, y]) => [x - C, C - y]));
    const ang = p => Math.atan2(p[1], p[0]), near = (a, b) => a + ((b - a + 3 * Math.PI) % TAU) - Math.PI, out = [];
    const arc = (a, b) => { const n = Math.max(2, Math.abs(b - a) * r0 | 0); for (let i = 0; i < n; i++) { const q = a + (b - a) * i / n; out.push([Math.cos(q), Math.sin(q)]); } };
    let a = ang(st[0][0]); arc(a, a + TAU);
    st.forEach((s, k) => {
      if (k) { const b = near(a, ang(s[0])); arc(a, b); }
      for (let j = 1; j < s.length; j++) { const p = s[j - 1], q = s[j], n = Math.hypot(q[0] - p[0], q[1] - p[1]) | 0; for (let i = 0; i < n; i++) out.push([mix(p[0], q[0], i / n) / r0, mix(p[1], q[1], i / n) / r0]); }
      a = ang(s[s.length - 1]);
    });
    arc(a, near(a, ang(st[0][0]))); return out;
  })();
  const syn = { g: { xy: 1, gonio: 0, sweep: 0, loud: 0, spec: 0 }, x: 0, y: .5, r0: 0, r1: 0, rm: 1, p: 0, p2: 0, sp: 0, drum: 0, lo: 0, bp: 0, nl: 0, nr: 0, hl: 0, hr: 0, breathe: 0 };
  // K-weighting, two biquads a side; energy of each 10 ms is kept for the loudness curve
  const kw = [[0, 0, 0, 0], [0, 0, 0, 0]]; let acc = 0, accN = 0; const E10 = new Float32Array(1500); let eN = 0, born = 0;
  function kfilt(z, x) {
    let y = 1.53512485958697 * x + z[0]; z[0] = -2.69169618940638 * x + 1.69065929318241 * y + z[1]; z[1] = 1.19839281085285 * x - .73248077421585 * y;
    const v = y + z[2]; z[2] = -2 * y + 1.99004745483398 * v + z[3]; z[3] = y - .99007225036621 * v; return v;
  }
  function figure(k, t, y) {                                             // XY: left and right at time t for stop k
    if (!k) { const q = seal[(t * 60 % 1) * seal.length | 0], th = (y - .5) * TAU, d = 1 + .35 * q[0] * Math.sin(th); return [q[0] * Math.cos(th) / d, q[1] / d]; }
    const [a, b] = RATIO[k], w = TAU * (180 / a * t % 1); return [Math.sin(a * w), Math.sin(b * w + y * Math.PI)];
  }
  let own = null, ag = 1; const NIL = { xy: 0, gonio: 0, sweep: 0, loud: 0, spec: 0 };   // the visitor's sound: { l, r, p } from a file, { a, b } from a microphone
  function weigh(l, r) { const a = kfilt(kw[0], l), b = kfilt(kw[1], r); acc += a * a + b * b; if (++accN === 480) { E10[eN++ % 1500] = acc / 480; acc = accN = 0; } }
  function listen(n) {                                                   // the newest samples of the microphone
    n = Math.min(n, 2048); own.a.getFloatTimeDomainData(own.x); own.b.getFloatTimeDomainData(own.y);
    for (let i = 0; i < n; i++) { const j = wi + i, l = own.x[2048 - n + i], r = own.y[2048 - n + i]; L[j & M] = l; R[j & M] = r; weigh(l, r); } wi += n;
  }
  function produce(n) {
    for (let i = 0; i < n; i++) {
      const j = wi + i, t = j / SR;
      if (!(j & 63)) {                                                   // controls move every 1.3 ms, smoothly
        for (const m of MODES) syn.g[m] += ((m === S.m ? 1 : 0) - syn.g[m]) * .018;
        syn.x += (S.x - syn.x) * .1; syn.y += (S.y - syn.y) * .1; syn.drum += (S.drum - syn.drum) * .02;
        const k = Math.round(S.x * 5); if (S.m === 'xy' && syn.rm >= 1 && k !== syn.r1) { syn.r0 = syn.r1; syn.r1 = k; syn.rm = 0; }
        syn.rm = Math.min(1, syn.rm + 1 / 260);
        { const h = t % 3; syn.breathe = S.strips ? Math.min(1, h * 60, Math.max(0, (1.2 - h) * 60)) : 1; }                  // the strips: one note every three seconds
      }
      let l = 0, r = 0; let bl = 0, br = 0; const G = own ? NIL : syn.g, X = syn.x, Y = syn.y; if (own && own.l) { l = own.l[own.p]; r = own.r[own.p]; if (++own.p >= own.l.length) own.p = 0; }
      if (G.xy > .001) {
        const b = figure(syn.r1, t, Y); let [p, q] = b;
        if (syn.rm < 1) { const a = figure(syn.r0, t, Y), e = ease(syn.rm); p = mix(a[0], p, e); q = mix(a[1], q, e); }
        l += .8 * G.xy * p; r += .8 * G.xy * q;
      }
      if (G.gonio > .001) {                                              // likeness: one note, two notes, noise
        const s = Math.sin(TAU * (165 * t % 1)), u = Math.sin(TAU * (247.5 * t % 1) + .4), k = clamp(Y * 2 - 1), z = clamp(1 - Y * 2);
        syn.nl += (Math.random() * 2 - 1 - syn.nl) * .5; syn.nr += (Math.random() * 2 - 1 - syn.nr) * .5; syn.hl += (syn.nl - syn.hl) * .16; syn.hr += (syn.nr - syn.hr) * .16;
        const env = z ? 1.5 * (.26 + Math.exp(-(t * 1.6 % 1) * 5)) : 0, a = s * (1 - z) + (syn.nl - syn.hl) * env * z, b = (k * s + (1 - k) * u) * (1 - z) + (syn.nr - syn.hr) * env * z;
        l += .72 * G.gonio * a * Math.min(1, 2 - 2 * X); r += .72 * G.gonio * b * Math.min(1, 2 * X);
      }
      if (G.sweep > .001) {
        syn.p += 60 * 2 ** (Y * 3) / SR; const w = X * 3, k = Math.min(2, w | 0); let s = mix(look(WAVE[k], syn.p), look(WAVE[k + 1], syn.p), w - k) * .72 * syn.breathe;
        if (syn.drum > .001) { const u = t * 1.8 % 1 / 1.8, kick = Math.sin(TAU * (50 * u + 3 * (1 - Math.exp(-28 * u)))) * Math.exp(-u * 9) * Math.min(1, u * 400); s = mix(s, s * .2 + kick * .78, syn.drum); }
        l += G.sweep * s; r += G.sweep * s;
      }
      if (G.loud > .001 || G.spec > .001) {
        const c = t * TAU; bl = l; br = r;
        if (G.loud > .001) {
          const rate = 1 + X * 5, dep = Math.min(1, X * 4); syn.p2 += rate / SR; const env = 1 - dep + dep * Math.exp(-(syn.p2 % 1) * 5) * Math.min(1, (syn.p2 % 1) * 60), a = G.loud * env * 10 ** ((Y * 34 - 34) / 20) * .42;
          l += a * (Math.sin(110 * c) + .7 * Math.sin(165.3 * c) + .5 * Math.sin(220.4 * c) + .4 * Math.sin(277.5 * c)); r += a * (Math.sin(110 * c) + .7 * Math.sin(164.7 * c) + .5 * Math.sin(219.6 * c) + .4 * Math.sin(276.9 * c));
        }
        if (G.spec > .001) {                                             // a saw through a low-pass that opens four times a second
          syn.sp += 55 * 2 ** (X * 4) / SR; syn.sp -= Math.floor(syn.sp); const h = t * 4 % 1, f = Math.min(.45, 180 * 2 ** (Y * 5.6) * (.35 + 1.3 * Math.exp(-h * 6)) / SR), k = 2 * Math.sin(Math.PI * f), v = syn.sp * 2 - 1 + (Math.random() - .5) * .5 * Math.exp(-(t * 2 % 1) * 30);
          for (let o = 0; o < 2; o++) { syn.lo += k * .5 * syn.bp; const hp = v - syn.lo - .5 * syn.bp; syn.bp += k * .5 * hp; }
          const s = G.spec * syn.lo * .42 * (.35 + .65 * Math.exp(-h * 3)); l += s; r += s;
        }
      }
      L[j & M] = l; R[j & M] = r;
      if (S.m === 'loud' && !own) { if (G.loud > .05) weigh((l - bl) / G.loud, (r - br) / G.loud); } else weigh(l, r);   // the sound being left is not counted
    }
    wi += n;
  }
  function past() {                                                      // the twelve seconds before: the same beat, reckoned instead of played
    kw[0].fill(0); kw[1].fill(0); acc = accN = 0; syn.p2 = 0; born = eN - 1500; if (own) { E10.fill(1e-6); born = eN; return; }
    for (let i = 1; i <= 1500; i++) { const t = -i / 100, h = ((t * (1 + REST.loud[0] * 5)) % 1 + 1) % 1, y = .62 + .3 * Math.sin(t * .9); E10[(eN - i + 3000) % 1500] = .28 * (Math.exp(-h * 5) * Math.min(1, h * 60)) ** 2 * 10 ** ((y * 34 - 34) / 10); }
  }
  const lufs = (end, n) => { let s = 0; for (let i = 1; i <= n; i++) s += E10[(end - i + 3000) % 1500]; return -.691 + 10 * Math.log10(s / n + 1e-9); };

  /* ---------- hearing it: the same samples, handed to the speakers a tenth of a second ahead ---------- */
  let ctx = null, gain = null, on = false, nextT = 0, base = 0, t0 = 0, timer = 0;
  function pump() {
    if (!on || ctx.state !== 'running' || (own && own.a)) return;
    if (nextT < ctx.currentTime + .005) { nextT = t0 = ctx.currentTime + .04; base = wi; }
    while (nextT < ctx.currentTime + .1) {
      const n = 1024; produce(n); const b = ctx.createBuffer(2, n, SR), l = b.getChannelData(0), r = b.getChannelData(1);
      for (let i = 0; i < n; i++) { const j = (wi - n + i) & M; l[i] = L[j]; r[i] = R[j]; }
      const s = ctx.createBufferSource(); s.buffer = b; s.connect(gain); s.start(nextT); nextT += n / SR;
    }
  }
  async function sound(v) {
    if (v && !ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { ctx = new C({ sampleRate: SR }); } catch (e) { ctx = new C(); } gain = ctx.createGain(); gain.gain.value = 0; gain.connect(ctx.destination); }
    on = v; snd.setAttribute('aria-pressed', v);
    if (v) { nextT = 0; await ctx.resume(); level(); clearInterval(timer); timer = setInterval(pump, 25); wake(); }
    else if (ctx) { level(); clearInterval(timer); setTimeout(() => { if (!on) ctx.suspend(); }, 260); }
  }
  const level = () => { if (ctx) gain.gain.setTargetAtTime(on && S.tturn < .5 && !(own && own.a) ? (own ? .8 : S.m === 'xy' && Math.round(S.x * 5) === 0 ? .16 : .34) : 0, ctx.currentTime, .07); };
  const snd = $('.snd'); snd.addEventListener('click', () => sound(!on));
  document.addEventListener('visibilitychange', () => { if (!ctx || !on) return; document.hidden ? ctx.suspend() : ctx.resume(); });

  /* ---------- the picture as a line: x to ±A, y to ±1, and the light of each stretch ---------- */
  const MAX = 9000, geo = () => ({ n: 0, x: new Float32Array(MAX), y: new Float32Array(MAX), e: new Float32Array(MAX) }), GA = geo(), GB = geo(), buf = new Float32Array(3 * MAX);
  let A = 4 / 3, W = 0, H = 0, D = 1, r1 = 0, r0 = 0;
  const put = (o, x, y, e) => { if (o.n < MAX - 1) { o.x[o.n] = x; o.y[o.n] = y; o.e[o.n++] = e; } };
  const INK = 1 / 26;                                                    // light per unit of length for lines that are not a sound's own path
  const re = new Float32Array(4096), im = new Float32Array(4096), hann = Float32Array.from({ length: 4096 }, (_, i) => .5 - .5 * Math.cos(i / 4096 * TAU));
  function fft() {
    const n = 4096; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let s = 2; s <= n; s <<= 1) { const a = -TAU / s, wr = Math.cos(a), wj = Math.sin(a); for (let i = 0; i < n; i += s) { let cr = 1, ci = 0; for (let k = 0; k < s / 2; k++) { const p = i + k, q = p + s / 2, tr = re[q] * cr - im[q] * ci, ti = re[q] * ci + im[q] * cr; re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti; const c = cr * wr - ci * wj; ci = cr * wj + ci * wr; cr = c; } } }
  }
  const COL = 168, ROW = 30, hist = []; let hT = 0;
  function spectrum() {
    for (let i = 0; i < 4096; i++) { const j = (r1 - 4096 + i) & M; re[i] = (L[j] + R[j]) * .5 * hann[i]; im[i] = 0; } fft();
    const o = new Float32Array(COL); for (let c = 0; c < COL; c++) {
      const lo = 30 * 600 ** (c / COL) / SR * 4096, hi = 30 * 600 ** ((c + 1) / COL) / SR * 4096; let p = 0;
      const pw = k => re[k] ** 2 + im[k] ** 2, q = Math.floor(lo);
      if (hi - lo < 1.5) p = Math.exp(mix(Math.log(pw(q) + 1e-9), Math.log(pw(q + 1) + 1e-9), lo - q)); else for (let k = q; k <= hi; k++) p = Math.max(p, pw(k));
      o[c] = clamp((10 * Math.log10(p / 1024 ** 2 + 1e-12) + 84) / 84);
    } return o;
  }
  const geom = {
    xy(o, n) { for (let i = 0; i <= n; i++) { const j = (r1 - 1 - n + i) & M; put(o, L[j] * ag, R[j] * ag, 1 / n); } },
    gonio(o, n) { for (let i = 0; i <= n; i++) { const j = (r1 - 1 - n + i) & M; put(o, (R[j] - L[j]) * .672 * ag, (R[j] + L[j]) * .672 * ag, 1 / n); } },
    sweep(o) {                                                           // starts where the sound crosses zero on its way up
      const f = 60 * 2 ** (syn.y * 3), win = S.strips ? 7 * SR / f : 960, v = j => (L[j & M] + R[j & M]) * .5; let a = r1 - Math.ceil(win) - 2, k = 0, fr = 0;
      for (; k < 1700; k++, a--) if (v(a) <= 0 && v(a + 1) > 0) { fr = -v(a) / (v(a + 1) - v(a)); break; }
      if (S.strips) { const pk = d => { let q = 0; for (let i = 0; i < 150; i++) q = Math.max(q, Math.abs(v(r1 - 1 - d - i))); return q; }; if (Math.min(pk(0), pk(Math.ceil(win) + 100)) < .7) return; }   // no sound, no sweep: only the afterglow is left
      if (k === 1700) { a = r1 - Math.ceil(win) - 2; fr = 0; }
      const w = A * (S.strips ? 1 : .94), n = Math.ceil(win); for (let i = 0; i <= n; i++) { const p = a + fr + i, q = Math.floor(p); put(o, -w + 2 * w * Math.min(1, i / win), mix(v(q), v(q + 1), p - q) * .92 * ag, .42 / n); }
    },
    loud(o) {
      const end = eN, n = 400, w = A * .94; for (const [len, k] of [[40, 1], [300, .3]]) { let px, py; for (let i = 0; i <= n; i++) { const e = end - (n - i) * 3; if (e < born + 40) continue; const y = clamp((lufs(e % 1500 + 1500, len) + 48) / 48) * 1.7 - .85, x = -w + 2 * w * i / n; if (px !== undefined) o.e[o.n - 1] = Math.hypot(x - px, y - py) * INK * k; put(o, x, y, 0); px = x; py = y; } }
    },
    spec(o) {                                                            // older lines further back; what a nearer line covers is not drawn
      const w = 1.52 * A, x0 = -.93 * A, dx = w / COL, fr = hT / .075, top = new Float32Array(COL + ROW + 2).fill(-9); let live = spectrum();
      for (let l = 0; l < Math.min(ROW, hist.length + 1); l++) {
        const h = l ? hist[l - 1] : live, sh = l ? l - 1 + fr : 0, yb = -.8 + sh * .034, xs = x0 + sh * dx * 1.0, k = Math.pow(1 - l / ROW, 1.3) * (l ? .5 : 1.15), si = Math.round(sh); let up = true;
        for (let c = 0; c < COL; c++) { const y = yb + h[c] * .86, vis = y > top[c + si] + .002; if (vis || !up) put(o, xs + c * dx, y, vis ? Math.hypot(dx, c + 1 < COL ? (h[c + 1] - h[c]) * .86 : 0) * INK * k : 0); up = !vis; if (vis) top[c + si] = y; }
        if (o.n) o.e[o.n - 1] = 0;
      }
    }
  };
  let slowT = 0;
  function slow(o, dt) {                                                 // inside the tube the sound is slowed until the eye can follow the spot
    const n = 40; for (let i = 0; i <= n; i++) { const p = spot(slowT + dt * i / n); put(o, p[0], p[1], 1 / n); } slowT += dt;
  }
  const spot = t => { const w = t * .95; return [.8 * Math.sin(2 * w), .8 * Math.sin(3 * w + .6 * Math.sin(t * .3))]; };

  /* ---------- the light ---------- */
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\nprecision highp float;\n' + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const prog = (v, f) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  const FULL = 'void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);gl_Position=vec4(q*2.-1.,0.,1.);}';
  const beam = prog(`layout(location=0) in vec3 a; layout(location=1) in vec3 b; uniform vec2 R; uniform float A,s; out vec3 v; flat out float l;
    void main(){ vec2 p=(vec2(a.x/A,a.y)*.5+.5)*R, q=(vec2(b.x/A,b.y)*.5+.5)*R, d=q-p; l=length(d); vec2 t=l>1e-3?d/l:vec2(1.,0.), n=vec2(-t.y,t.x);
      float e=3.*s, u=(gl_VertexID&1)==0?-e:l+e, w=(gl_VertexID>>1)==0?-e:e; v=vec3(u,w,a.z); gl_Position=vec4((p+t*u+n*w)/R*2.-1.,0.,a.z>0.?1.:0.); }`,
    `in vec3 v; flat in float l; uniform float s,G; out vec4 o; float erf(float x){ float a=abs(x),t=1.+(.278393+(.230389+.078108*a*a)*a)*a; t*=t; return sign(x)*(1.-1./(t*t)); }
    void main(){ float L=max(l,.4), k=.70710678/s; o=vec4(v.z*G*(erf(v.x*k)-erf((v.x-L)*k))/(2.*L)*exp(-v.y*v.y*k*k)); }`);
  const fade = prog(FULL, `uniform sampler2D P,Q; uniform vec4 K[7],Z[7]; uniform float strips; uniform int ph; out vec4 o;
    void main(){ ivec2 c=ivec2(gl_FragCoord.xy); int i=strips>.5?clamp(int(gl_FragCoord.x/float(textureSize(P,0).x)*7.),0,6):ph; vec4 s=texelFetch(P,c,0),k=K[i]; float d=min(texelFetch(Q,c,0).r,40.);
      o=vec4(s.x*k.x+d*(1.-k.x), max(s.yzw*k.yzw, Z[i].yzw*min(d,2.5))); }`);
  const show = prog(`uniform vec4 V,T; uniform vec2 R; uniform float A,F,B; out vec2 q;
    void main(){ q=vec2(gl_VertexID&1,gl_VertexID>>1); vec2 f=(q*2.-1.)*vec2(A*F,F); float z=B, u=f.x*V.x+z*V.y, w=-f.x*V.y+z*V.x, v=f.y*V.z-w*V.w, d=f.y*V.w+w*V.z, h=(15.-d)/15.;
      vec2 p=vec2(T.x*h+u*T.z, T.y*h-v*T.z); gl_Position=vec4(p.x/R.x*2.-h, h-p.y/R.y*2., 0., h); }`,
    `in vec2 q; uniform sampler2D P; uniform vec4 Z[7]; uniform vec3 C[7],G[7]; uniform float strips; uniform int ph,pick; out vec4 o;
    void main(){ int i=strips>.5?clamp(int(q.x*7.),0,6):ph; vec4 s=texture(P,q); vec3 c=C[i]*(s.x*Z[i].x)+G[i]*(s.y+s.z+s.w); float m=max(max(c.r,c.g),max(c.b,1e-6)); c=pow(c/m*(1.-exp(-m*1.2)),vec3(1./2.2)); c+=(1.-c)*.45*smoothstep(1.2,6.,m); if(strips>.5&&pick>=0&&pick!=i) c*=.35; const vec3 k=vec3(11.,11.,10.)/255.; o=vec4(k+(1.-k)*c,1.); }`);
  const vb = gl.createBuffer(), va = gl.createVertexArray(), none = gl.createVertexArray();
  gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW);
  for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 12, i * 12); gl.vertexAttribDivisor(i, 1); }
  let tx = [];
  const target = () => { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, cv.width, cv.height); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return { t, f }; };
  const flat = k => new Float32Array(PH.flatMap(k)), FZ = flat(p => p.w), FA = flat(p => p.a), FB = flat(p => p.b);
  const bind = (u, t) => { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); };

  /* ---------- the tube behind the face (drawn when the screen turns) ---------- */
  const FACE = 2.5, HALF = 1.95; let cy = 1, sy = 0, cp = 1, sp = 0, SC = 1, ox = 0, oy = 0, fit = null, rings, ribs, edge, lip, gun, plates;
  const aim = (a, b) => { cy = Math.cos(a); sy = Math.sin(a); cp = Math.cos(b); sp = Math.sin(b); };
  const P = (x, y, z) => { z += .95; const u = x * cy + z * sy, w = -x * sy + z * cy, v = y * cp - w * sp, d = y * sp + w * cp, k = SC * 15 / (15 - d); return [ox + u * k, oy - v * k]; };
  const sect = (rx, ry, n, z, K = 72) => Array.from({ length: K + 1 }, (_, i) => { const c = Math.cos(i / K * TAU), s = Math.sin(i / K * TAU), e = 2 / n; return [Math.sign(c) * Math.abs(c) ** e * rx, Math.sign(s) * Math.abs(s) ** e * ry, z]; });
  function build() {
    const wall = z => { if (z <= -.7) return [.58, .58, 2]; const t = Math.min(1, (z + .7) / 2.7), e = ease(t); return [mix(.58, HALF * A, e), mix(.58, HALF, e), 2 + 7 * e]; };
    rings = [-5.3, -4.2, -3.1, -2, -.7, 0, .6, 1.2, 1.8].map(z => sect(...wall(z), z));
    ribs = Array.from({ length: 16 }, (_, i) => Array.from({ length: 34 }, (_, j) => { const z = -5.3 + j / 33 * (FACE + 5.3), [rx, ry, n] = wall(z), a = (i + .5) / 16 * TAU, c = Math.cos(a), s = Math.sin(a), e = 2 / n; return [Math.sign(c) * Math.abs(c) ** e * rx, Math.sign(s) * Math.abs(s) ** e * ry, z]; }));
    edge = sect(HALF * A, HALF, 14, FACE, 140); lip = sect(HALF * A * .95, HALF * .94, 14, FACE + .12, 140);
    const can = (r, a, b) => [sect(r, r, 2, a, 36), sect(r, r, 2, b, 36), ...[0, .25, .5, .75].map(q => [[r * Math.cos(q * TAU), r * Math.sin(q * TAU), a], [r * Math.cos(q * TAU), r * Math.sin(q * TAU), b]])];
    gun = [...can(.17, -4.95, -4.6), ...can(.3, -4.5, -4.1), ...can(.24, -3.95, -3.3)];
    const YP = [-2.95, -2.2], XP = [-1.75, -1], q = .3, wd = .26, plate = f => [f(-1, 0), f(1, 0), f(1, 1), f(-1, 1), f(-1, 0)];
    plates = [1, -1].flatMap(s => [plate((a, b) => [a * wd, s * (q + b * .08), YP[b]]), plate((a, b) => [s * (q + b * .08), a * wd, XP[b]])]);
    aim(.92, .24); SC = 1; ox = oy = 0; const pts = [...rings, edge, lip].flat().map(p => P(...p)), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...ys), d = Math.max(...ys);
    const s = Math.min(W * .98 / (b - a), H * .84 / (d - c)); fit = { s, x: W / 2 - s * (a + b) / 2, y: H / 2 - s * (c + d) / 2 };
  }
  function camera(t) {
    const e = ease(t), w = calm.matches ? 0 : e; aim(.92 * e + .04 * w * Math.sin(S.t * .21), .24 * e + .02 * w * Math.sin(S.t * .17));
    SC = mix(H / 2 / HALF * (15 - FACE - .95) / 15, fit.s, e); ox = mix(W / 2, fit.x, e); oy = mix(H / 2, fit.y, e);
  }
  const path = (pts, a, w = 1, c) => { g2.beginPath(); pts.forEach((p, i) => { const q = P(...p); i ? g2.lineTo(q[0], q[1]) : g2.moveTo(q[0], q[1]); }); g2.globalAlpha = a; g2.strokeStyle = c || '#ece7da'; g2.lineWidth = w; g2.stroke(); };
  const labs = $$('.lab');
  function wire() {
    g2.setTransform(D, 0, 0, D, 0, 0); g2.globalAlpha = 1; g2.clearRect(0, 0, W, H); g2.lineJoin = 'round';
    const t = ease(S.turn), a = HALF, f = (x, y) => [x * a, y * a, FACE], gr = { xy: 0, gonio: 0, sweep: 0, loud: 0, spec: 0 }; gr[was] += 1 - morph; gr[S.m] += morph;
    // graticule: ten by eight for the sweep and the loudness, a cross for the figures, a floor for the spectrum
    const box = gr.sweep + gr.loud, cross = gr.xy + gr.gonio, dim = S.strips ? .4 : 1;
    if (box > .01) { for (let i = -5; i <= 5; i++) path([f(i / 5 * A * .94, -.86), f(i / 5 * A * .94, .86)], (i ? .07 : .16) * box * dim); for (let i = -4; i <= 4; i++) path([f(-A * .94, i / 4 * .86), f(A * .94, i / 4 * .86)], (i ? .07 : .16) * box * dim); }
    if (cross > .01) {
      path([f(0, -.96), f(0, .96)], .14 * cross); path([f(-.96, 0), f(.96, 0)], .14 * cross); for (let i = -4; i <= 4; i++) if (i) { path([f(i * .24, -.018), f(i * .24, .018)], .4 * cross); path([f(-.018, i * .24), f(.018, i * .24)], .4 * cross); }
      if (gr.gonio > .01) for (const s of [1, -1]) path([f(-.68, -.68 * s), f(.68, .68 * s)], .09 * gr.gonio);
    }
    if (gr.spec > .01) path([f(-.93 * A, -.8), f(.59 * A, -.8), f((.59 + .33) * A, -.8 + 29 * .034)], .16 * gr.spec);
    labs.forEach(l => { l.style.opacity = clamp(t * 3 - 2); });
    if (t < .01) return;
    ribs.forEach(r => path(r, .1 * t)); rings.forEach(r => path(r, .17 * t)); gun.forEach(r => path(r, .6 * t)); plates.forEach(r => path(r, .85 * t, 1.1)); path(edge, .8 * t, 1.2); path(lip, .28 * t);
    const c = css(S.ph), ray = p => { const x = p[0] * HALF, y = p[1] * HALF; return [[0, 0, -4.6], [0, 0, -2.6], [0, y * 1.2 / 5.1, -1.4], [x, y, FACE]]; };
    g2.globalCompositeOperation = 'lighter'; for (let i = 44; i > 0; i--) path(ray(spot(slowT - i * .02)).slice(1), .07 * (1 - i / 45) * t, 1, c); path(ray(spot(slowT)), .9 * t, 1.2, c); g2.globalCompositeOperation = 'source-over';
    const at = { gun: [[0, -.3, -4.3], 0, .2], r: [[0, .34, -2.6], -.04, -.2], l: [[.3, -.1, -1.4], -.02, .27], ph: [[-HALF * A * .2, -HALF * .97, FACE], -.02, .07] };
    labs.forEach(l => {
      const [p, dx, dy] = at[l.dataset.at], q = P(...p), x = clamp(q[0] + dx * W, 0, W - l.offsetWidth), y = clamp(q[1] + dy * H, dy < 0 ? 22 : 0, H - 22), up = dy < 0;
      l.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)` + (up ? ' translateY(-100%)' : ''); g2.beginPath(); g2.moveTo(q[0], q[1]); g2.lineTo(clamp(q[0] + dx * W + 8, x + 4, x + l.offsetWidth - 4), y + (up ? 4 : -2)); g2.globalAlpha = .4 * clamp(t * 3 - 2); g2.strokeStyle = '#ece7da'; g2.lineWidth = 1; g2.stroke();
    });
  }

  /* ---------- one frame ---------- */
  function size() {
    W = face.clientWidth; H = face.clientHeight; if (!W || !H) return; D = Math.min(2, devicePixelRatio || 1); A = W / H;
    for (const c of [cv, ov]) { c.width = Math.round(W * D); c.height = Math.round(H * D); }
    tx.forEach(o => { gl.deleteTexture(o.t); gl.deleteFramebuffer(o.f); }); tx = [target(), target(), target()]; build(); wake();
  }
  function lineUp(dt, n) {
    GA.n = GB.n = 0;
    if (S.turn > .4) { slow(GB, dt); return GB; }
    geom[S.m](GB, n); if (morph >= 1) return GB;
    geom[was](GA, n); const k = Math.max(GA.n, GB.n), e = ease(morph), o = GB; if (GA.n < 2 || GB.n < 2) return GB;
    const x = new Float32Array(k), y = new Float32Array(k), w = new Float32Array(k);
    for (let i = 0; i < k; i++) { const a = i * (GA.n - 1) / (k - 1) | 0, b = i * (GB.n - 1) / (k - 1) | 0; x[i] = mix(GA.x[a], GB.x[b], e); y[i] = mix(GA.y[a], GB.y[b], e); w[i] = mix(GA.e[a] * GA.n / k, GB.e[b] * GB.n / k, e); }
    o.x.set(x); o.y.set(y); o.e.set(w); o.n = k; return o;
  }
  function render(dt, n) {
    const o = lineUp(dt, n), k = Math.max(0, o.n - 1); for (let i = 0; i < o.n; i++) { buf[3 * i] = o.x[i]; buf[3 * i + 1] = o.y[i]; buf[3 * i + 2] = o.e[i]; }
    const sg = Math.max(.95, H / 640 * 1.15) * D, eye = S.turn > .4 ? .9 : .03;
    gl.viewport(0, 0, cv.width, cv.height); gl.bindFramebuffer(gl.FRAMEBUFFER, tx[2].f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(beam.p); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf.subarray(0, 3 * o.n));
    gl.uniform2f(beam.u.R, cv.width, cv.height); gl.uniform1f(beam.u.A, A); gl.uniform1f(beam.u.s, sg); gl.uniform1f(beam.u.G, 30 * S.lum * cv.height / 2); if (k) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, k); gl.disable(gl.BLEND);
    gl.bindVertexArray(none); const p7 = q => { gl.uniform1f(q.u.strips, S.strips ? 1 : 0); gl.uniform1i(q.u.ph, S.ph); gl.uniform4fv(q.u.Z, FZ); };
    gl.bindFramebuffer(gl.FRAMEBUFFER, tx[1].f); gl.useProgram(fade.p); bind(0, tx[0].t); bind(1, tx[2].t); gl.uniform1i(fade.u.P, 0); gl.uniform1i(fade.u.Q, 1); p7(fade);
    gl.uniform4fv(fade.u.K, flat(p => p.tau.map((t, i) => S.strips && morph < 1 ? 0 : i ? Math.exp(-dt / (S.strips || S.turn > .4 ? t : Math.min(t, p.tau[3] > 5 ? 2.5 : .4))) : Math.exp(-dt / eye)))); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); tx = [tx[1], tx[0], tx[2]];
    camera(S.turn); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clearColor(11 / 255, 11 / 255, 10 / 255, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(show.p); bind(0, tx[0].t); gl.uniform1i(show.u.P, 0); p7(show); gl.uniform1i(show.u.pick, S.pick);
    gl.uniform3fv(show.u.C, FA); gl.uniform3fv(show.u.G, FB); gl.uniform4f(show.u.V, cy, sy, cp, sp); gl.uniform4f(show.u.T, ox, oy, SC, 0); gl.uniform2f(show.u.R, W, H); gl.uniform1f(show.u.A, A); gl.uniform1f(show.u.F, HALF); gl.uniform1f(show.u.B, FACE + .95); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    wire();
  }
  let big = 1, raf = 0, last = 0, seen = true, still = 0, frame = 0;
  function step(dt) {
    S.t += dt; frame++;
    if (S.auto && !calm.matches) { const [ax, ay, w] = S.auto; if (ax) S.tx = clamp(ax[0] + ax[1] * Math.sin((S.t - S.at) * w)); if (ay) S.ty = clamp(ay[0] + ay[1] * Math.sin((S.t - S.at) * w)); }
    const k = 1 - Math.exp(-dt / (S.drag ? .02 : .13)); S.x += (S.tx - S.x) * k; S.y += (S.ty - S.y) * k; S.turn += (S.tturn - S.turn) * (1 - Math.exp(-dt / .32)); if (Math.abs(S.tturn - S.turn) < .002) S.turn = S.tturn;
    if (calm.matches) { S.turn = S.tturn; morph = 1; } morph = Math.min(1, morph + dt / .6);
    if (own && own.a) { listen(Math.round(dt * SR)); r0 = r1; r1 = wi; }
    else if (on && ctx.state === 'running') { pump(); r0 = r1; r1 = Math.max(0, Math.floor(base + (ctx.currentTime - (ctx.outputLatency || 0) - t0) * SR)); r1 = Math.min(r1, wi); if (r1 < r0 || r1 - r0 > 4000) r0 = r1 - 800; } else { const n = Math.min(4000, Math.round(dt * SR)); produce(n); r1 = wi; r0 = r1 - n; }
    if (own) { let pk = .02; for (let i = 0; i < 2000; i += 2) { const j = (r1 - 1 - i) & M; pk = Math.max(pk, Math.abs(L[j]), Math.abs(R[j])); } const g = Math.min(20, .8 / pk); ag += (g - ag) * (g < ag ? .5 : .02); } else ag = 1;
    if (S.m === 'spec' || (was === 'spec' && morph < 1)) { hT += dt; if (hT > .075) { hT %= .075; hist.unshift(spectrum()); hist.length = Math.min(hist.length, ROW); } }
    render(dt, Math.max(400, r1 - r0)); if (!(frame & 3)) words();
  }
  function tick(t) {
    raf = 0; const dt = clamp((t - last) / 1000, .004, .05); last = t; step(dt);
    if (seen && !document.hidden && (!calm.matches || on || S.drag || (still += dt) < 1.2)) raf = requestAnimationFrame(tick);
  }
  const wake = () => { still = 0; if (!raf && tx.length) { last = performance.now(); raf = requestAnimationFrame(tick); } };

  /* ---------- hands ---------- */
  const hand = $('.hand'), sl = $$('input[type=range]'), out = $$('output'), names = $$('[data-name]'), tabs = $$('.modes [data-m]'), zh = () => document.documentElement.dataset.l === 'zh', word = (el, k) => el.dataset[k + (zh() ? 'Zh' : 'En')];
  const txt = (el, s) => { if (el.textContent !== s) el.textContent = s; }, NOTE = sl[0].closest('.vals').dataset;
  function words() {
    const m = S.m, k = Math.round(S.x * 5), pc = v => Math.round(v * 100) + ' %', w = zh() ? 'Zh' : 'En', list = NOTE[m + w].split('|');           // names of the two values
    names.forEach((n, i) => txt(n, m === 'xy' && !k && i ? list[2] : list[i]));
    const v = { xy: [k ? RATIO[k].join(':') : NOTE['seal' + w], Math.round((k ? S.y : S.y * 2 - 1) * 180) + '°'], gonio: [S.x < .03 ? 'L' : S.x > .97 ? 'R' : Math.abs(S.x - .5) < .02 ? 'L = R' : 'L ' + Math.round(100 - S.x * 100) + ' R ' + Math.round(S.x * 100), S.y < .5 ? NOTE['noise' + w] + ' ' + pc(1 - S.y * 2) : pc(S.y * 2 - 1)],
      sweep: [NOTE['shape' + w].split('|')[Math.round(S.x * 3)], Math.round(60 * 2 ** (S.y * 3)) + ' HZ'], loud: [(1 + S.x * 5).toFixed(1) + ' / S', 'M ' + (eN > 40 ? Math.max(-70, lufs(eN % 1500 + 1500, 40)).toFixed(1) : '--') + ' LUFS'], spec: [Math.round(55 * 2 ** (S.x * 4)) + ' HZ', Math.round(180 * 2 ** (S.y * 5.6) / 100) * 100 + ' HZ'] }[m];
    out.forEach((o, i) => txt(o, v[i])); sl.forEach((s, i) => { const q = Math.round((i ? S.y : S.x) * 1000); if (document.activeElement !== s || !S.drag) s.value = q; s.style.setProperty('--v', q / 10 + '%'); s.setAttribute('aria-valuetext', v[i]); s.setAttribute('aria-label', names[i].textContent); });
    hand.style.transform = `translate(${((.05 + .9 * S.x) * W).toFixed(1)}px,${((.95 - .9 * S.y) * H).toFixed(1)}px) scale(${(1 / big).toFixed(3)})`;
  }
  function mode(m) { if (m === S.m) return; was = S.m; S.m = m; morph = 0; if (m === 'spec') hist.length = 0; if (m === 'loud') past();  tabs.forEach(b => b.setAttribute('aria-pressed', b.dataset.m === m)); level(); }
  function set(o, mine) {                                                // a step of the text, a word in it, or the visitor
    const m0 = S.m; S.touched = !!mine; mode(o.m || S.m); const d = REST[S.m]; S.tx = o.x ?? d[0]; S.ty = o.y ?? d[1]; if (S.m !== m0) { S.x = syn.x = S.tx; S.y = syn.y = S.ty; } S.drum = o.drum || 0; S.lum = o.lum || 1; if (!mine) quit(); S.tturn = o.turn || 0; S.auto = mine ? null : o.auto || null; S.at = S.t;
    if (o.ph !== undefined) S.ph = o.ph; if (o.ph === 0 && !mine) S.pick = -1; S.strips = !!o.strips; root.dataset.on = own ? 'own' : o.turn ? 'turn' : o.seven ? 'seven' : ''; clearTimeout(S.later); if (o.then && !calm.matches) S.later = setTimeout(() => { if (!S.touched) set({ ...o.then }); }, o.wait || 3000);
    seven(); level(); wake();
  }
  const mine = () => { if (!S.touched) { S.touched = true; S.auto = null; clearTimeout(S.later); S.drum = 0; } S.lum = 1; root.classList.add('used'); wake(); };
  const move = e => { const b = face.getBoundingClientRect(); S.tx = clamp(((e.clientX - b.left) / b.width - .05) / .9); S.ty = clamp((.95 - (e.clientY - b.top) / b.height) / .9); if (S.m === 'xy') level(); };
  const free = () => S.tturn < .5 && !S.strips && !own;
  face.addEventListener('pointerdown', e => { if (!free() || e.button) return; S.pid = e.pointerId; if (e.pointerType !== 'touch') { face.setPointerCapture(e.pointerId); S.drag = true; root.classList.add('held'); mine(); move(e); } });
  face.addEventListener('pointermove', e => { if (S.pid !== e.pointerId) return; if (!S.drag) { S.drag = true; root.classList.add('held'); mine(); } move(e); });
  for (const n of ['pointerup', 'pointercancel']) face.addEventListener(n, e => { if (S.pid !== e.pointerId) return; if (n === 'pointerup' && !S.drag) { mine(); move(e); } S.pid = null; S.drag = false; root.classList.remove('held'); });
  sl.forEach((s, i) => s.addEventListener('input', () => { mine(); S[i ? 'ty' : 'tx'] = s.value / 1000; if (S.m === 'xy') level(); }));
  tabs.forEach(b => b.addEventListener('click', () => { set({ m: b.dataset.m, ph: S.ph }, true); }));
  const chips = $$('.seven button');
  const seven = () => chips.forEach((b, i) => b.setAttribute('aria-pressed', S.pick === i));
  chips.forEach((b, i) => b.addEventListener('click', () => { S.pick = S.pick === i ? -1 : i; S.ph = Math.max(0, S.pick); seven(); wake(); }));
  document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b) { set({ ph: S.ph, ...JSON.parse(b.dataset.do) }, true); } });

  /* ---------- the visitor's own sound: a microphone or a file, on the same screen; nothing leaves the browser ---------- */
  const box = document.querySelector('.own'), pick = box.querySelector('input'), say = k => box.querySelectorAll('[data-say]').forEach(e => { e.hidden = e.dataset.say !== k; });
  function quit() { if (!own) return; if (own.s) own.s.getTracks().forEach(t => t.stop()); own = null; ag = 1; say('safe'); box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', false)); level(); }
  function begin(o, k) { quit(); own = o; box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.own === k)); set({ m: S.m === 'xy' ? 'gonio' : S.m }, true); level(); }
  box.addEventListener('click', async e => {
    const b = e.target.closest('[data-own]'); if (!b) return; if (b.getAttribute('aria-pressed') === 'true') { quit(); set({ m: S.m }, true); return; }
    if (b.dataset.own === 'file') { pick.value = ''; pick.click(); return; }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: { ideal: 2 } } }); await sound(true);
      const n = ctx.createMediaStreamSource(s), q = ctx.createChannelSplitter(2), a = ctx.createAnalyser(), c = ctx.createAnalyser(), two = (s.getAudioTracks()[0].getSettings().channelCount || 1) > 1; a.fftSize = c.fftSize = 2048; n.connect(q); q.connect(a, 0); q.connect(c, two ? 1 : 0);
      begin({ s, a, b: c, x: new Float32Array(2048), y: new Float32Array(2048) }, 'mic'); say('mic');
    } catch (x) { say('nomic'); }
  });
  pick.addEventListener('change', async () => {
    const f = pick.files[0]; if (!f) return; say('wait');
    try { await sound(true); const d = await ctx.decodeAudioData(await f.arrayBuffer()); begin({ l: d.getChannelData(0), r: d.getChannelData(d.numberOfChannels > 1 ? 1 : 0), p: 0 }, 'file'); say('file'); } catch (x) { say('nofile'); }
  });

  /* ---------- the text works the screen ---------- */
  const steps = [...document.querySelectorAll('[data-set]')], small = () => innerWidth < 900; let at = -1, jump = 0;
  const guide = document.querySelector('.guide'), marks = [...guide.querySelectorAll('a')], here = guide.querySelector('.here'), run = document.querySelector('.run'), desk = $('.desk');
  function go(i) { at = i; steps.forEach((s, k) => s.classList.toggle('now', k === i)); root.classList.toggle('first', !i); set(JSON.parse(steps[i].dataset.set)); }
  function where() {
    const line = innerHeight * (small() ? .72 : .5), tops = steps.map(s => s.getBoundingClientRect()); let best = 0; tops.forEach((r, i) => { if (r.top < line) best = i; });
    if (best !== at && !jump) go(best);
    // the guide: what has been read is filled, the present one as far as it has come
    marks.forEach((a, i) => { const r = tops[i + 1]; a.style.setProperty('--f', clamp((line - r.top) / r.height).toFixed(3)); if (i + 1 === at) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current'); });
    here.firstChild.textContent = at ? String(at).padStart(2, '0') + ' / ' + marks.length : ''; if (here.dataset.at !== String(at)) { here.dataset.at = at; here.lastChild.innerHTML = at ? marks[at - 1].innerHTML : ''; }
    // under the title the screen is as large as the window leaves room for; it grows to its full size as it docks
    let k = 1; if (!small() && H) { const from = run.getBoundingClientRect().top + scrollY, to = parseFloat(getComputedStyle(root).top) || 0, k0 = clamp((innerHeight - from - 128) / H, .5, 1); k = mix(k0, 1, clamp(scrollY / Math.max(1, from - to))); }
    big = k; face.style.transform = k < 1 ? `scale(${k.toFixed(4)})` : ''; desk.style.transform = k < 1 ? `translateY(${(-(1 - k) * H).toFixed(1)}px)` : '';
  }
  function land(i, soft) {                                               // the guide goes straight there: the steps passed on the way do not play
    const s = steps[i], r = s.getBoundingClientRect(), y = scrollY + (small() ? r.top - root.getBoundingClientRect().height - guide.offsetHeight : r.top + r.height / 2 - innerHeight / 2);
    go(i); clearTimeout(jump); const rest = () => { clearTimeout(jump); jump = setTimeout(() => { jump = 0; where(); }, 160); }; jump = 1; rest(); addEventListener('scroll', function f() { if (jump) rest(); else removeEventListener('scroll', f); }, { passive: true });
    scrollTo({ top: y, behavior: soft && !calm.matches ? 'smooth' : 'auto' });
  }
  marks.forEach((a, i) => a.addEventListener('click', e => { e.preventDefault(); history.replaceState(null, '', a.hash); land(i + 1, true); }));
  addEventListener('scroll', where, { passive: true }); addEventListener('resize', where);
  new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; if (seen) wake(); else if (on) sound(false); }).observe(face);
  new ResizeObserver(size).observe(face); document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
  cv.addEventListener('webglcontextlost', () => document.documentElement.classList.remove('live'));
  document.documentElement.classList.add('live'); produce(SR / 2); r1 = wi; size(); where();
  const want = marks.findIndex(a => a.hash === location.hash); if (want >= 0) requestAnimationFrame(() => land(want + 1));
  window.__scope = { S, set, step, L, R, produce, get wi() { return wi; }, get at() { return at; }, get mode() { return S.m; } };
})();
