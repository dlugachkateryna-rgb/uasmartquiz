#!/usr/bin/env python3
"""Сітка з качками в речах (як генерує GPT, 3×3 на прозорому фоні) → окремі прозорі шари речей,
вирівняні під базову качку сайту.

  python3 extract_grid.py grid.png out_dir --prefix glasses --band 0.12 0.62 [--names a,b,c...]

--band — у якій частині висоти качки шукати річ (0 = маківка, 1 = лапки):
         окуляри 0.12–0.62, шапки 0–0.45, шарфи/метелики 0.45–0.75, вбрання 0.45–0.95, взуття 0.8–1.
"""
import os, sys, argparse, json
import cv2, numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.join(HERE, '..', '..', 'game', 'wardrobe', 'duck-base.png')
CANVAS_W = 600  # ширина полотна шарів на сайті

def on_white(rgba):
    a = rgba[..., 3:4].astype(np.float32) / 255
    return (rgba[..., :3] * a + 255 * (1 - a)).astype(np.uint8)

def load_base():
    b = cv2.imread(BASE, cv2.IMREAD_UNCHANGED)
    ys, xs = np.where(b[..., 3] > 20)
    b = b[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    pad = int(b.shape[1] * 0.28)  # запас по боках і зверху для речей, що виходять за качку
    b = cv2.copyMakeBorder(b, int(b.shape[0] * 0.42), 8, pad, pad, cv2.BORDER_CONSTANT, value=(0, 0, 0, 0))
    s = CANVAS_W / b.shape[1]
    return cv2.resize(b, (CANVAS_W, round(b.shape[0] * s)), interpolation=cv2.INTER_AREA)

def duck_box(alpha):
    """Рамка самої качки: висота за маківкою/лапками, ширина — за найширшим місцем тулуба (без речей)."""
    m = (alpha > 128).astype(np.uint8); ys, xs = np.where(m)
    top, bot = ys.min(), ys.max(); H = bot - top
    # ширину беремо на рівні 70% висоти (тулуб із крильцями), де речей зазвичай немає
    y = int(top + H * 0.70); row = np.where(m[y])[0]
    return top, bot, row.min(), row.max()

def body_metrics(alpha):
    """Низ лапок, центр і ширина тулуба — це не залежить від шапок і зачісок."""
    m = (alpha > 128).astype(np.uint8); ys, xs = np.where(m); top, bot = ys.min(), ys.max(); Hb = bot - top
    widths, cents = [], []
    for y in range(int(bot - Hb * 0.40), int(bot - Hb * 0.18)):
        r = np.where(m[y])[0]
        if len(r): widths.append(r.max() - r.min()); cents.append((r.max() + r.min()) / 2)
    return bot, float(np.median(cents)), float(np.median(widths))

def align_cell(ref_rgba, cell_rgba, width=None):
    rb, rc, rw = body_metrics(ref_rgba[..., 3]); cb, cc, cwid = body_metrics(cell_rgba[..., 3])
    if width: cwid = width  # у сітці GPT усі качки одного розміру — беремо медіану по сітці
    s = rw / cwid
    tx = rc - s * cc; ty = rb - s * cb
    warp = np.array([[s, 0, tx], [0, s, ty]], np.float32)
    rt, _, _, _ = duck_box(ref_rgba[..., 3])
    h, w = ref_rgba.shape[:2]
    # уточнення ECC по силуету тулуба (нижні 55%, де речей немає)
    ga = (ref_rgba[..., 3] > 128).astype(np.float32)
    cell_w = cv2.warpAffine(cell_rgba, warp, (w, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0))
    gb = (cell_w[..., 3] > 128).astype(np.float32)
    msk = np.zeros((h, w), np.uint8); msk[int(rt + (rb - rt) * .5):, :] = 1
    w2 = np.eye(2, 3, dtype=np.float32)
    try:
        _, w2 = cv2.findTransformECC(cv2.GaussianBlur(ga, (9, 9), 0), cv2.GaussianBlur(gb, (9, 9), 0), w2,
                                     cv2.MOTION_AFFINE, (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 150, 1e-6), msk, 5)
        sc = np.sqrt(abs(np.linalg.det(w2[:, :2])))
        if abs(sc - 1) < 0.06 and abs(w2[0, 2]) < w * 0.04 and abs(w2[1, 2]) < h * 0.04 and abs(w2[0, 1]) < 0.05:  # лише невелике уточнення
            cell_w = cv2.warpAffine(cell_w, w2, (w, h), flags=cv2.INTER_CUBIC + cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0))
    except cv2.error:
        pass
    return cell_w

_DUCK_HSV = None
def duck_colors(bgr):
    """Пікселі кольору самої качки (пірʼя, дзьоб, румʼянець) — вузькі допуски навколо кольорів базової качки."""
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV).astype(np.int32)
    H, S, V = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    m = np.zeros(H.shape, np.uint8)
    for (h0, s0, v0), (dh, ds, dv) in _DUCK_HSV:
        m |= ((np.abs(H - h0) <= dh) & (np.abs(S - s0) <= ds) & (np.abs(V - v0) <= dv)).astype(np.uint8)
    return m

def learn_duck_colors(ref):
    """Беремо основні кольори базової качки: жовтий, дзьоб, румʼянець, лапки."""
    global _DUCK_HSV
    hsv = cv2.cvtColor(on_white(ref), cv2.COLOR_BGR2HSV).reshape(-1, 3).astype(np.float32)
    a = ref[..., 3].reshape(-1) > 200
    px = hsv[a & (hsv[:, 1] > 90) & (hsv[:, 2] > 150)]
    K = 4
    _, lab, cen = cv2.kmeans(px, K, None, (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 30, 1.0), 3, cv2.KMEANS_PP_CENTERS)
    _DUCK_HSV = []
    for k in range(K):
        sd = px[lab.ravel() == k].std(0)
        _DUCK_HSV.append((tuple(cen[k]), (max(3, sd[0] * 2.2), max(25, sd[1] * 2.5), max(25, sd[2] * 2.5))))

def extract(ref, cw, band, thr=30, keep_eyes=True):
    h, w = ref.shape[:2]
    rt, rb, _, _ = duck_box(ref[..., 3]); H = rb - rt
    cwb = on_white(cw)
    gray = cv2.cvtColor(cwb, cv2.COLOR_BGR2GRAY)
    # зовнішній контур качки (силует) — його не беремо: у GPT-качки він трохи інший
    sil = (ref[..., 3] > 128).astype(np.uint8)
    edge = cv2.morphologyEx(sil, cv2.MORPH_GRADIENT, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)))
    near_ref_dark = cv2.dilate(edge, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(w * 0.035) | 1, int(w * 0.035) | 1)))
    sil_c = (cw[..., 3] > 128).astype(np.uint8)
    edge_c = cv2.morphologyEx(sil_c, cv2.MORPH_GRADIENT, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)))
    near_ref_dark |= cv2.dilate(edge_c, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(w * 0.03) | 1, int(w * 0.03) | 1)))
    drawn = (cw[..., 3] > 60).astype(np.uint8)
    dark = (gray < 80).astype(np.uint8)
    cand = drawn & (1 - duck_colors(cwb)) & (1 - (dark & near_ref_dark))
    y0, y1 = int(rt + H * band[0]), int(rt + H * band[1])
    if y0 > 0: cand[:y0] = 0
    cand[y1:] = 0
    cand = cv2.morphologyEx(cand, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)))
    n, lab, st, _ = cv2.connectedComponentsWithStats(cand)
    keep = np.zeros_like(cand)
    for i in range(1, n):
        if st[i, 4] > w * h * 0.0006: keep[lab == i] = 1
    # залити все всередині оправи/речі (лінзи, обличчя за прозорими лінзами)
    closed = cv2.morphologyEx(keep, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
    ff = closed * 255
    cv2.floodFill(ff, np.zeros((h + 2, w + 2), np.uint8), (0, 0), 128)
    keep = (((ff == 0) | (closed > 0)).astype(np.uint8)) & drawn
    # темний контур речі поруч
    ring = cv2.dilate(keep, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))) & (1 - keep)
    keep |= ring & dark & drawn & (1 - near_ref_dark)
    # контур дзьоба GPT-качки: темні пікселі біля дзьоба базової качки
    beak = ((cv2.cvtColor(on_white(ref), cv2.COLOR_BGR2HSV)[..., 0] < 17) & (ref[..., 3] > 200) & (cv2.cvtColor(on_white(ref), cv2.COLOR_BGR2HSV)[..., 1] > 150)).astype(np.uint8)
    beak[:int(rt + H * 0.3)] = 0; beak[int(rt + H * 0.62):] = 0
    nb, lb, sb, _ = cv2.connectedComponentsWithStats(beak)  # лише сам дзьоб (найбільша пляма), без румʼянця
    if nb > 1: beak = (lb == 1 + int(np.argmax(sb[1:, 4]))).astype(np.uint8)
    keep &= (1 - (cv2.dilate(beak, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (25, 25))) & dark))
    # прибрати саму качку зсередини: дзьоб, пірʼя за прозорими лінзами, власні очі GPT-качки
    insil = cv2.erode((ref[..., 3] > 128).astype(np.uint8), np.ones((5, 5), np.uint8))
    keep &= (1 - (cv2.dilate(duck_colors(cwb), np.ones((3, 3), np.uint8)) & insil))  # жовте поза качкою (корона, солома) лишаємо
    if not keep_eyes:  # очі GPT-качки під шапкою/шоломом не беремо — показуємо очі базової
        refg = cv2.cvtColor(on_white(ref), cv2.COLOR_BGR2GRAY)
        eyes = ((refg < 70) & (ref[..., 3] > 200)).astype(np.uint8) & (1 - near_ref_dark)
        eyes[:int(rt + H * 0.2)] = 0; eyes[int(rt + H * 0.5):] = 0
        keep &= (1 - (cv2.dilate(eyes, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17))) & (dark | (cv2.cvtColor(cwb, cv2.COLOR_BGR2GRAY) > 225).astype(np.uint8))))
    eyes = ((cv2.cvtColor(on_white(ref), cv2.COLOR_BGR2GRAY) < 70) & (ref[..., 3] > 200)).astype(np.uint8) & (1 - near_ref_dark)
    n, lab, st, _ = cv2.connectedComponentsWithStats(keep)
    k2 = np.zeros_like(keep)
    for i in range(1, n):
        comp = lab == i
        if st[i, 4] < w * h * 0.0004: continue
        k2[comp] = 1
    keep = k2
    alpha = (cv2.GaussianBlur(keep.astype(np.float32), (3, 3), 0) * cw[..., 3].astype(np.float32)).clip(0, 255).astype(np.uint8)
    return np.dstack([cw[..., :3], alpha])

def cells(grid):
    m = (grid[..., 3] > 128).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    boxes = [st[i, :4] for i in range(1, n) if st[i, 4] > grid.shape[0] * grid.shape[1] * 0.01]
    boxes.sort(key=lambda b: (round(b[1] / (grid.shape[0] / 3)), b[0]))
    out = []
    for x, y, bw, bh in boxes:
        pad = 4; x0, y0 = max(0, x - pad), max(0, y - pad)
        c = grid[y0:y + bh + pad, x0:x + bw + pad].copy()
        # лишаємо тільки цю качку (сусіди можуть зачепити рамку)
        sub = (lab[y0:y + bh + pad, x0:x + bw + pad] == lab[y + bh // 2, x + bw // 2]) | (lab[y0:y + bh + pad, x0:x + bw + pad] == 0)
        c[..., 3] = np.where(sub, c[..., 3], 0)
        out.append(c)
    return out

if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('grid'); ap.add_argument('out_dir')
    ap.add_argument('--prefix', default='item'); ap.add_argument('--band', nargs=2, type=float, default=[0.15, 0.62])
    ap.add_argument('--names', default=''); ap.add_argument('--thr', type=float, default=30)
    a = ap.parse_args(); os.makedirs(a.out_dir, exist_ok=True)
    ref = load_base(); cv2.imwrite(os.path.join(a.out_dir, '_base.png'), ref); learn_duck_colors(ref)
    grid = cv2.imread(a.grid, cv2.IMREAD_UNCHANGED)
    if grid.shape[2] != 4: sys.exit('потрібен PNG з прозорим фоном')
    names = [s for s in a.names.split(',') if s]
    for i, c in enumerate(cells(grid)):
        cw = align_cell(ref, c)
        it = extract(ref, cw, a.band, a.thr)
        ys, xs = np.where(it[..., 3] > 10)
        nm = names[i] if i < len(names) else f'{a.prefix}-{i + 1}'
        p = os.path.join(a.out_dir, nm + '.png'); cv2.imwrite(p, it)
        print(nm, 'рамка', (int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())) if len(xs) else 'ПОРОЖНЬО')
