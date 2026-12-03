"""Disegna l'icona di Fanta2H (stile Liquid Glass) in tutte le misure.
Uso: python3 scripts/icona.py  → public/icons/*.png"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops

S = 1024
OUT = Path(__file__).resolve().parent.parent / 'public' / 'icons'
FONT = '/System/Library/Fonts/SFNSRounded.ttf'


def gradiente(w, h, c1, c2):
    g = Image.new('RGB', (w, h))
    px = g.load()
    for y in range(h):
        for x in range(w):
            t = (x * 0.45 + y * 0.55) / (w * 0.45 + h * 0.55)
            px[x, y] = tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3))
    return g


def macchia(img, xy, r, colore, alpha):
    lay = Image.new('RGBA', img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(lay)
    x, y = xy
    d.ellipse([x - r, y - r, x + r, y + r], fill=colore + (alpha,))
    lay = lay.filter(ImageFilter.GaussianBlur(r * 0.55))
    img.alpha_composite(lay)


def disegna(sfondo_pieno=True, scala_contenuto=1.0):
    base = gradiente(256, 256, (20, 110, 255), (120, 60, 245)).resize((S, S), Image.BICUBIC).convert('RGBA')
    macchia(base, (170, 140), 300, (90, 220, 255), 200)
    macchia(base, (900, 900), 340, (255, 70, 150), 190)
    macchia(base, (880, 160), 220, (170, 120, 255), 120)

    k = scala_contenuto
    # lastra di vetro
    m = int(S * (1 - 0.64 * k) / 2)
    box = [m, m, S - m, S - m]
    raggio = int(150 * k)
    maschera = Image.new('L', (S, S), 0)
    ImageDraw.Draw(maschera).rounded_rectangle(box, raggio, fill=255)

    # ombra morbida sotto il vetro
    ombra = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(ombra).rounded_rectangle([box[0], box[1] + 30, box[2], box[3] + 30], raggio, fill=(20, 10, 80, 110))
    base.alpha_composite(ombra.filter(ImageFilter.GaussianBlur(40)))

    # vetro: sfondo sfocato e schiarito
    sfocato = base.filter(ImageFilter.GaussianBlur(45))
    bianco = Image.new('RGBA', (S, S), (255, 255, 255, 70))
    sfocato.alpha_composite(bianco)
    # riflesso: più chiaro in alto a sinistra
    luce = Image.new('L', (S, S), 0)
    ld = ImageDraw.Draw(luce)
    for i in range(S):
        ld.line([(0, i), (S, i)], fill=int(max(0, 90 - i * 0.12)))
    sfocato.alpha_composite(Image.merge('RGBA', (Image.new('L', (S, S), 255),) * 3 + (luce,)))
    base.paste(sfocato, (0, 0), maschera)

    # bordo luminoso (più forte in alto)
    bordo = Image.new('L', (S, S), 0)
    ImageDraw.Draw(bordo).rounded_rectangle(box, raggio, outline=255, width=int(7 * k) or 2)
    sfum = Image.new('L', (S, S), 0)
    sd = ImageDraw.Draw(sfum)
    for y in range(S):
        sd.line([(0, y), (S, y)], fill=int(255 - 170 * (y - box[1]) / max(1, box[3] - box[1])) if box[1] <= y <= box[3] else 0)
    bordo = ImageChops.multiply(bordo, sfum)
    base.alpha_composite(Image.merge('RGBA', (Image.new('L', (S, S), 255),) * 3 + (bordo,)))

    # testo "2H"
    font = ImageFont.truetype(FONT, int(330 * k))
    font.set_variation_by_name('Heavy')
    testo = '2H'
    d = ImageDraw.Draw(base)
    l, t, r, b = d.textbbox((0, 0), testo, font=font)
    x = (S - (r - l)) / 2 - l
    y = (S - (b - t)) / 2 - t + 18 * k
    ombra_t = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(ombra_t).text((x, y + 14 * k), testo, font=font, fill=(30, 20, 120, 120))
    base.alpha_composite(ombra_t.filter(ImageFilter.GaussianBlur(14)))
    d.text((x, y), testo, font=font, fill=(255, 255, 255, 255))

    # stellina dorata in alto a destra della lastra
    import math
    cx, cy, R = box[2] - 120 * k, box[1] + 112 * k, 58 * k
    punti = []
    for i in range(10):
        a = -math.pi / 2 + i * math.pi / 5
        rr = R if i % 2 == 0 else R * 0.45
        punti.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    stella = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    sd = ImageDraw.Draw(stella)
    sd.polygon(punti, fill=(255, 204, 0, 255))
    alone = stella.filter(ImageFilter.GaussianBlur(18))
    base.alpha_composite(alone)
    base.alpha_composite(stella)
    return base.convert('RGB')


OUT.mkdir(parents=True, exist_ok=True)
icona = disegna()
icona.save(OUT / 'icon-1024.png')
for n in (512, 192, 180, 32):
    icona.resize((n, n), Image.LANCZOS).save(OUT / f'icon-{n}.png')
disegna(scala_contenuto=0.8).resize((512, 512), Image.LANCZOS).save(OUT / 'icon-512-maskable.png')
print('ok', sorted(p.name for p in OUT.iterdir()))
