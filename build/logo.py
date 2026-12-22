"""Das Zeichen der Zentrale: ein Z aus einem Guss, wie flüssiges Chrom.

Braucht Blender als Python-Paket (pip install bpy), scikit-image, scipy und Pillow.
  python build/logo.py <ausgabe.png> [--size 1024] [--yaw 0] [--pitch 0] [--samples 96] [--zoom 1]
  python build/logo.py <ordner> --turn 90 [--start -10] [--span 360]     eine Bildfolge
"""
import argparse, math, os, sys
import bpy
import numpy as np
from mathutils import Vector
from PIL import Image
from scipy import ndimage, sparse
from scipy.sparse.linalg import spsolve
from skimage import measure
from skimage.draw import polygon

ap = argparse.ArgumentParser()
ap.add_argument('out'); ap.add_argument('--size', type=int, default=1024); ap.add_argument('--samples', type=int, default=96)
ap.add_argument('--yaw', type=float, default=0); ap.add_argument('--pitch', type=float, default=0)
ap.add_argument('--turn', type=int, default=0); ap.add_argument('--span', type=float, default=360); ap.add_argument('--start', type=float, default=0); ap.add_argument('--only', default='')
ap.add_argument('--zoom', type=float, default=1)
a = ap.parse_args()

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene


def node_mat(name, build):
    m = bpy.data.materials.new(name); m.use_nodes = True
    t = m.node_tree; t.nodes.clear(); out = t.nodes.new('ShaderNodeOutputMaterial'); build(t, out); return m


def chrome(t, out):
    b = t.nodes.new('ShaderNodeBsdfPrincipled')
    b.inputs['Base Color'].default_value = (.93, .935, .95, 1); b.inputs['Metallic'].default_value = 1; b.inputs['Roughness'].default_value = .035
    t.links.new(b.outputs[0], out.inputs['Surface'])


def light_mat(power):
    def build(t, out):
        e = t.nodes.new('ShaderNodeEmission'); e.inputs['Strength'].default_value = power; t.links.new(e.outputs[0], out.inputs['Surface'])
    return node_mat(f'light{power}', build)


def form():
    """Ein Z aus einem Guss: erst der Umriss, dann wölbt er sich wie eine Haut unter Druck (Poisson-Gleichung).

    Die freien Enden sind im Winkel der Diagonale geschnitten, die Kerben sind zugelaufen wie bei flüssigem Metall.
    Die Fläche ist y² = K * u(x, z). Sie ist überall glatt, auch am Rand, und ihre Normalen sind genau bekannt.
    """
    W, H, T = 1.0, .95, .43            # halbe Breite, halbe Höhe, Stärke der Balken
    A, B = .42, .71                    # wo die Diagonale an den Ecken ansetzt
    R, WEB = .042, .22                 # Radius der Kanten aussen, Radius der Kerben innen
    K, WAVE = .74, .16                 # Wölbung, und wie weit die Spitzen nach vorn und hinten kommen
    st = .006; xs, zs = np.arange(-1.35, 1.35, st), np.arange(-1.3, 1.3, st); edt = ndimage.distance_transform_edt; soft = ndimage.gaussian_filter
    q = T * (2 * W - B) / (2 * H - T - A)
    half = [(-W + q, H), (W, H), (W, H - A), (-W + B, -H + T), (W, -H + T)]; pts = half + [(-x, -z) for x, z in half]
    m = np.zeros((len(xs), len(zs)), bool); m[polygon([(p[0] - xs[0]) / st for p in pts], [(p[1] - zs[0]) / st for p in pts], m.shape)] = True
    m = edt(edt(~m) * st < WEB) * st > WEB                                    # Kerben schliessen
    core = edt(m) * st > R; sd = soft(np.where(core, -R - edt(core) * st, edt(~core) * st - R), 2.2); m = sd < 0   # Kanten runden
    at_, n = np.argwhere(m), int(m.sum()); idx = np.full(m.shape, -1); idx[m] = np.arange(n); rows, cols = [], []
    for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        to = idx[at_[:, 0] + dx, at_[:, 1] + dz]; ok = to >= 0; rows.append(np.arange(n)[ok]); cols.append(to[ok])
    lap = sparse.identity(n) * 4 - sparse.csr_matrix((np.ones(sum(map(len, rows))), (np.concatenate(rows), np.concatenate(cols))), (n, n))
    u = np.zeros(m.shape); u[m] = spsolve(lap.tocsc(), np.full(n, 4 * st * st)); u /= 1 + u / 9
    gx, gz = np.gradient(soft(u, 1), st); rim = np.hypot(gx, gz)[(sd < 0) & (sd > -.02)].mean(); u = soft(np.where(m, u, -rim * sd), 1.2)   # aussen glatt ins Negative
    ys = np.arange(-1, 1.007, .014) * (math.sqrt(u.max() * K) + .05); dy = ys[1] - ys[0]
    v, tri, _, _ = measure.marching_cubes((ys[None, :, None] ** 2 - K * u[::2, None, ::2]).astype(np.float32), 0, spacing=(2 * st, dy, 2 * st)); v = v + (xs[0], ys[0], zs[0])
    du = [soft(g, 1) for g in np.gradient(u, st)]; look = lambda f: ndimage.map_coordinates(f, [(v[:, 0] - xs[0]) / st, (v[:, 2] - zs[0]) / st], order=3, mode='nearest')
    slope = lambda: np.stack([-K * look(du[0]), 2 * v[:, 1], -K * look(du[1])], 1)
    for _ in range(3): g = slope(); v = v - ((v[:, 1] ** 2 - K * look(u)) / np.maximum((g * g).sum(1), 1e-3))[:, None] * g   # auf die genaue Fläche ziehen
    no = slope(); lift = lambda x, z: -WAVE * 1.6 * (np.clip(1 - x * np.sign(z), 0, 2) / 2) ** 2 * np.clip(z / H, -1, 1); e = 1e-3
    lx = (lift(v[:, 0] + e, v[:, 2]) - lift(v[:, 0] - e, v[:, 2])) / (2 * e); lz = (lift(v[:, 0], v[:, 2] + e) - lift(v[:, 0], v[:, 2] - e)) / (2 * e)
    no = np.stack([no[:, 0] - lx * no[:, 1], no[:, 1], no[:, 2] - lz * no[:, 1]], 1); no /= np.maximum(np.linalg.norm(no, axis=1, keepdims=True), 1e-9); v[:, 1] += lift(v[:, 0], v[:, 2])
    me = bpy.data.meshes.new('z'); me.from_pydata(v.tolist(), [], tri.tolist()); me.update(); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.normals_split_custom_set_from_vertices(no.tolist())
    o = bpy.data.objects.new('z', me); sc.collection.objects.link(o); o.data.materials.append(node_mat('chrom', chrome)); return o


parts = [form()]
root = bpy.data.objects.new('dreh', None); sc.collection.objects.link(root)
for p in parts: p.parent = root


def softbox(loc, size, power, target=(0, 0, 0)):
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc); o = bpy.context.object
    o.scale = (size[0], size[1], 1); o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    o.data.materials.append(light_mat(power)); o.visible_camera = False; return o


# schwarzes Studio mit hellen Lichtwannen, die sich im Metall spiegeln
softbox((0, -3, 7), (9, 3.4), 4.2); softbox((-8, -3, 1.5), (2.4, 8), 5); softbox((8, -1, .5), (1.6, 8), 4); softbox((0, 6, 3), (10, 2), 4)
softbox((-2.5, -11, 4.2), (5, 1.6), 2.6); softbox((0, -2, -7), (7, 1.6), 1.2)


def studio():
    """Der Raum, den das Metall spiegelt: oben hell, ein harter Horizont, unten dunkel mit Bodenlicht."""
    w = bpy.data.worlds.new('studio'); sc.world = w; w.use_nodes = True; t = w.node_tree; t.nodes.clear()
    co, sep, ramp, bg, out = (t.nodes.new('ShaderNode' + n) for n in ('TexCoord', 'SeparateXYZ', 'ValToRGB', 'Background', 'OutputWorld'))
    mr = t.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = -1
    t.links.new(co.outputs['Generated'], sep.inputs[0]); t.links.new(sep.outputs['Z'], mr.inputs['Value']); t.links.new(mr.outputs[0], ramp.inputs[0]); t.links.new(ramp.outputs[0], bg.inputs[0]); t.links.new(bg.outputs[0], out.inputs[0])
    stops = [(0, .5), (.18, .20), (.36, .03), (.485, .005), (.505, .95), (.57, .6), (.71, .15), (.81, .5), (1, 2.3)]
    el = ramp.color_ramp.elements
    while len(el) < len(stops): el.new(.5)
    for q, (pos, v) in zip(el, stops): q.position = pos; q.color = (v, v, v * 1.02, 1)


studio()

cam = bpy.data.objects.new('kamera', bpy.data.cameras.new('kamera')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.lens = 85; cam.location = (0, -7.6 / a.zoom, 0); cam.rotation_euler = (math.pi / 2, 0, 0)

r = sc.render; r.engine = 'CYCLES'; cy = sc.cycles; cy.samples = a.samples; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .02
cy.use_denoising = True; cy.max_bounces = 8; cy.glossy_bounces = 8; r.film_transparent = True
r.resolution_x = r.resolution_y = a.size; r.resolution_percentage = 100; r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_mode = 'RGBA'; r.image_settings.color_depth = '32'; r.use_persistent_data = True
sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'


def shot(path, yaw, pitch):
    root.rotation_euler = (math.radians(pitch), 0, math.radians(yaw)); raw = path + '.exr'; r.filepath = raw; bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(raw); im.colorspace_settings.name = 'Non-Color'; px = np.empty(a.size * a.size * 4, np.float32); im.pixels.foreach_get(px); bpy.data.images.remove(im); os.remove(raw)
    px = px.reshape(a.size, a.size, 4)[::-1]; c = np.clip(px[..., :3], 0, None); al = np.clip(px[..., 3:], 0, 1)
    c = np.where(c > .7, .7 + .3 * (1 - np.exp(-(c - .7) / .55)), c)                      # weiche Schulter statt harter Kante im Licht
    c = np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)
    al = np.maximum(al, c.max(-1, keepdims=True)); c = np.where(al > 0, c / np.maximum(al, 1e-5), 0)
    Image.fromarray((np.concatenate([c, al], -1).clip(0, 1) * 255 + .5).astype(np.uint8), 'RGBA').save(path)


if a.turn:
    os.makedirs(a.out, exist_ok=True); lo, hi = ([int(x) for x in a.only.split('-')] if a.only else (0, a.turn))
    for k in range(lo, hi):
        yaw = a.start + (360 * k / a.turn if a.span == 360 else a.span * k / (a.turn - 1))
        shot(os.path.join(a.out, f'{k:03d}.png'), yaw, a.pitch)
else: shot(os.path.abspath(a.out), a.yaw, a.pitch)
