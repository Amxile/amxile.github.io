"""Build the site's three web fonts.

S-1 (the bureau's house lettering, V1: 5 x 7 grid, pen 0.80) is drawn from tools/s1_master_5x7.txt with the
construction rules of the identity generator (Amxile/bureau-of-observation, generators/marks/id1.py):
R7 orthogonal neighbours first, a diagonal only when both shared orthogonal cells are empty; joins mitred
(limit 3); free ends extended half a pen (R9); proportional advance = ink width + 1 cell, space 3 cells (R10).
The middle dot and the macron vowels follow ID-1. Additions for the website are marked WEB below.

Cubic 11 (SIL OFL 1.1, ACh-K/Cubic-11) is subset to the CJK characters the pages use. It is a bitmap face on an 11-dot
grid: crisp only at multiples of 11 px, so it is kept for the names of the instruments, as their own screens show them.

Chinese text is IBM Plex Sans TC Regular (SIL OFL 1.1, @ibm/plex-sans-tc 1.1.1), subset to the characters the pages use plus
ASCII. "Plex" is a reserved font name, so the subset is named BORA TEXT TC.

usage: python3 tools/build_fonts.py            (run from the repository root)
"""
import io, pathlib, re
import pathops
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from fontTools import subset

ROOT = pathlib.Path(__file__).resolve().parent.parent
U = 100            # font units per grid cell
PEN = 0.80         # S-1 V1
BASE = 0.4         # row 6 dot centre sits PEN/2 above the baseline

S1 = {}
for line in open(ROOT / 'tools/s1_master_5x7.txt', encoding='utf-8'):
    p = line.split()
    if len(p) == 8: S1[p[0]] = p[1:]
S1['·'] = ['00000', '00000', '00000', '00100', '00000', '00000', '00000']   # ID-1
MACRON = {'Ā': 'A', 'Ē': 'E', 'Ī': 'I', 'Ō': 'O', 'Ū': 'U'}                    # ID-1
for k, b in MACRON.items(): S1[k] = S1[b]
# WEB additions (2026-12-09), drawn on the same grid: apostrophe / prime, double prime, semicolon.
S1["'"] = ['00100', '00100', '00000', '00000', '00000', '00000', '00000']
S1['"'] = ['01010', '01010', '00000', '00000', '00000', '00000', '00000']
S1[';'] = ['00000', '00100', '00100', '00000', '00000', '00100', '01000']


def on(rows, x, y): return 0 <= y < 7 and 0 <= x < 5 and rows[y][x] == '1'


def glyph_paths(ch):
    rows = S1[ch]; edges = set()
    for y in range(7):
        for x in range(5):
            if not on(rows, x, y): continue
            for dx, dy in ((1, 0), (0, 1)):
                if on(rows, x + dx, y + dy): edges.add(((x, y), (x + dx, y + dy)))
            for dx, dy in ((1, 1), (-1, 1)):
                if on(rows, x + dx, y + dy) and not on(rows, x + dx, y) and not on(rows, x, y + dy):
                    edges.add(((x, y), (x + dx, y + dy)))
    pts = {(x, y) for y in range(7) for x in range(5) if on(rows, x, y)}
    adj = {p: [] for p in pts}
    for a, b in edges: adj[a].append(b); adj[b].append(a)
    used = set(); paths = []
    key = lambda a, b: (a, b) if a < b else (b, a)

    def walk(start, nxt):
        path = [start, nxt]; used.add(key(start, nxt)); cur = nxt
        while True:
            free = [q for q in adj[cur] if key(cur, q) not in used]
            if not free: break
            if len(adj[cur]) == 2: q = free[0]
            else:
                d = (cur[0] - path[-2][0], cur[1] - path[-2][1])
                st = [q for q in free if (q[0] - cur[0], q[1] - cur[1]) == d]
                if not st: break
                q = st[0]
            used.add(key(cur, q)); path.append(q); cur = q
        return path

    for p in sorted(pts, key=lambda q: (len(adj[q]) != 1, q[1], q[0])):
        if len(adj[p]) != 2:
            for q in adj[p]:
                if key(p, q) not in used: paths.append((walk(p, q), False))
    for a, b in sorted(edges):
        if key(a, b) not in used:
            path = walk(a, b); paths.append((path, path[0] == path[-1]))
    dots = [p for p in pts if not adj[p]]
    deg = {p: len(adj[p]) for p in pts}
    out = []
    for path, closed in paths:
        s = [path[0]]
        for i in range(1, len(path) - 1):
            a, b, c = s[-1], path[i], path[i + 1]
            if (b[0] - a[0]) * (c[1] - b[1]) != (b[1] - a[1]) * (c[0] - b[0]): s.append(b)
        s.append(path[-1])
        if not closed:
            h = PEN / 2
            for i0, i1 in ((0, 1), (-1, -2)):
                a0, b0 = s[i0], s[i1]
                ortho = a0[0] == b0[0] or a0[1] == b0[1]
                if deg[path[i0]] == 1 or ortho:
                    L = ((a0[0] - b0[0]) ** 2 + (a0[1] - b0[1]) ** 2) ** 0.5
                    e = h if deg[path[i0]] == 1 else h * 0.95
                    s[i0] = (a0[0] + (a0[0] - b0[0]) / L * e, a0[1] + (a0[1] - b0[1]) / L * e)
        out.append((s, closed))
    return out, dots


def ink_cols(ch):
    cols = [x for x in range(5) if any(r[x] == '1' for r in S1[ch])]
    return min(cols), max(cols)


def outline(ch):
    """Union of the stroked skeleton, in font units, y up. Returns (contours, advance)."""
    paths, dots = glyph_paths(ch)
    c0, c1 = ink_cols(ch)
    if ch in MACRON:
        mid = (c0 + c1) / 2
        paths.append(([(mid - 1 - PEN / 2, -2), (mid + 1 + PEN / 2, -2)], False))
    X = lambda x: (x - c0 + PEN / 2 + 0.1) * U          # 0.1 cell side bearing
    Y = lambda y: (6 - y + BASE) * U
    acc = pathops.Path()
    for pl, closed in paths:
        p = pathops.Path()
        p.moveTo(X(pl[0][0]), Y(pl[0][1]))
        for x, y in pl[1:]: p.lineTo(X(x), Y(y))
        if closed: p.close()
        p.stroke(PEN * U, pathops.LineCap.BUTT_CAP, pathops.LineJoin.MITER_JOIN, 3)
        acc = pathops.op(acc, p, pathops.PathOp.UNION)
    for x, y in dots:
        p = pathops.Path(); h = PEN / 2
        p.moveTo(X(x - h), Y(y - h)); p.lineTo(X(x + h), Y(y - h)); p.lineTo(X(x + h), Y(y + h)); p.lineTo(X(x - h), Y(y + h)); p.close()
        acc = pathops.op(acc, p, pathops.PathOp.UNION)
    acc.simplify()
    contours = []
    for contour in acc.contours:
        pts = []
        for verb, seg in contour.segments:
            if verb in ('moveTo', 'lineTo'): pts.append(seg[0])
        if pts: contours.append([(round(x), round(y)) for x, y in pts])
    adv = round((c1 - c0 + 2) * U)
    return contours, adv


def build_s1(dst):
    chars = sorted(S1)
    names = ['.notdef', 'space'] + ['uni%04X' % ord(c) for c in chars]
    fb = FontBuilder(1000, isTTF=True)
    fb.setupGlyphOrder(names)
    fb.setupCharacterMap({32: 'space', **{ord(c): 'uni%04X' % ord(c) for c in chars}})
    glyphs, metrics = {}, {}
    empty = TTGlyphPen(None).glyph()
    glyphs['.notdef'] = empty; metrics['.notdef'] = (300, 0)
    glyphs['space'] = empty; metrics['space'] = (3 * U, 0)
    for c in chars:
        contours, adv = outline(c)
        pen = TTGlyphPen(None)
        for ct in contours:
            pen.moveTo(ct[0])
            for pt in ct[1:]: pen.lineTo(pt)
            pen.closePath()
        g = pen.glyph(); n = 'uni%04X' % ord(c)
        glyphs[n] = g; metrics[n] = (adv, 0)
    fb.setupGlyf(glyphs)
    for n, g in glyphs.items():
        g.recalcBounds(fb.font['glyf'])
        metrics[n] = (metrics[n][0], getattr(g, 'xMin', 0))
    fb.setupHorizontalMetrics(metrics)
    fb.setupHorizontalHeader(ascent=900, descent=-200)
    fb.setupNameTable({'familyName': 'S-1', 'styleName': 'V1',
                       'copyright': 'S-1 house lettering of the Bureau of Observation. (C) 2026 Jeffrey Lee.'})
    fb.setupOS2(sTypoAscender=900, sTypoDescender=-200, usWinAscent=900, usWinDescent=200, sCapHeight=720, sxHeight=720)
    fb.setupPost()
    fb.font.flavor = 'woff2'
    fb.save(dst)
    return len(chars)


def build_cubic(dst, text):
    f = TTFont(ROOT / 'tools/Cubic_11.ttf')
    opts = subset.Options(); opts.flavor = 'woff2'
    sub = subset.Subsetter(opts); sub.populate(text=text); sub.subset(f)
    f.flavor = 'woff2'; f.save(dst)


def build_text(dst, text):
    f = TTFont(ROOT / 'tools/IBMPlexSansTC-Regular.woff2')
    opts = subset.Options(); opts.flavor = 'woff2'; opts.layout_features = ['kern', 'palt', 'locl', 'ccmp']; opts.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    opts.drop_tables += ['meta']
    sub = subset.Subsetter(opts); sub.populate(text=text); sub.subset(f)
    for r in f['name'].names:
        new = {1: 'BORA TEXT TC', 3: 'BORA TEXT TC subset', 4: 'BORA TEXT TC', 6: 'BORATextTC'}.get(r.nameID)
        if new: r.string = new
    f.flavor = 'woff2'; f.save(dst)


if __name__ == '__main__':
    # rinko/scope (the instrument) and rinko/report carry their own fonts; they are not part of the site font.
    OWN_FONTS = {ROOT / 'rinko/scope', ROOT / 'rinko/report'}
    pages = [p for p in ROOT.rglob('*.html') if '.git' not in p.parts and p.parent not in OWN_FONTS]
    pages.append(ROOT / 'tools/katachi-text.txt')     # the page about KATACHI is served from its own repository but uses these fonts
    text = ''.join(p.read_text(encoding='utf-8') for p in pages)
    cjk = ''.join(sorted(set(c for c in text if ord(c) >= 0x2E80 or c in '，。、：；「」（）·')))
    n = build_s1(ROOT / 'fonts/s1-v1.woff2')
    build_cubic(ROOT / 'fonts/cubic11-site.woff2', cjk + '0123456789')
    build_text(ROOT / 'fonts/text-tc.woff2', cjk + ''.join(map(chr, range(32, 127))) + 'ŌĀĒ·–—‘’“”→←↑↓')
    missing = sorted(set(c for c in re.sub(r'<[^>]*>', '', text) if c.isupper() and c.isascii()) - set(S1))
    print(f'S-1: {n} glyphs; Cubic 11 subset: {len(cjk)} CJK characters; ASCII capitals not in S-1: {missing}')
    for f in ('s1-v1.woff2', 'cubic11-site.woff2', 'text-tc.woff2'): print(f, (ROOT / 'fonts' / f).stat().st_size, 'bytes')
