#!/usr/bin/env python3
"""Базова качка без чубчика — під шапки (щоб чубчик не стирчав крізь шапку)."""
import os, cv2, numpy as np
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'game', 'wardrobe')
b = cv2.imread(os.path.join(R, 'base.png'), cv2.IMREAD_UNCHANGED); h, w = b.shape[:2]
m = (b[..., 3] > 128).astype(np.uint8); ys, xs = np.where(m); top, bot = ys.min(), ys.max(); H = bot - top
cnts, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); c = max(cnts, key=cv2.contourArea)[:, 0, :]
side = c[(c[:, 1] > top + H * 0.12) & (c[:, 1] < top + H * 0.36)]
(cx, cy), (ew, eh), ang = cv2.fitEllipse(side)
ell = np.zeros_like(m); cv2.ellipse(ell, ((cx, cy), (ew, eh), ang), 1, -1)
keep = m.copy(); keep[: int(top + H * 0.2)] = ell[: int(top + H * 0.2)] & m[: int(top + H * 0.2)] | ell[: int(top + H * 0.2)]
out = b.copy(); out[..., 3] = np.where(keep > 0, out[..., 3], 0)
# зафарбувати те, що зʼявилось у межах еліпса там, де був фон (між чубчиком і головою), жовтим
fill = (keep > 0) & (b[..., 3] < 128); yel = np.median(b[(m > 0) & (np.abs(np.arange(h)[:, None] - (top + H * 0.25)) < 10)][:, :3], axis=0)
out[fill, :3] = yel; out[fill, 3] = 255
# прибрати залишки чубчика всередині голови (темні лінії над головою) і намалювати контур
inner = cv2.erode(ell, np.ones((9, 9), np.uint8)).astype(bool)
crest_zone = np.zeros_like(m, bool); crest_zone[: int(top + H * 0.2)] = True
dark = (cv2.cvtColor(b[..., :3], cv2.COLOR_BGR2GRAY) < 120)
out[inner & crest_zone & dark, :3] = yel
thick = max(3, int(w * 0.012))
cv2.ellipse(out, ((cx, cy), (ew, eh), ang), (24, 16, 20, 255), thick)
# контур малюємо тільки зверху; нижче лишаємо оригінал
lower = np.zeros_like(m, bool); lower[int(top + H * 0.2):] = True
out[lower] = b[lower]
cv2.imwrite(os.path.join(R, 'base-nocrest.png'), out); print('ok', (cx, cy, ew, eh, ang))
