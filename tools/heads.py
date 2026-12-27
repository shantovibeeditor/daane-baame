# Makes the five heads from the five pictures in pictures/characters (these stay on this computer).
# Out: public/c/1..5.webp (skin of each head, wrapped all the way round), public/c/b1..b5.webp (clothes of the body, the same way), public/c/f1..f5.webp (portraits for the buttons), src/heads.json (the shapes).
# Head space: nose height = 0, x = to the viewer's right, z = to the front, about 0.6 tall. Usage: python3 tools/heads.py [preview.png]
import json, sys
import numpy as np
from PIL import Image
from pathlib import Path
R = Path(__file__).resolve().parent.parent; TW, TH, PAD = 1024, 512, 160
# where each head sits in its picture: centre of the face at nose height, roll and yaw in degrees, head units per pixel
CAL = {1: dict(C=(822, 256), roll=4.2, yaw=-4, s=.00176), 2: dict(C=(793, 247), roll=8.2, yaw=-10.5, s=.0018), 3: dict(C=(781, 250), roll=7.1, yaw=-6, s=.0018), 4: dict(C=(565, 284), roll=9.1, yaw=-7.4, s=.00159), 5: dict(C=(580, 213), roll=2.6, yaw=0, s=.0021)}
# half width of the head by height, ears left out
W = {1: [(.425, 0), (.40, .10), (.36, .165), (.32, .205), (.28, .23), (.24, .25), (.2, .26), (.12, .26), (.04, .25), (0, .242), (-.04, .23), (-.08, .21), (-.12, .17), (-.15, .12), (-.178, 0)],
     2: [(.42, 0), (.40, .125), (.36, .185), (.32, .225), (.28, .25), (.24, .262), (.2, .27), (.12, .268), (.04, .258), (0, .252), (-.04, .238), (-.08, .212), (-.12, .178), (-.16, .12), (-.185, 0)],
     3: [(.44, 0), (.40, .14), (.36, .195), (.32, .245), (.28, .265), (.24, .275), (.2, .28), (.12, .265), (.04, .252), (0, .245), (-.04, .232), (-.08, .212), (-.12, .185), (-.16, .125), (-.19, 0)],
     4: [(.42, 0), (.40, .125), (.36, .185), (.32, .22), (.28, .24), (.24, .255), (.2, .262), (.12, .262), (.04, .25), (-.04, .25), (-.12, .265), (-.18, .268), (-.24, .25), (-.28, .235), (-.32, .205), (-.36, .16), (-.40, .08), (-.42, 0)],
     5: [(.43, 0), (.40, .12), (.36, .175), (.32, .21), (.28, .23), (.2, .24), (.12, .23), (.04, .205), (0, .197), (-.04, .186), (-.08, .17), (-.12, .147), (-.16, .11), (-.19, .06), (-.205, 0)]}
NOSE = {1: (.012, .026, .034, .03), 2: (.0, .026, .034, .028), 3: (.0, .026, .034, .028), 4: (.0, .028, .036, .03), 5: (-.015, .034, .026, .04)}  # height, how far, half width, half height
# hair on the parts the picture does not show: above this height (by angle from the front)
LINE = {1: [(40, .1), (70, -.02), (180, -.1)], 2: [(55, .17), (68, .09), (84, .07), (96, 0), (115, -.1), (180, -.13)], 3: [(55, .17), (68, .09), (84, .07), (96, 0), (115, -.1), (180, -.13)], 4: [(40, .12), (60, -.6), (108, -.6), (118, -.06), (180, -.1)], 5: [(55, .12), (66, .03), (84, .05), (96, 0), (115, -.09), (180, -.12)]}
MOUTH = {1: (0, -.055, .095, .052), 2: (.004, -.057, .088, .047), 3: (0, -.058, .088, .047), 4: (.008, -.06, .094, .047), 5: None}
EYES = {1: None, 2: [(-.086, .078, .046, .056), (.104, .078, .048, .056)], 3: [(-.09, .076, .053, .058), (.117, .078, .055, .058)], 4: [(-.086, .072, .052, .054), (.119, .072, .054, .054)], 5: [(-.097, .1, .056, .03), (.097, .1, .056, .03)]}

ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def rows(i, n=44):
    p = W[i][::-1]; y0, y1 = p[0][0], p[-1][0]; t = np.linspace(0, 1, 801); tt = [np.arccos(1 - 2 * (y - y0) / (y1 - y0)) / np.pi for y, _ in p]
    w = np.interp(t, tt, [q for _, q in p]); k = np.exp(-np.linspace(-2.5, 2.5, 61) ** 2 / 2); k /= k.sum(); ext = np.concatenate([-w[60:0:-1], w, -w[-2:-62:-1]]); w = np.convolve(ext, k, 'same')[60:-60]; w[0] = w[-1] = 0; w = np.maximum(w, 0)
    y = y0 + (y1 - y0) * (1 - np.cos(np.pi * t)) / 2
    f = w * (.93 if i != 5 else .98); b = w * (1.02 if i != 5 else 1.1); low = ss(.02, -.12, y); b = b * (1 - low * (.45 if i != 4 else .62))
    if i == 4: f = f + .02 * ss(-.05, -.15, y) * ss(-.42, -.3, y)
    q = np.linspace(0, 1, n); return np.stack([np.interp(q, t, a) for a in (y, w, f, b)], 1)
def point(i, Rw, th, y):
    w, f, b = (np.interp(y, Rw[:, 0], Rw[:, k]) for k in (1, 2, 3)); c = np.cos(th); x = w * np.sin(th); z = np.where(c > 0, f, b) * c; ny, a, sx, sy = NOSE[i]
    return x, z + np.where(c > 0, a * np.exp(-(x / sx) ** 2 - ((y - ny) / sy) ** 2), 0)
def sample(a, X, Y):
    h, w = a.shape[:2]; X = np.clip(X, 0, w - 1.001); Y = np.clip(Y, 0, h - 1.001); x0 = X.astype(int); y0 = Y.astype(int); fx = (X - x0)[..., None]; fy = (Y - y0)[..., None]
    return a[y0, x0] * (1 - fx) * (1 - fy) + a[y0, x0 + 1] * fx * (1 - fy) + a[y0 + 1, x0] * (1 - fx) * fy + a[y0 + 1, x0 + 1] * fx * fy
def proj(c, x, y, z):
    r = np.radians(c['roll']); b = np.radians(c['yaw']); u = (x * np.cos(b) + z * np.sin(b)) / c['s']; v = y / c['s']; return c['C'][0] + u * np.cos(r) - v * np.sin(r), c['C'][1] - u * np.sin(r) - v * np.cos(r)
def blur(a, sx, sy):
    for ax, s in ((1, sx), (0, sy)):
        if s <= 0: continue
        n = int(3 * s) + 1; k = np.exp(-np.arange(-n, n + 1) ** 2 / (2 * s * s)); k /= k.sum(); a = np.apply_along_axis(lambda v: np.convolve(np.pad(v, n, mode='wrap' if ax == 1 else 'edge'), k, 'valid'), ax, a)
    return a
def heal(im, m, n=700):
    """Fills the marked part smoothly from its edge."""
    ys, xs = np.where(m > .02); y0, y1, x0, x1 = ys.min() - 3, ys.max() + 4, xs.min() - 3, xs.max() + 4; a = im[y0:y1, x0:x1].copy(); k = m[y0:y1, x0:x1] > .5; ring = ~k; a[k] = a[ring].mean(0) if False else np.median(a[(blur(k.astype(float), 3, 3) > .05) & ring], 0)
    for _ in range(n): b = (np.roll(a, 1, 0) + np.roll(a, -1, 0) + np.roll(a, 1, 1) + np.roll(a, -1, 1)) / 4; a[k] = b[k]
    o = im.copy(); f = m[y0:y1, x0:x1, None]; o[y0:y1, x0:x1] = a * f + im[y0:y1, x0:x1] * (1 - f); return o

def bake(i):
    Rw = rows(i); src = np.array(Image.open(R / f'pictures/characters/{i}.png').convert('RGBA')).astype(np.float32); c = CAL[i]; y0, y1 = Rw[0, 0], Rw[-1, 0]
    th = (np.arange(TW) + .5) / TW * 2 * np.pi - np.pi; y = y1 - (np.arange(TH) + .5) / TH * (y1 - y0); T, Y = np.meshgrid(th, y); X, Z = point(i, Rw, T, Y)
    P = np.stack([X, Y, Z], -1); du = np.roll(P, -1, 1) - np.roll(P, 1, 1); dv = np.gradient(P, axis=0); N = np.cross(dv, du); N /= np.linalg.norm(N, axis=-1, keepdims=True) + 1e-9; N *= np.sign((N * np.stack([X, 0 * X, Z], -1)).sum(-1, keepdims=True) + 1e-9)
    b = np.radians(c['yaw']); face = N[..., 0] * -np.sin(b) + N[..., 2] * np.cos(b); px, py = proj(c, X, Y, Z); im = sample(src, px, py); A = im[..., 3] / 255; rgb = im[..., :3]
    A = np.minimum.reduce([sample(src[..., 3:], px + dx, py + dy)[..., 0] / 255 for dx, dy in ((0, 0), (5, 0), (-5, 0), (0, 5), (0, -5))])
    deg = np.abs(np.degrees(T)); edge = {1: 58, 2: 60, 3: 60, 4: 60, 5: 62}[i]; wp = ss(edge + 9, edge - 5, deg) * (A > .97)
    wp = np.maximum(wp, 0); top = Y > y1 - .035; wp = np.where(top, wp * ss(.03, .3, np.cos(T)), wp)
    if i != 4: wp = wp * ss(y0 + .006, y0 + .035, Y)  # under the chin the picture shows the collar
    if i == 5:  # the picture has a yellow lamp on one cheek: use the other cheek there
        k = (ss(-26, -44, np.degrees(T)) * ss(.24, .17, Y))[..., None]; rgb = rgb * (1 - k) + rgb[:, ::-1] * k; wp = np.where(np.degrees(T) < 0, wp * (1 - k[..., 0]) + wp[:, ::-1] * k[..., 0], wp)
    # skin at the sides: the cheek colour of the same height carried round
    def at(d): j = int((d + 180) / 360 * TW); return blur(rgb[:, j - 6:j + 7].mean(1, keepdims=True).repeat(3, 1), 0, 5)[:, :1]
    skinrow = rgb[(np.abs(Y) < .05) & (deg > 38) & (deg < 52)]; skin = np.median(skinrow, 0); side = np.broadcast_to(skin, rgb.shape).copy() * (1 - .1 * ss(50, 110, deg))[..., None]
    # hair: colours of the picture's own hair, drawn as strands that fall down the back
    zone = {1: (np.abs(X) < .12) & (Y > .355) & (Y < .4) & (Z > 0), 2: (np.abs(X) < .15) & (Y > .34) & (Z > 0), 3: (np.abs(X) < .15) & (Y > .34) & (Z > 0), 4: (np.abs(X) < .15) & (Y < -.2) & (Z > 0), 5: (np.abs(X) < .12) & (Y > .33) & (Z > 0)}[i] & (A > .97); hp = rgb[zone]; lum = hp.mean(1); lo, mid, hi = (hp[(lum >= np.percentile(lum, a)) & (lum <= np.percentile(lum, a + 12))].mean(0) for a in (12, 45, 80))
    g = np.random.default_rng(i); st = blur(g.standard_normal((TH, TW)), 1.3, 26) ; st /= st.std(); cl = blur(g.standard_normal((TH, TW)), 9, 60); cl /= cl.std(); s = np.clip(.5 + st * .2 + cl * .16, 0, 1)[..., None]; hair = np.where(s < .5, lo + (mid - lo) * s * 2, mid + (hi - mid) * (s - .5) * 2)
    hair = hair * (.86 if i in (2, 3, 5) else 1)
    if i in (2, 3): hair = hair + 26 * ss(.16, -.06, Y)[..., None]  # greyer at the neck
    line = np.interp(deg, *zip(*LINE[i])) + (st * .006); hm = ss(-.008, .012, Y - line)[..., None]; fill = side * (1 - hm) + hair * hm
    if i == 4:  # the knitted cap
        cap = rgb[(Y > .34) & (np.abs(X) < .15) & (Z > 0) & (A > .97)]; cc = np.median(cap, 0); u = T * 26 / np.pi * 1.0; v = Y * 62; o = (np.floor(v) % 2) * .5; dot = np.exp(-(((u * 2 + o) % 1 - .5) ** 2 + ((v % 1) - .5) ** 2) / .035); knit = cc * (1 - .16 * dot[..., None] * ss(.23, .26, Y)[..., None] * ss(.415, .38, Y)[..., None]); cm = ss(-.004, .004, Y - np.interp(deg, [0, 60, 100, 180], [.3, .205, .185, .17]))[..., None]; band = np.exp(-((Y - np.interp(deg, [0, 60, 100, 180], [.3, .205, .185, .17])) / .006) ** 2)[..., None]; fill = fill * (1 - cm) + knit * cm; fill = fill * (1 - .22 * band)
    out = fill * (1 - wp[..., None]) + rgb * wp[..., None]
    # two small extra pieces: closed eyes and a sad mouth, laid over the face when needed
    pos = lambda q: (int((np.arctan2(q[0] / .25, 1) if False else np.interp(q[0], X[int((y1 - q[1]) / (y1 - y0) * TH), TW // 4:3 * TW // 4], np.arange(TW // 4, 3 * TW // 4)))), int((y1 - q[1]) / (y1 - y0) * TH)); at_ = lambda q: ((X - q[0]) / q[2]) ** 2 + ((Y - q[1]) / q[3]) ** 2
    atlas = np.zeros((TH + PAD, TW, 3), np.float32); atlas[:TH] = out; atlas[TH:] = out[TH // 2].mean(0); front = Z > 0; info = {}
    def patch(name, im2, qs, x):
        M = np.zeros_like(X, bool)
        for q in qs: M |= (at_(q) < 1.35) & front
        ys, xs = np.where(M); a, b_, c_, d = xs.min() - 2, xs.max() + 3, ys.min() - 2, ys.max() + 3; assert d - c_ <= PAD - 4 and x + b_ - a < TW, (i, name, b_ - a, d - c_); atlas[TH + 2:TH + 2 + d - c_, x:x + b_ - a] = im2[c_:d, a:b_]; info[name] = [int(a), int(c_), int(b_), int(d), int(x), TH + 2]
    if MOUTH[i]:
        q = MOUTH[i]; m = ss(1.12, .86, at_(q)) * front; s2 = heal(out, m); arc = np.abs(Y - (q[1] - .018 - ((X - q[0]) / q[2]) ** 2 * .05 + .012)); k = ss(.0085, .0045, arc) * ss(.75, .68, np.abs(X - q[0]) / q[2]) * front; s2 = s2 * (1 - k[..., None]) + np.array([96, 32, 28]) * k[..., None]; patch('sad', s2, [q], 4)
    if EYES[i]:
        s2 = out
        for q in EYES[i]:
            m = ss(1.1, .9, at_(q)) * front; s2 = heal(s2, m); arc = np.abs(Y - (q[1] - .012 + ((X - q[0]) / q[2]) ** 2 * .014)); k = ss(.0065, .003, arc) * ss(.8, .7, np.abs(X - q[0]) / q[2]) * front; s2 = s2 * (1 - k[..., None]) + np.array([52, 30, 22]) * k[..., None]
        patch('shut', s2, EYES[i], 400)
    Image.fromarray(np.clip(atlas, 0, 255).astype(np.uint8)).save(R / f'public/c/{i}.webp', quality=86, method=6)
    return dict(rows=[[round(float(v), 4) for v in r] for r in Rw], nose=NOSE[i], skin='#%02x%02x%02x' % tuple(int(v) for v in skin), **info), atlas

# the body: picture rows of the bottom and the top of the clothes, and the left and right edge without the arms
BODY = {1: (908, 352, [(352, 775, 905), (368, 745, 950), (390, 725, 985), (430, 708, 1000), (500, 702, 985), (600, 700, 990), (700, 700, 1003), (850, 706, 1014), (908, 716, 1016)]),
        2: (714, 345, [(345, 752, 862), (362, 712, 900), (385, 684, 930), (420, 664, 944), (500, 654, 944), (600, 644, 952), (680, 636, 962), (714, 642, 958)]),
        3: (724, 345, [(345, 742, 855), (362, 706, 890), (390, 672, 922), (430, 656, 936), (520, 646, 940), (620, 636, 944), (690, 628, 948), (724, 636, 944)]),
        4: (1141, 470, [(470, 500, 690), (490, 462, 730), (530, 448, 742), (650, 448, 748), (760, 442, 756), (880, 428, 776), (1010, 410, 792), (1141, 394, 800)]),
        5: (896, 300, [(300, 530, 636), (330, 510, 660), (355, 478, 700), (390, 440, 752), (440, 424, 772), (520, 420, 768), (620, 424, 756), (700, 418, 750), (800, 402, 748), (896, 388, 742)])}
def clean(i, a):
    """Takes the hands and sleeves off the clothes."""
    a = a.copy(); h, w = a.shape[:2]; Y, X = np.mgrid[0:h, 0:w].astype(np.float32)
    def put(mask, sx, sy, soft=5): m = blur(mask.astype(np.float32), soft, soft)[..., None]; m = np.maximum(m, mask[..., None]); a[:] = a * (1 - m) + sample(a, sx, sy) * m
    box = lambda x0, y0, x1, y1: (X > x0) & (X < x1) & (Y > y0) & (Y < y1)
    e = np.array(BODY[i][2], float); xl, xr = (np.interp(Y, e[:, 0], e[:, k]) for k in (1, 2)); other = lambda c: c - (X - c) * np.clip((c - xl - 4) / (xr - c), .5, 1)  # the same place on the other half
    if i == 2: put((X > 775) & (X < 1000) & (Y < 740) & (Y > np.where(X > 880, 484, np.where(X > 838, 532, 550))), other(771), Y, 2.5)
    if i == 3: put((X > 778) & (X < 1000) & (Y < 740) & (Y > np.where(X > 872, 470, np.where(X > 840, 545, 560))), other(775), Y, 2.5)
    if i == 4:
        flat = np.median(a[600:880, 455:530, :3].reshape(-1, 3), 0); m = blur(((X > np.where(Y > 715, 552, 588)) & (X < 900) & (Y > 585) & (Y < 890)).astype(np.float32), 22, 26) * np.where(Y > 715, ss(552, 566, X), ss(584, 592, X)); a[..., :3] = a[..., :3] * (1 - np.clip(m * 1.35, 0, 1)[..., None]) + flat * np.clip(m * 1.35, 0, 1)[..., None]; m = ss(590, 570, Y) * np.where((X > 536) & (X < 592), ss(572, 564, Y), 1); a[..., :3] = a[..., :3] * (1 - m[..., None]) + flat * m[..., None]; a[..., 3] = np.where((Y < 600) & (X > 380) & (X < 820), 255, a[..., 3])
    if i == 5: put(box(330, 300, 474, 468), np.minimum(2 * 594 - X, 748), np.minimum(Y, 452), 3)
    if i == 1:
        band = lambda d: Y > 452 + (1050 - X) * 1.03 + d; hand = box(846, 540, 1000, 676); put((hand | box(925, 420, 1080, 676)) & band(-7), np.minimum(X, 992), 676 + (676 - Y) * .62, 1.5); put(hand & ~band(0), X - 100, Y + 103, 2)
    return a
LEGS = {2: ((716, 900), [(716, 654, 800), (780, 668, 800), (850, 676, 797), (900, 678, 795)], [(716, 800, 946), (780, 800, 940), (850, 804, 936), (900, 808, 938)]),
        3: ((728, 908), [(728, 650, 790), (790, 660, 790), (860, 666, 787), (908, 666, 786)], [(728, 790, 932), (790, 790, 926), (860, 796, 926), (908, 806, 926)]),
        4: ((1172, 1290), [(1172, 446, 596), (1230, 450, 590), (1290, 456, 586)], [(1172, 618, 772), (1230, 632, 772), (1290, 646, 772)]),
        5: ((900, 1290), [(900, 430, 594), (1000, 436, 592), (1150, 450, 574), (1290, 458, 574)], [(900, 594, 762), (1000, 598, 760), (1150, 624, 768), (1290, 648, 776)])}
def legs(i, src):
    (hi, lo), *two = LEGS[i]; n = 192; half = []; raw = src
    for E in two:
        th = (np.arange(TW // 2) + .5) / (TW // 2) * 360 - 180; T, PY = np.meshgrid(th, hi + (np.arange(n) + .5) / n * (lo - hi)); e = np.array(E, float); xl, xr = (np.interp(PY, e[:, 0], e[:, k]) for k in (1, 2)); px = (xl + xr) / 2 + np.sin(np.radians(np.clip(T, -90, 90))) * .93 * (xr - xl) / 2; im = sample(raw, px, PY); wp = ss(84, 66, np.abs(T)) * ss(.9, .99, im[..., 3] / 255); base = np.median(im[(np.abs(T) < 60)][:, :3], 0); fill = np.broadcast_to(base, im[..., :3].shape).copy()
        if i == 2: fill = fill * (1 + .3 * np.exp(-(np.abs((T + 180) % 24 - 12) / 1.1) ** 2))[..., None]
        half.append(fill * (1 - wp[..., None]) + im[..., :3] * wp[..., None])
    return np.concatenate(half, 1)
def body(i):
    src = clean(i, np.array(Image.open(R / f'pictures/characters/{i}.png').convert('RGBA')).astype(np.float32)); lo, hi, E = BODY[i]; th = np.degrees((np.arange(TW) + .5) / TW * 2 * np.pi - np.pi); py = hi + (np.arange(TH) + .5) / TH * (lo - hi); T, PY = np.meshgrid(th, py); e = np.array(E, float); xl, xr = (np.interp(PY, e[:, 0], e[:, k]) for k in (1, 2)); fr = np.sin(np.radians(np.clip(T, -90, 90))) * .97; px = (xl + xr) / 2 + fr * (xr - xl) / 2; im = sample(src, px, PY); A = sample(src[..., 3:], px, PY)[..., 0] / 255; wp = ss(80, 62, np.abs(T)) * ss(.9, .99, A); rgb = im[..., :3]
    zone = (np.abs(T) > 36) & (np.abs(T) < 60) & (A > .98); base = np.median(rgb[zone & (PY > lo - (lo - hi) * .6)], 0); fill = np.broadcast_to(base, rgb.shape).copy()
    if i == 2: d = np.abs((T + 180) % 8 - 4); fill = fill * (1 + .32 * np.exp(-(d / .35) ** 2))[..., None]
    if i in (2, 3, 5): d = 180 - np.abs(T); fill = fill * (1 - .45 * (np.exp(-(d / .8) ** 2) * ss(.45, .5, (PY - hi) / (lo - hi))))[..., None]
    if i == 4: fill = fill * (1 - .07 * (.5 + .5 * np.cos(np.radians(T * 14))) * ss(.45, 1, (PY - hi) / (lo - hi)))[..., None]
    if i == 1: hem = ss(.885, .895, (PY - hi) / (lo - hi))[..., None]; fill = fill * (1 - hem) + np.array([244, 142, 66]) * hem
    out = fill * (1 - wp[..., None]) + rgb * wp[..., None]; strip = legs(i, np.array(Image.open(R / f'pictures/characters/{i}.png').convert('RGBA')).astype(np.float32)) if i in LEGS else np.broadcast_to(base, (192, TW, 3)); Image.fromarray(np.clip(np.concatenate([out, strip], 0), 0, 255).astype(np.uint8)).save(R / f'public/c/b{i}.webp', quality=86, method=6)
    pick = {1: dict(sleeve=(1000, 560), legs=(790, 600), shoe=(745, 905), hand=(905, 615)), 2: dict(sleeve=(975, 440), legs=(730, 800), shoe=(700, 960), hand=(835, 605)), 3: dict(sleeve=(968, 440), legs=(720, 820), shoe=(690, 960), hand=(840, 620)), 4: dict(sleeve=(480, 700), legs=(520, 1230), shoe=(480, 1345), hand=(640, 800)), 5: dict(sleeve=(815, 560), legs=(500, 1050), shoe=(480, 1345), hand=(385, 400))}[i]; raw = np.array(Image.open(R / f'pictures/characters/{i}.png').convert('RGB')).astype(np.float32); return {k: '#%02x%02x%02x' % tuple(int(v) for v in np.median(raw[y - 12:y + 13, x - 12:x + 13].reshape(-1, 3), 0)) for k, (x, y) in pick.items()}, out

BACK = {1: '#f6d9b8', 2: '#bcd6e6', 3: '#c9cdea', 4: '#c5e0c9', 5: '#f3d98a'}
def portrait(i):
    c = CAL[i]; n = 208; k = .43 if i != 4 else .45; mid = .07 if i != 4 else .0; g = (np.arange(n) + .5) / n * 2 - 1; X, Y = np.meshgrid(g * k, -g * k + mid); src = np.array(Image.open(R / f'pictures/characters/{i}.png').convert('RGBA')).astype(np.float32); cx = {1: .01, 2: 0, 3: .01, 4: .03, 5: 0}[i]; c = dict(c, yaw=0, roll=0); px, py = proj(c, X + cx, Y, 0 * X); im = sample(src, px, py); inside = (px > 0) & (px < src.shape[1] - 1) & (py > 0) & (py < src.shape[0] - 1); a = im[..., 3:] / 255 * inside[..., None]; bg = np.array([int(BACK[i][j:j + 2], 16) for j in (1, 3, 5)]); o = im[..., :3] * a + bg * (1 - a); Image.fromarray(o.astype(np.uint8)).save(R / f'public/c/f{i}.webp', quality=84, method=6); return o
if __name__ == '__main__':
    if sys.argv[1:2] == ['clean']: Image.fromarray(np.concatenate([np.clip(clean(i, np.array(Image.open(R / f'pictures/characters/{i}.png').convert('RGBA')).astype(np.float32))[y:y + 700, x:x + 560, :3], 0, 255) for i, x, y in ((1, 580, 241), (2, 540, 310), (3, 530, 324), (4, 340, 460), (5, 320, 280))], 1).astype(np.uint8)).save(sys.argv[2]); sys.exit()
    H, sheets, ports = [], [], []
    bodies = []
    for i in range(1, 6): h, a = bake(i); cl, bd = body(i); h['colour'] = cl; bodies.append(bd); print(i, cl); H.append(h); sheets.append(a); ports.append(portrait(i))
    (R / 'src/heads.json').write_text(json.dumps(H, separators=(',', ':')))
    if len(sys.argv) > 1: Image.fromarray(np.clip(np.concatenate([np.concatenate(bodies[:3], 0), np.concatenate(bodies[3:] + [bodies[0] * 0], 0)], 1), 0, 255).astype(np.uint8)).resize((1360, 1020)).save(sys.argv[1].replace('.png', '-body.png'))
    if len(sys.argv) > 1: g = np.concatenate([np.concatenate(sheets[:3], 0), np.concatenate(sheets[3:] + [np.pad(np.concatenate(ports, 1)[:, :1024], ((0, TH + PAD - 208), (0, max(0, 1024 - 208 * 5)), (0, 0)))], 0)], 1); Image.fromarray(np.clip(g, 0, 255).astype(np.uint8)).resize((1360, 1340)).save(sys.argv[1])
