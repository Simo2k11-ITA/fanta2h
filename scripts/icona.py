"""Icone dell'app da scripts/icona-sorgente.jpg (icona con angoli arrotondati su fondo bianco).
iOS arrotonda da solo gli angoli: qui si toglie il bordo bianco e si riempie il quadrato
con lo stesso sfondo scuro sfumato. Uso: python3 scripts/icona.py"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

QUI = Path(__file__).parent
OUT = QUI.parent / 'public' / 'icons'
S = 1024

src = Image.open(QUI / 'icona-sorgente.jpg').convert('RGB').resize((S, S), Image.LANCZOS)

# sfondo: sfumatura verticale da grigio scurissimo (alto) a nero (basso), come nell'originale
sfondo = Image.new('RGB', (1, 256))
for y in range(256):
    v = round(29.5 * (1 - y / 255))
    sfondo.putpixel((0, y), (v, v, v))
sfondo = sfondo.resize((S, S), Image.BICUBIC)

# maschera: l'interno dell'icona originale, senza bordo grigio né angoli bianchi
k = S / 708
mask = Image.new('L', (S, S), 0)
ImageDraw.Draw(mask).rounded_rectangle([14 * k, 14 * k, S - 14 * k, S - 14 * k], radius=150 * k, fill=255)
mask = mask.filter(ImageFilter.GaussianBlur(6))

icona = Image.composite(src, sfondo, mask)

def contenuto(scala):
    """Stessa icona col disegno rimpicciolito (per le icone 'maskable' di Android)."""
    n = round(S * scala)
    out = sfondo.copy()
    piccola = icona.resize((n, n), Image.LANCZOS)
    m = mask.resize((n, n), Image.LANCZOS)
    out.paste(piccola, ((S - n) // 2, (S - n) // 2), m)
    return out

OUT.mkdir(parents=True, exist_ok=True)
icona.save(OUT / 'icon-1024.png')
for n in (512, 192, 180, 32):
    icona.resize((n, n), Image.LANCZOS).save(OUT / f'icon-{n}.png')
contenuto(0.8).resize((512, 512), Image.LANCZOS).save(OUT / 'icon-512-maskable.png')
print('icone salvate in', OUT)

# Android (app .apk): icona adattiva (il telefono sceglie la forma: cerchio, goccia, quadrato…).
# Si vede solo il centro (72 dp su 108): il disegno sta in quella zona, lo sfondo sfumato riempie il resto.
RES = QUI.parent / 'android' / 'app' / 'src' / 'main' / 'res'
for cartella, dp in (('mdpi', 1), ('hdpi', 1.5), ('xhdpi', 2), ('xxhdpi', 3), ('xxxhdpi', 4)):
    d = RES / f'mipmap-{cartella}'
    d.mkdir(parents=True, exist_ok=True)
    icona.resize((round(48 * dp),) * 2, Image.LANCZOS).save(d / 'ic_launcher.png')
    contenuto(0.68).resize((round(108 * dp),) * 2, Image.LANCZOS).save(d / 'ic_launcher_foreground.png')
print('icone Android salvate in', RES)
