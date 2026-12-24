/* The tube, drawn: how two sounds move one spot. Left channel on the side plates (X), right channel on the upper and
   lower plates (Y), as in the XY mode of RINKŌ SCOPE. A schematic of an electrostatic cathode-ray tube, not to scale.
   Canvas 2D, no dependencies; stands still for visitors who ask for less motion, and while it is off the screen. */
(() => {
  const fig = document.getElementById('tube'); if (!fig) return;
  const cv = fig.querySelector('canvas'), g = cv.getContext('2d'), labs = [...fig.querySelectorAll('[data-at]')];
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const PAPER = '236,231,218', GLOW = '22,225,104', TAU = Math.PI * 2;
  let W = 0, H = 0, D = 1, S = 1, ox = 0, oy = 0, cy = 1, sy = 0, cp = 1, sp = 0;

  function size() {
    W = cv.clientWidth; H = cv.clientHeight; D = Math.min(2, devicePixelRatio || 1);
    cv.width = W * D; cv.height = H * D;
    // fit the tube: leave room above and below for the labels
    const top = W < 560 ? 40 : 76, bot = 46; aim(.86, .27); S = 1; ox = oy = 0;
    const q = [...rings, face, lip].flat().map(p => P(...p)), xs = q.map(p => p[0]), ys = q.map(p => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    S = Math.min(W * .93 / (x1 - x0), (H - top - bot) / (y1 - y0)); ox = W / 2 - S * (x0 + x1) / 2; oy = top + (H - top - bot) / 2 - S * (y0 + y1) / 2;
  }
  function aim(yaw, pit) { cy = Math.cos(yaw); sy = Math.sin(yaw); cp = Math.cos(pit); sp = Math.sin(pit); }
  // x right, y up, z along the axis towards the face
  function P(x, y, z) {
    z += .95;
    const u = x * cy + z * sy, w = -x * sy + z * cy, v = y * cp - w * sp, d = y * sp + w * cp, k = S * 15 / (15 - d);
    return [ox + u * k, oy - v * k];
  }
  function line(pts, rgb, a, w) {
    g.beginPath(); pts.forEach((p, i) => { const q = P(...p); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); });
    g.strokeStyle = `rgba(${rgb},${a})`; g.lineWidth = w; g.stroke();
  }
  // cross-section: a circle in the neck, a rounded square at the face
  const sect = (r, n, z, N = 72) => Array.from({ length: N + 1 }, (_, i) => {
    const c = Math.cos(i / N * TAU), s = Math.sin(i / N * TAU), e = 2 / n;
    return [Math.sign(c) * Math.abs(c) ** e * r, Math.sign(s) * Math.abs(s) ** e * r, z];
  });
  const FACE = 2.5, R = 1.95;
  const wall = z => { if (z <= -.7) return [.58, 2]; const t = Math.min(1, (z + .7) / 2.7), e = t * t * (3 - 2 * t); return [.58 + (R - .58) * e, 2 + 6 * e]; };
  const rings = [-5.3, -4.2, -3.1, -2, -.7, 0, .6, 1.2, 1.8].map(z => sect(...wall(z), z));
  const ribs = Array.from({ length: 16 }, (_, i) => Array.from({ length: 34 }, (_, j) => {
    const z = -5.3 + j / 33 * (FACE + 5.3), [r, n] = wall(z), a = (i + .5) / 16 * TAU, c = Math.cos(a), s = Math.sin(a), e = 2 / n;
    return [Math.sign(c) * Math.abs(c) ** e * r, Math.sign(s) * Math.abs(s) ** e * r, z];
  }));
  const face = sect(R, 8, FACE, 120), lip = sect(R * .93, 8, FACE + .12, 120);
  const can = (r, a, b) => [sect(r, 2, a, 36), sect(r, 2, b, 36), ...[0, .25, .5, .75].map(q => [[r * Math.cos(q * TAU), r * Math.sin(q * TAU), a], [r * Math.cos(q * TAU), r * Math.sin(q * TAU), b]])];
  const gun = [...can(.17, -4.95, -4.6), ...can(.3, -4.5, -4.1), ...can(.24, -3.95, -3.3)];
  const YP = [-2.95, -2.2], XP = [-1.75, -1.0], q = .3, wd = .26;
  const plate = (f) => [f(-1, 0), f(1, 0), f(1, 1), f(-1, 1), f(-1, 0)];
  const plates = [1, -1].flatMap(s => [
    plate((a, b) => [a * wd, s * (q + b * .08), YP[b]]), plate((a, b) => [s * (q + b * .08), a * wd, XP[b]])]);

  const A = 1.35, L = p => Math.sin(2 * p), Rr = (p, k) => Math.sin(3 * p + k);
  // bent up or down between the first pair of plates, sideways between the second, straight after that
  const beam = (x, y) => [[0, 0, -4.6], [0, 0, -2.6], [0, y * A * 1.2 / 5.1, -1.4], [x * A, y * A, FACE]];

  function wave(at, f, col) {                       // a short run of the sound beside its plates
    const el = labs.find(l => l.dataset.at === at); if (!el || W < 560) return;
    const x0 = el._x, y0 = el._y + (at === 'r' ? -46 : 42), w = 118;
    g.beginPath(); for (let i = 0; i <= w; i += 2) { const y = y0 - 11 * f(i / w * 2.6); i ? g.lineTo(x0 + i, y) : g.moveTo(x0, y); }
    g.strokeStyle = `rgba(${col},.75)`; g.lineWidth = 1.2; g.stroke();
  }

  function draw(T) {
    aim(.86 + .05 * Math.sin(T * .21), .27 + .02 * Math.sin(T * .17));
    g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, H); g.lineJoin = g.lineCap = 'round';
    ribs.forEach(r => line(r, PAPER, .10, 1)); rings.forEach(r => line(r, PAPER, .17, 1));
    gun.forEach(r => line(r, PAPER, .55, 1)); plates.forEach(r => line(r, PAPER, .8, 1.1));
    line(face, PAPER, .8, 1.2); line(lip, PAPER, .28, 1);
    for (let i = -3; i <= 3; i++) { const v = i / 4 * R; line([[v, -R * .96, FACE], [v, R * .96, FACE]], PAPER, .07, 1); line([[-R * .96, v, FACE], [R * .96, v, FACE]], PAPER, .07, 1); }

    const k = .6 * Math.sin(T * .3), ph = T * 1.15;               // slowed down so that the eye can follow the spot
    g.globalCompositeOperation = 'lighter';
    for (let i = 70; i > 0; i--) { const p = ph - i * .022; line(beam(L(p), Rr(p, k)).slice(1), GLOW, .045 * (1 - i / 71), 1); }
    const N = 260; let last = null; g.lineCap = 'butt';
    for (let i = N; i >= 0; i--) {                  // the figure: one turn of the pattern, the newest part brightest
      const p = ph - i / N * TAU, z = [L(p) * A, Rr(p, k) * A, FACE];
      if (last) { const a = 1 - i / N; line([last, z], GLOW, .05 + .12 * a, 7); line([last, z], GLOW, .3 + .7 * a * a, 1.8); }
      last = z;
    }
    line(beam(L(ph), Rr(ph, k)), GLOW, .9, 1.2);
    const s = P(...last), hl = g.createRadialGradient(s[0], s[1], 0, s[0], s[1], 16);
    hl.addColorStop(0, `rgba(210,255,230,1)`); hl.addColorStop(.18, `rgba(${GLOW},.7)`); hl.addColorStop(1, `rgba(${GLOW},0)`);
    g.fillStyle = hl; g.fillRect(s[0] - 16, s[1] - 16, 32, 32);
    g.globalCompositeOperation = 'source-over';

    const small = W < 560, at = { gun: [[0, -.3, -4.3], [-.02, .24]], r: [[0, q + .04, -2.6], [small ? -.1 : -.06, -.2]], l: [[q, -.1, -1.4], [-.06, small ? .24 : .28]], ph: [[-R * .3, -R * .96, FACE], [small ? -.3 : -.12, .07]] };
    labs.forEach(el => {
      const [p, o] = at[el.dataset.at], a = P(...p), x = Math.max(small ? 22 : 0, Math.min(W - el.offsetWidth - (small ? 22 : 0), a[0] + o[0] * W)), y = Math.min(H - 24, a[1] + o[1] * H), up = o[1] < 0;
      el._x = x; el._y = y; el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)` + (up ? ' translateY(-100%)' : '');
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(Math.min(x + 6 + (small && el.dataset.at === 'ph' ? el.offsetWidth * .5 : 0), W), y + (up ? 4 : -2)); g.strokeStyle = `rgba(${PAPER},.35)`; g.lineWidth = 1; g.stroke();
    });
    wave('r', u => Rr(ph - 2.6 + u, k), GLOW); wave('l', u => L(ph - 2.6 + u), GLOW);
  }
  let seen = false, raf = 0, t0 = performance.now();
  const T0 = 4.2, tick = t => { raf = 0; draw(T0 + (t - t0) / 1000); if (seen && !still.matches) raf = requestAnimationFrame(tick); };
  const wake = () => { if (!raf) raf = requestAnimationFrame(still.matches ? () => { raf = 0; draw(T0); } : tick); };
  new ResizeObserver(() => { size(); wake(); }).observe(cv);
  new IntersectionObserver(e => { seen = e[0].isIntersecting; if (seen) wake(); }).observe(cv);
  document.fonts && document.fonts.ready.then(wake);
})();
