#!/usr/bin/env python3
"""Нарізає речі з кількох сіток GPT за описом у JSON і кладе їх у game/wardrobe/items/<категорія>/<id>.png
  python3 build_set.py spec.json
spec: [{"grid": "path.png", "cells": {"1": [["id","категорія",[верх,низ]], ...], ...}}, ...]
"""
import os, sys, json, cv2, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import extract_grid as E
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'game', 'wardrobe', 'items')
spec = json.load(open(sys.argv[1]))
ref = E.load_base(); E.learn_duck_colors(ref)
os.makedirs(OUT, exist_ok=True); cv2.imwrite(os.path.join(OUT, '..', 'base.png'), ref)
made = []
for g in spec:
    grid = cv2.imread(g['grid'], cv2.IMREAD_UNCHANGED)
    cs = E.cells(grid)
    gw = float(np.median([E.body_metrics(c[..., 3])[2] for c in cs]))
    for k, jobs in g['cells'].items():
        cw = E.align_cell(ref, cs[int(k) - 1], gw)
        for iid, cat, band in jobs:
            it = E.extract(ref, cw, band, keep_eyes=(cat == 'glasses'))
            d = os.path.join(OUT, cat); os.makedirs(d, exist_ok=True)
            ys, xs = np.where(it[..., 3] > 10)
            cv2.imwrite(os.path.join(d, iid + '.png'), it)
            made.append((cat, iid, int(len(xs))))
for m in made: print(*m)
