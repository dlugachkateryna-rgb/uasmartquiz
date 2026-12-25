#!/usr/bin/env python3
"""Карта частин качки для безкоштовної зміни кольорів: R = 1 тіло, 2 дзьоб, 3 щічки, 4 лапки, 5 очі (×40)."""
import os, cv2, numpy as np
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'game', 'wardrobe')
for name in ('base', 'base-nocrest'):
    b = cv2.imread(os.path.join(R, name + '.webp'), cv2.IMREAD_UNCHANGED)
    h, w = b.shape[:2]; a = b[..., 3]
    hsv = cv2.cvtColor(b[..., :3], cv2.COLOR_BGR2HSV).astype(int); H, S, V = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    ys, xs = np.where(a > 128); top, bot = ys.min(), ys.max(); HH = bot - top
    reg = np.zeros((h, w), np.uint8)
    yellow = (H >= 19) & (H <= 34) & (S > 90) & (V > 120) & (a > 30)
    orange = (H < 19) & (S > 110) & (V > 120) & (a > 30)
    reg[yellow] = 1
    yy = np.arange(h)[:, None] * np.ones((1, w))
    face = (yy > top + HH * 0.28) & (yy < top + HH * 0.55)
    o_face = (orange & face).astype(np.uint8)
    n, lab, st, cen = cv2.connectedComponentsWithStats(o_face)
    if n > 1:
        bi = 1 + int(np.argmax(st[1:, 4]))  # найбільша пляма — дзьоб
        for i in range(1, n):
            reg[lab == i] = 2 if i == bi else 3
    reg[orange & (yy > top + HH * 0.85)] = 4
    # очі: темні плями на обличчі (не контур)
    dark = ((V < 70) & (a > 200)).astype(np.uint8)
    n, lab, st, cen = cv2.connectedComponentsWithStats(dark)
    for i in range(1, n):
        x, y, ww, hh, ar = st[i]
        if 300 < ar < 5000 and 0.6 < hh / ww < 2.5 and top + HH * 0.2 < cen[i][1] < top + HH * 0.45: reg[lab == i] = 5
    out = np.zeros((h, w, 3), np.uint8); out[..., 2] = reg * 40  # BGR → R канал
    cv2.imwrite(os.path.join(R, name + '-regions.png'), out)
    print(name, [(k, int((reg == k).sum())) for k in range(1, 6)])
