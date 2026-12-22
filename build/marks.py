# Turns the flat platform marks into pieces of liquid metal, lit like the app's Z. Called by marks.mjs. Needs numpy, scipy and Pillow.
import sys, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import splu
src, out = sys.argv[1:3]; S = 960
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def inflate(m):
    idx = -np.ones(m.shape, int); idx[m] = np.arange(m.sum()); n = m.sum(); yy, xx = np.nonzero(m); rows, cols, val = [np.arange(n)], [np.arange(n)], [np.full(n, 4.)]
    for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)):
        j = idx[yy + dy, xx + dx]; k = j >= 0; rows.append(np.arange(n)[k]); cols.append(j[k]); val.append(np.full(k.sum(), -1.))
    A = coo_matrix((np.concatenate(val), (np.concatenate(rows), np.concatenate(cols))), shape=(n, n)).tocsc(); u = np.zeros(m.shape); u[m] = splu(A, permc_spec='MMD_AT_PLUS_A').solve(np.ones(n)); return u
def light(rx, ry, rz, o):
    el = np.arcsin(np.clip(ry, -1, 1)); az = np.arctan2(rx, rz + 1e-6)
    h = el - .10 * np.sin(az * 1.7 + .5) + o.get('h', -.10)
    xs = [-1.6, -1.05, -.62, -.3, -.12, -.035, 0, .05, .16, .34, .6, 1.0, 1.6]; ys = [.60, .78, .66, .44, .25, .10, .04, .36, .66, .82, .93, 1.0, 1.0]
    v = np.interp(h, xs, ys)
    v *= 1 - .22 * smooth(.25, .0, np.abs(az - 1.0)) * smooth(-.1, -.4, h) # a darker wall on the right
    def box(a0, a1, e0, e1, s=.02): return smooth(a0 - s, a0 + s, az) * smooth(a1 + s, a1 - s, az) * smooth(e0 - s, e0 + s, el) * smooth(e1 + s, e1 - s, el)
    for b in o.get('box', [(-1.02, -.84, -.62, .42), (.5, .62, -.5, .12), (-.42, .5, -.66, -.58)]): v = np.maximum(v, box(*b) * .99)
    return v
O = {'yt': dict(a=1.0), 'tt': dict(a=1.15), 'ig': dict(a=1.3), 'sc': dict(a=1.0), 'tw': dict(a=1.3), 'x': dict(a=1.35)}
for k, o in O.items():
    g = np.asarray(Image.open(f'{src}/{k}.png').convert('L'), float) / 255; g = np.pad(g, 0); m = g > .5; m[[0, -1]] = m[:, [0, -1]] = False
    u = inflate(m); H = 2 * np.sqrt(u) * .62 * o['a']; H = nd.gaussian_filter(H, 2.2)
    gy, gx = np.gradient(H); nx, ny, nz = -gx, gy, np.ones_like(H); l = np.sqrt(nx**2 + ny**2 + nz**2); nx, ny, nz = nx / l, ny / l, nz / l
    # lean it a little, so that the light does not fall straight on
    p, y = .07, -.09; ny, nz = ny * np.cos(p) + nz * np.sin(p), -ny * np.sin(p) + nz * np.cos(p); nx, nz = nx * np.cos(y) + nz * np.sin(y), -nx * np.sin(y) + nz * np.cos(y)
    rx, ry, rz = 2 * nz * nx, 2 * nz * ny, 2 * nz * nz - 1; v = light(rx, ry, rz, o); v *= 1 - .55 * smooth(.42, .04, nz); v = np.where(m, v, 0); f = nd.gaussian_filter(m.astype(float), 1); v = np.where(m, v, nd.gaussian_filter(v, 1.5) / np.maximum(nd.gaussian_filter(m.astype(float), 1.5), 1e-3))
    a = Image.fromarray((np.clip(g, 0, 1) * 255).astype('uint8')); c = Image.fromarray((np.clip(v, 0, 1) * 255).astype('uint8')); tint = Image.merge('RGB', [c, c, c.point(lambda x: min(255, int(x * 1.008 + 1)))])
    mark = Image.merge('RGBA', [*tint.split(), a]); sh = Image.new('RGBA', (S, S), (0, 0, 0, 0)); s = Image.new('L', (S, S)); s.paste(a, (0, 26)); s = s.filter(ImageFilter.GaussianBlur(26)).point(lambda x: int(x * .30)); e = a.filter(ImageFilter.GaussianBlur(2)).point(lambda x: int(x * .5)); sh.putalpha(Image.fromarray(np.maximum(np.asarray(s), np.asarray(e))))
    sh.alpha_composite(mark); im = sh.resize((480, 480), Image.LANCZOS); im.save(f'{out}/m-{k}.webp', quality=90, method=6)
