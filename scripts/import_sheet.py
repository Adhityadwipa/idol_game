"""Potong sheet sprite berlatar hijau menjadi PNG per sel (VISUAL_ASSET_SPEC §13).

python3 scripts/import_sheet.py <sheet> <x0,y0,x1,y1> <prefix> [--preview out.png] [--write dir]
  [--grid N]      bagi tiap sel yang menempel menjadi N kolom sama lebar (mis. baris ekspresi)
  [--scale S]     skala tetap (default: sel tertinggi = tinggi karakter)
  [--hair]        lapisan rambut: buang wajah/kulit, skala agar lebar kepala = kepala base, simpan rapat (tanpa bingkai)
  [--alpha]       sheet berlatar transparan (bukan hijau)
  [--boxed]       sheet hijau dengan kotak & nomor sel abu-abu: garis kotak dan nomor dibuang
  [--spec]        perbaiki ke spec: outline #2B1E2F, sepatu putih (pose)
  [--tight]       simpan rapat tanpa bingkai 48x64 (aksesori, ekspresi)
Tanpa --write hanya membuat pratinjau bernomor; file ditulis setelah pratinjau dicek.
Sel dideteksi dari komponen tersambung non-hijau (bukan tebakan grid), lalu diperkecil
nearest-neighbor ke tinggi karakter tetap dan palet dikunci (<=32 warna, tanpa dithering).
"""
import os, sys
from collections import deque
from PIL import Image, ImageDraw

FRAME_W, FRAME_H, CHAR_H = 48, 64, 60  # bingkai detail 2x dari grid logis game 24x32

BG = None  # --alpha: latar = piksel transparan (alfa < 128) pada sheet berlatar transparan

def is_key(p):
    r, g, b = p[:3]
    return g > 150 and r < 140 and b < 140 and g - max(r, b) > 60

def alpha_mask(im):
    return bytearray(int(v < 128) for v in im.getchannel('A').tobytes()), im.width

def boxed_mask(im):
    """Latar hijau + garis kotak/pemisah abu-abu tipis (sheet bernomor) dianggap latar."""
    W, H = im.size
    px = im.load()
    key = bytearray(int(is_key(px[x, y])) for y in range(H) for x in range(W))
    k = lambda x, y: 0 <= x < W and 0 <= y < H and key[y * W + x]
    m = bytearray(key)
    for y in range(H):
        for x in range(W):
            if key[y * W + x]:
                continue
            r, g, b = px[x, y][:3]
            if max(r, g, b) - min(r, g, b) < 60 or g > r + 40:  # abu-abu atau tepi kehijauan
                for d in (2, 3):
                    if (k(x - d, y) and k(x + d, y)) or (k(x, y - d) and k(x, y + d)):
                        m[y * W + x] = 1
                        break
    return m, W

def drop_specks(spr, n=10):
    """Buang gumpalan kecil terpisah (nomor sel, sisa garis kotak)."""
    w, h = spr.size
    o = spr.load()
    seen = set()
    for y in range(h):
        for x in range(w):
            if not o[x, y][3] or (x, y) in seen:
                continue
            comp, q = [], deque([(x, y)])
            seen.add((x, y))
            while q:
                a, b = q.popleft(); comp.append((a, b))
                for c, d in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1), (a + 1, b + 1), (a - 1, b - 1), (a + 1, b - 1), (a - 1, b + 1)):
                    if 0 <= c < w and 0 <= d < h and (c, d) not in seen and o[c, d][3]:
                        seen.add((c, d)); q.append((c, d))
            if len(comp) < n:
                for a, b in comp:
                    o[a, b] = (0, 0, 0, 0)
    return spr

def key_at(px, x, y):
    return BG[0][y * BG[1] + x] if BG else is_key(px[x, y])

def components(im, box, cell=4):
    x0, y0, x1, y1 = box
    W, H = (x1 - x0) // cell, (y1 - y0) // cell
    px = im.load()
    occ = [[not key_at(px, x0 + i * cell + cell // 2, y0 + j * cell + cell // 2) for i in range(W)] for j in range(H)]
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
            sx, sy = min(x1 - 1, int(x0 + (x + 0.5) * scale)), min(y1 - 1, int(y0 + (y + 0.5) * scale))
            o[x, y] = (0, 0, 0, 0) if key_at(src, sx, sy) else (*src[sx, sy][:3], 255)
    # buang sisa tepi kehijauan
    for y in range(h):
        for x in range(w):
            r_, g, b, a = o[x, y]
            if a and g > r_ + 15 and g > b + 15:
                if any(not (0 <= x + dx < w and 0 <= y + dy < h) or o[x + dx, y + dy][3] == 0 for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    # tepi terang kehijauan = sisa latar → buang; tepi gelap kehijauan = outline tercampur hijau → buang rona hijaunya
                    o[x, y] = (0, 0, 0, 0) if g > 110 else (r_, max(r_, b), b, 255)
    return quantize(out)

def quantize(out, n=24):
    """Palet <=24 warna (spec §2) + <=6 warna aksen agar warna kecil (pipi, emote) tidak hilang tercampur."""
    alpha = out.getchannel('A')
    q = out.convert('RGB').quantize(n, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGBA')
    q.putalpha(alpha)
    o, p = out.load(), q.load()
    w, h = out.size
    far = [(x, y) for y in range(h) for x in range(w) if o[x, y][3] and sum(abs(o[x, y][i] - p[x, y][i]) for i in range(3)) > 40]
    if far:
        acc = Image.new('RGB', (len(far), 1))
        acc.putdata([o[xy][:3] for xy in far])
        acc = acc.quantize(min(6, len(far)), method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
        for k, xy in enumerate(far):
            p[xy] = (*acc.getpixel((k, 0)), 255)
    return q

OUTLINE = (0x2B, 0x1E, 0x2F, 255)

def spec_fix(spr, feet=True):
    """Sesuaikan ke VISUAL_ASSET_SPEC §2/§5: outline hitam -> #2B1E2F, sepatu -> sneakers putih."""
    o = spr.load()
    w, h = spr.size
    ys = [y for y in range(h) if any(o[x, y][3] for x in range(w))]
    bottom = ys[-1] if ys else 0
    for y in range(h):
        for x in range(w):
            r, g, b, a = o[x, y]
            if not a:
                continue
            if max(r, g, b) < 0x1C:
                o[x, y] = OUTLINE
            elif feet and y > bottom - 5 and abs(r - b) < 40 and not (r > g + 25):
                # sepatu abu-ungu -> putih, gelap-terang tetap mengikuti sumber
                lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255
                v = round(150 + 105 * min(1, lum / 0.7))
                o[x, y] = (v, v, min(255, v + 6), 255)
    return spr

def is_skinish(p):
    r, g, b = p[:3]
    lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255
    return lum > 0.55 and r >= g and r - b > 15 and r - b < 120

def hair_only(spr):
    """Sisakan rambut: buang kulit/pipi/putih mata, lalu hanya massa yang tersambung ke puncak."""
    w, h = spr.size
    o = spr.load()
    for y in range(h):
        for x in range(w):
            p = o[x, y]
            if p[3] and (is_skinish(p) or min(p[:3]) > 200):
                o[x, y] = (0, 0, 0, 0)
    top = next(y for y in range(h) if any(o[x, y][3] for x in range(w)))
    keep, q = set(), deque((x, y) for y in range(top, top + 3) for x in range(w) if o[x, y][3])
    keep.update(q)
    while q:
        x, y = q.popleft()
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and (nx, ny) not in keep and o[nx, ny][3]:
                keep.add((nx, ny)); q.append((nx, ny))
    for y in range(h):
        for x in range(w):
            if (x, y) not in keep:
                o[x, y] = (0, 0, 0, 0)
    return spr.crop(spr.getchannel('A').getbbox())

def head_scale(im, r):
    """Skala agar lebar rambut di kedalaman 12 px = 34 px (seperti kepala sprite base)."""
    x0, y0, x1, y1 = r
    px = im.load()
    for d in range(4, y1 - y0):
        xs = [x for x in range(x0, x1) if not key_at(px, x, y0 + d)]
        # lewati jambul/ujung runcing di puncak: ukur saat rambut sudah selebar kepala
        if xs and max(xs) - min(xs) + 1 >= 0.6 * (x1 - x0) and (max(xs) - min(xs) + 1) / d <= 34 / 12:
            return d / 12
    return (y1 - y0) / 40

def grid_split(rects, n):
    out = []
    for x0, y0, x1, y1 in rects:
        w = (x1 - x0) / n
        out += [(round(x0 + k * w), y0, round(x0 + (k + 1) * w), y1) for k in range(n)]
    return out

def main():
    sheet, box, prefix = sys.argv[1], tuple(map(int, sys.argv[2].split(','))), sys.argv[3]
    args = sys.argv[4:]
    im = Image.open(sheet).convert('RGBA')
    global BG
    if '--alpha' in args:
        BG = alpha_mask(im)
    if '--boxed' in args:
        BG = boxed_mask(im)
    rects = components(im, box)
    if '--grid' in args:
        rects = grid_split(rects, int(args[args.index('--grid') + 1]))
    tallest = max(r[3] - r[1] for r in rects)
    scale = float(args[args.index('--scale') + 1]) if '--scale' in args else tallest / CHAR_H
    if '--preview' in args:
        pv = im.convert('RGB'); d = ImageDraw.Draw(pv)
        for k, r in enumerate(rects):
            d.rectangle(r, outline=(255, 0, 255)); d.text((r[0] + 2, r[1] + 2), str(k + 1), fill=(255, 0, 255))
        pv.crop(box).save(args[args.index('--preview') + 1])
    print(f'{len(rects)} sel, skala 1/{scale:.2f}')
    if '--write' in args:
        out = args[args.index('--write') + 1]
        os.makedirs(out, exist_ok=True)
        for k, r in enumerate(rects):
            path = os.path.join(out, f'{prefix}-{k + 1:02d}.png')
            if os.path.exists(path) and '--force' not in args:
                print('lewati (sudah ada):', path); continue
            if '--hair' in args:
                hair_only(cut(im, r, head_scale(im, r))).save(path)
                continue
            spr = cut(im, r, scale)
            if '--boxed' in args:
                drop_specks(spr)
            if '--spec' in args:
                spec_fix(spr, feet='--tight' not in args)
            if '--tight' in args:
                spr.crop(spr.getchannel('A').getbbox()).save(path)
                continue
            frame = Image.new('RGBA', (FRAME_W, FRAME_H))
            frame.paste(spr, ((FRAME_W - spr.width) // 2, FRAME_H - 1 - spr.height), spr)  # kaki di baseline bawah
            frame.save(path)
        print('ditulis ke', out)

if __name__ == '__main__':
    main()
