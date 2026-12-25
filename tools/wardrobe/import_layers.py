#!/usr/bin/env python3
"""Імпорт речей, намальованих поверх шаблону качки (Photoshop Generative Fill / ілюстратор).

Кожен файл — PNG того самого розміру, що й шаблон Duck_template_UASQ.png (1312×1199),
на прозорому фоні, де намальована ЛИШЕ річ (шар без качки). Нічого не вирізаємо й не вирівнюємо —
просто переносимо в полотно сайту тим самим перетворенням, що й базову качку.

  python3 import_layers.py <категорія> file1.png file2.png ...   (назва файлу = id речі)
категорії: hat glasses outfit neck accessory shoes hand back face pet costume
"""
import os, sys, json
import cv2, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
W = os.path.join(HERE, '..', '..', 'game', 'wardrobe')
TEMPLATE = os.path.join(W, 'duck-base.png')
CANVAS_W = 600

def transform():
    """Те саме, що extract_grid.load_base: обрізка до качки + поля, масштаб до ширини 600."""
    b = cv2.imread(TEMPLATE, cv2.IMREAD_UNCHANGED)
    ys, xs = np.where(b[..., 3] > 20); x0, y0 = xs.min(), ys.min(); bw, bh = xs.max() - x0 + 1, ys.max() - y0 + 1
    pad = int(bw * 0.28); top = int(bh * 0.42)
    s = CANVAS_W / (bw + 2 * pad)
    return b.shape[1], b.shape[0], s, (pad - x0) * s, (top - y0) * s, round((bh + top + 8) * s)

def main():
    cat, files = sys.argv[1], sys.argv[2:]
    tw, th, s, tx, ty, H = transform()
    man = json.load(open(os.path.join(W, 'items.json')))
    os.makedirs(os.path.join(W, 'items', cat), exist_ok=True)
    for f in files:
        im = cv2.imread(f, cv2.IMREAD_UNCHANGED)
        if im is None or im.shape[2] != 4: print('пропускаю (потрібен PNG з прозорістю):', f); continue
        if abs(im.shape[1] / im.shape[0] - tw / th) > 0.01: print('пропускаю (інший розмір полотна, ніж шаблон):', f); continue
        k = tw / im.shape[1]
        M = np.array([[s * k, 0, tx], [0, s * k, ty]], np.float32)
        out = cv2.warpAffine(im, M, (CANVAS_W, H), flags=cv2.INTER_AREA, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0))
        ys, xs = np.where(out[..., 3] > 8)
        if not len(xs): print('порожній шар:', f); continue
        x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
        iid = os.path.splitext(os.path.basename(f))[0].lower().replace(' ', '-')
        from PIL import Image
        Image.fromarray(cv2.cvtColor(out[y0:y1, x0:x1], cv2.COLOR_BGRA2RGBA)).save(os.path.join(W, 'items', cat, iid + '.webp'), 'WEBP', quality=90, method=6)
        man['items'] = [i for i in man['items'] if not (i['cat'] == cat and i['id'] == iid)]
        man['items'].append({'id': iid, 'cat': cat, 'name': iid, 'x': int(x0), 'y': int(y0), 'w': int(x1 - x0), 'h': int(y1 - y0), 'cur': 'fish', 'price': 50})
        print('ок', cat, iid)
    json.dump(man, open(os.path.join(W, 'items.json'), 'w'), ensure_ascii=False, indent=0)

if __name__ == '__main__': main()
