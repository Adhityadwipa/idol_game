"""Potong sheet sprite berlatar hijau menjadi PNG per sel (VISUAL_ASSET_SPEC §13).

python3 scripts/import_sheet.py <sheet> <x0,y0,x1,y1> <prefix> [--preview out.png] [--write dir]
Tanpa --write hanya membuat pratinjau bernomor; file ditulis setelah pratinjau dicek.
Sel dideteksi dari komponen tersambung non-hijau (bukan tebakan grid), lalu diperkecil
nearest-neighbor ke tinggi karakter tetap dan palet dikunci (<=32 warna, tanpa dithering).
"""
import os, sys
from collections import deque
from PIL import Image, ImageDraw

FRAME_W, FRAME_H, CHAR_H = 48, 64, 60  # bingkai detail 2x dari grid logis game 24x32

def is_key(p):
    r, g, b = p[:3]
    return g > 150 and r < 140 and b < 140 and g - max(r, b) > 60

def components(im, box, cell=4):
    x0, y0, x1, y1 = box
    W, H = (x1 - x0) // cell, (y1 - y0) // cell
    px = im.load()
    occ = [[not is_key(px[x0 + i * cell + cell // 2, y0 + j * cell + cell // 2]) for i in range(W)] for j in range(H)]
    seen, out = set(), []
    for j in range(H):
        for i in range(W):
            if not occ[j][i] or (i, j) in seen:
                continue
            q, pts = deque([(i, j)]), []
            seen.add((i, j))
            while q:
                a, b = q.popleft(); pts.append((a, b))
                for da in (-2, -1, 0, 1, 2):  # jangkauan 2 sel: gabungkan bagian yang nyaris menempel
                    for db in (-2, -1, 0, 1, 2):
                        c, d = a + da, b + db
                        if 0 <= c < W and 0 <= d < H and occ[d][c] and (c, d) not in seen:
                            seen.add((c, d)); q.append((c, d))
            if len(pts) < 40:
                continue
            xs, ys = [p[0] for p in pts], [p[1] for p in pts]
            out.append((x0 + min(xs) * cell, y0 + min(ys) * cell, x0 + (max(xs) + 1) * cell, y0 + (max(ys) + 1) * cell))
    # urutan baca: baris (toleransi 40px) lalu kolom
    out.sort(key=lambda r: (r[3] // 60, r[0]))
    return out

def cut(im, r, scale):
    x0, y0, x1, y1 = r
    w, h = max(1, round((x1 - x0) / scale)), max(1, round((y1 - y0) / scale))
    src = im.load()
    out = Image.new('RGBA', (w, h))
    o = out.load()
    for y in range(h):
        for x in range(w):  # nearest: ambil piksel tengah blok
            p = src[min(x1 - 1, int(x0 + (x + 0.5) * scale)), min(y1 - 1, int(y0 + (y + 0.5) * scale))]
            o[x, y] = (0, 0, 0, 0) if is_key(p) else (*p[:3], 255)
    # buang sisa tepi kehijauan
    for y in range(h):
        for x in range(w):
            r_, g, b, a = o[x, y]
            if a and g > r_ + 25 and g > b + 25 and g > 110:
                if any(not (0 <= x + dx < w and 0 <= y + dy < h) or o[x + dx, y + dy][3] == 0 for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    o[x, y] = (0, 0, 0, 0)
    alpha = out.getchannel('A')
    q = out.convert('RGB').quantize(32, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGBA')
    q.putalpha(alpha)
    return q

def main():
    sheet, box, prefix = sys.argv[1], tuple(map(int, sys.argv[2].split(','))), sys.argv[3]
    args = sys.argv[4:]
    im = Image.open(sheet).convert('RGB')
    rects = components(im, box)
    tallest = max(r[3] - r[1] for r in rects)
    scale = tallest / CHAR_H  # skala sama untuk semua sel di area ini
    if '--preview' in args:
        pv = im.copy(); d = ImageDraw.Draw(pv)
        for k, r in enumerate(rects):
            d.rectangle(r, outline=(255, 0, 255)); d.text((r[0] + 2, r[1] + 2), str(k + 1), fill=(255, 0, 255))
        pv.crop(box).save(args[args.index('--preview') + 1])
    print(f'{len(rects)} sel, skala 1/{scale:.2f}')
    if '--write' in args:
        out = args[args.index('--write') + 1]
        os.makedirs(out, exist_ok=True)
        for k, r in enumerate(rects):
            spr = cut(im, r, scale)
            frame = Image.new('RGBA', (FRAME_W, FRAME_H))
            frame.paste(spr, ((FRAME_W - spr.width) // 2, FRAME_H - 1 - spr.height), spr)  # kaki di baseline bawah
            path = os.path.join(out, f'{prefix}-{k + 1:02d}.png')
            if os.path.exists(path) and '--force' not in args:
                print('lewati (sudah ada):', path); continue
            frame.save(path)
        print('ditulis ke', out)

if __name__ == '__main__':
    main()
