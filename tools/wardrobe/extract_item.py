#!/usr/bin/env python3
"""Витягує річ (шапку, окуляри, вбрання…) з картинки «качка в речі» і зберігає її окремим прозорим шаром,
вирівняним точно під базову качку.

  python3 extract_item.py base.png dressed.png out.png [--thr 26]

base.png    — базова качка (та сама, що на сайті), повне полотно
dressed.png — та сама качка з річчю (згенерована в GPT: та сама поза, той самий розмір, білий фон)
out.png     — прозорий PNG розміром з base.png, де лишилась тільки річ

Як працює: 1) підганяємо dressed під base (зсув/масштаб/поворот, алгоритм ECC);
2) шукаємо пікселі, що відрізняються від базової качки, і все, що зʼявилось поверх білого фону;
3) прибираємо шум, заповнюємо дірки, захоплюємо чорний контур речі; 4) мʼякий край.
"""
import sys, argparse
import cv2, numpy as np

def load_rgb(p):
    im = cv2.imread(p, cv2.IMREAD_UNCHANGED)
    if im is None: sys.exit('не можу відкрити ' + p)
    if im.ndim == 2: im = cv2.cvtColor(im, cv2.COLOR_GRAY2BGR)
    if im.shape[2] == 4:  # прозорість → білий фон
        a = im[..., 3:4] / 255.0
        im = (im[..., :3] * a + 255 * (1 - a)).astype(np.uint8)
    return im

def align(base, dressed):
    h, w = base.shape[:2]
    # спершу просто підганяємо розмір, якщо пропорції однакові
    d = cv2.resize(dressed, (w, h), interpolation=cv2.INTER_AREA)
    g1 = cv2.cvtColor(base, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
    g2 = cv2.cvtColor(d, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
    warp = np.eye(2, 3, dtype=np.float32)
    # грубо → точно (піраміда)
    for s in (0.25, 0.5, 1.0):
        a = cv2.resize(g1, None, fx=s, fy=s); b = cv2.resize(g2, None, fx=s, fy=s)
        wsc = warp.copy(); wsc[:, 2] *= s
        try:
            _, wsc = cv2.findTransformECC(a, b, wsc, cv2.MOTION_AFFINE,
                                          (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 200, 1e-6), None, 5)
        except cv2.error:
            pass
        warp = wsc.copy(); warp[:, 2] /= s
    out = cv2.warpAffine(d, warp, (w, h), flags=cv2.INTER_LINEAR + cv2.WARP_INVERSE_MAP,
                         borderMode=cv2.BORDER_CONSTANT, borderValue=(255, 255, 255))
    return out, warp

def extract(base, dressed, thr=26):
    al, warp = align(base, dressed)
    L1 = cv2.cvtColor(base, cv2.COLOR_BGR2LAB).astype(np.float32)
    L2 = cv2.cvtColor(al, cv2.COLOR_BGR2LAB).astype(np.float32)
    # невелике розмиття, щоб ігнорувати дрібні відмінності малювання
    L1b = cv2.GaussianBlur(L1, (5, 5), 0); L2b = cv2.GaussianBlur(L2, (5, 5), 0)
    de = np.sqrt(((L1b - L2b) ** 2).sum(axis=2))
    mask = (de > thr).astype(np.uint8)
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, k)
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
    # прибрати дрібні шматочки
    n, lab, st, _ = cv2.connectedComponentsWithStats(mask)
    area = mask.size; keep = np.zeros_like(mask)
    big = [i for i in range(1, n) if st[i, cv2.CC_STAT_AREA] > area * 0.0006]
    for i in big: keep[lab == i] = 1
    # заповнити дірки всередині речі
    ff = keep.copy() * 255; h, w = ff.shape
    cv2.floodFill(ff, np.zeros((h + 2, w + 2), np.uint8), (0, 0), 128)
    keep[(ff == 0)] = 1
    # дірки там, де річ темна поверх темного (окуляри на очах): закриваємо великим ядром і заповнюємо
    inside = np.zeros_like(keep)
    n2, lab2 = cv2.connectedComponents(cv2.morphologyEx(keep, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (25, 25))))
    for i in range(1, n2):
        cnts, _ = cv2.findContours((lab2 == i).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        cv2.fillPoly(inside, [cv2.convexHull(np.vstack(cnts))], 1)
    darkd = (cv2.cvtColor(al, cv2.COLOR_BGR2GRAY) < 90).astype(np.uint8)
    keep = keep | (inside & (darkd | (de > thr * 0.5).astype(np.uint8)))
    # захопити темний контур речі (він часто збігається з контуром качки за кольором)
    ring = cv2.dilate(keep, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))) - keep
    dark = (cv2.cvtColor(al, cv2.COLOR_BGR2GRAY) < 90).astype(np.uint8)
    keep = keep | (ring & dark)
    alpha = cv2.GaussianBlur(keep.astype(np.float32) * 255, (3, 3), 0).astype(np.uint8)
    return np.dstack([al, alpha]), warp, len(big)

if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('base'); ap.add_argument('dressed'); ap.add_argument('out')
    ap.add_argument('--thr', type=float, default=26)
    a = ap.parse_args()
    item, warp, parts = extract(load_rgb(a.base), load_rgb(a.dressed), a.thr)
    cv2.imwrite(a.out, item)
    ys, xs = np.where(item[..., 3] > 0)
    print('готово:', a.out, '| частин:', parts, '| рамка:', (xs.min(), ys.min(), xs.max(), ys.max()) if len(xs) else 'порожньо',
          '| зсув/масштаб:', np.round(warp, 3).tolist())
