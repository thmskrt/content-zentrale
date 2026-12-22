"""Packt die 120 Bilder einer Drehung in Bögen für app/img/z und baut die App-Symbole.
  python build/logo_pack.py <ordner mit 000.png bis 119.png> <symbol.png>
"""
import io, os, struct, sys
from multiprocessing import Pool
from PIL import Image, ImageChops, ImageDraw, ImageFilter

src, icon = sys.argv[1], sys.argv[2]
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); out = os.path.join(root, 'app/img/z'); os.makedirs(out, exist_ok=True)
N, PER, BIG, SMALL = 120, 10, 600, 144
frames = [Image.open(os.path.join(src, f'{k:03d}.png')).convert('RGBA') for k in range(N)]


def fit(im, s):  # verkleinern mit vorab multiplizierter Deckung, sonst entstehen dunkle Ränder
    return im if im.width == s else im.convert('RGBa').resize((s, s), Image.LANCZOS).convert('RGBA')


def pack(g):
    sheet = Image.new('RGBA', (5 * BIG, 2 * BIG))
    for n in range(PER): sheet.paste(fit(frames[g * PER + n], BIG), (n % 5 * BIG, n // 5 * BIG))
    sheet.save(os.path.join(out, f'g{g}.webp'), quality=70, alpha_quality=70, method=4)


with Pool() as pool: pool.map(pack, range(N // PER))
sheet = Image.new('RGBA', (12 * SMALL, 10 * SMALL))
for k, f in enumerate(frames): sheet.paste(fit(f, SMALL), (k % 12 * SMALL, k // 12 * SMALL))
sheet.save(os.path.join(out, 'k.webp'), quality=76, alpha_quality=80, method=4)

# ---------- Symbole ----------
S = 1024
ground = Image.new('L', (1, S))
for y in range(S): ground.putpixel((0, y), max(0, int(46 * (1 - y / (S * .62)) ** 1.6)) if y < S * .62 else 0)
ground = ground.resize((S, S)); tile = Image.merge('RGBA', (ground, ground, ground.point(lambda v: min(255, int(v * 1.05))), Image.new('L', (S, S), 255)))
z = Image.open(icon).convert('RGBA'); w = int(S * .9); z = fit(z, w)
glow = z.convert('L'); glow = ImageChops.multiply(glow, z.getchannel('A')).resize((S // 8, S // 8)).filter(ImageFilter.GaussianBlur(9)).resize((S, S)).point(lambda v: int(v * .16))
tile = Image.merge('RGBA', [ImageChops.add(c, glow) for c in tile.split()[:3]] + [tile.getchannel('A')]); tile.alpha_composite(z, ((S - w) // 2, (S - w) // 2))
full = tile.convert('RGB')
for s in (180, 192, 512): full.resize((s, s), Image.LANCZOS).save(os.path.join(root, f'phone/icon-{s}.png'))

# Mac: Apples Raster, die Kachel ist 824 von 1024 breit, darunter ein weicher Schatten
A, R, K = 824, 186, 4
mask = Image.new('L', (A * K, A * K)); ImageDraw.Draw(mask).rounded_rectangle((0, 0, A * K - 1, A * K - 1), R * K, fill=255); mask = mask.resize((A, A), Image.LANCZOS)
inner = Image.new('L', (A * K, A * K)); ImageDraw.Draw(inner).rounded_rectangle((K * 3, K * 3, A * K - 1 - K * 3, A * K - 1 - K * 3), (R - 3) * K, fill=255); rim = ImageChops.subtract(mask, inner.resize((A, A), Image.LANCZOS))
fade = Image.new('L', (1, A));
for y in range(A): fade.putpixel((0, y), int(150 - 118 * min(1, y / (A * .5))))
rim = ImageChops.multiply(rim, fade.resize((A, A)))
face = full.resize((A, A), Image.LANCZOS).convert('RGBA'); face.alpha_composite(Image.merge('RGBA', [Image.new('L', (A, A), 255)] * 3 + [rim])); face.putalpha(mask)
mac = Image.new('RGBA', (S, S)); shade = Image.new('L', (S, S)); shade.paste(mask, (100, 112)); shade = shade.filter(ImageFilter.GaussianBlur(14)).point(lambda v: int(v * .34))
mac.putalpha(shade); mac.alpha_composite(face, (100, 100))


def png(s):
    b = io.BytesIO(); (mac if s == S else fit(mac, s)).save(b, 'PNG', optimize=True); return b.getvalue()


parts = b''
for t, s in [('icp4', 16), ('icp5', 32), ('ic11', 32), ('ic12', 64), ('ic07', 128), ('ic13', 256), ('ic08', 256), ('ic14', 512), ('ic09', 512), ('ic10', 1024)]:
    d = png(s); parts += t.encode() + struct.pack('>I', len(d) + 8) + d
open(os.path.join(root, 'build/icon.icns'), 'wb').write(b'icns' + struct.pack('>I', len(parts) + 8) + parts)
open(os.path.join(root, 'build/icon.png'), 'wb').write(png(512)); open(os.path.join(root, 'app/img/icon.png'), 'wb').write(png(512))
print('fertig', sum(os.path.getsize(os.path.join(out, f)) for f in os.listdir(out)) // 1024, 'KB')
