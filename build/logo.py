"""Das Zeichen der Zentrale: ein Z aus zwei Chromstäben und einem Riegel aus Glas.

Braucht Blender als Python-Paket (pip install bpy) und Pillow.
  python build/logo.py <ausgabe.png> [--size 1024] [--yaw 0] [--pitch 0] [--samples 96] [--zoom 1]
  python build/logo.py <ordner> --turn 90 [--start -10] [--span 360]     eine Bildfolge
"""
import argparse, math, os, sys
import bpy
import numpy as np
from mathutils import Matrix, Vector
from PIL import Image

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


def glass(t, out):
    b = t.nodes.new('ShaderNodeBsdfPrincipled')
    b.inputs['Base Color'].default_value = (.97, .985, 1, 1); b.inputs['Roughness'].default_value = 0; b.inputs['IOR'].default_value = 1.5
    b.inputs['Transmission Weight'].default_value = 1
    t.links.new(b.outputs[0], out.inputs['Surface'])


def light_mat(power):
    def build(t, out):
        e = t.nodes.new('ShaderNodeEmission'); e.inputs['Strength'].default_value = power; t.links.new(e.outputs[0], out.inputs['Surface'])
    return node_mat(f'light{power}', build)


def rounded(points, radius, seg=14):
    """Ecken eines Vielecks abrunden; radius je Ecke."""
    n, res = len(points), []
    for k, p in enumerate(points):
        p = Vector(p); a_, b_ = Vector(points[k - 1]) - p, Vector(points[(k + 1) % n]) - p
        r = radius[k] if isinstance(radius, (list, tuple)) else radius
        ang = a_.angle(b_); d = min(r / math.tan(ang / 2), a_.length * .499, b_.length * .499); r = d * math.tan(ang / 2)
        mid = p + (a_.normalized() + b_.normalized()).normalized() * (r / math.sin(ang / 2))
        s, e = p + a_.normalized() * d - mid, p + b_.normalized() * d - mid
        turn = s.angle_signed(e)
        for q in range(seg + 1):
            v = s.copy(); v.rotate(Matrix.Rotation(-turn * q / seg, 2)); res.append(mid + v)
    return res


def solid(name, pts, depth, bevel, mat, y=0):
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'
    c.extrude = depth / 2 - bevel; c.bevel_depth = bevel; c.bevel_resolution = 10; c.offset = -bevel
    s = c.splines.new('POLY'); s.points.add(len(pts) - 1); s.use_cyclic_u = True
    for q, p in zip(s.points, pts): q.co = (p[0], p[1], 0, 1)
    o = bpy.data.objects.new(name, c); sc.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.convert(target='MESH'); o = bpy.context.object
    for f in o.data.polygons: f.use_smooth = True
    md = o.modifiers.new('weld', 'WELD'); md.merge_threshold = .0004
    e = o.modifiers.new('edge', 'EDGE_SPLIT'); e.split_angle = math.radians(40)
    o.data.materials.clear(); o.data.materials.append(mat)
    o.rotation_euler = (math.pi / 2, 0, 0); o.location.y = y; o.select_set(False)
    return o


CH, GL = node_mat('chrome', chrome), node_mat('glass', glass)
W, H, T = 1.04, 1.0, .48          # halbe Breite, halbe Höhe, Stärke der Stäbe
bar = lambda top: [(-W, H if top else -H + T), (W, H if top else -H + T), (W, H - T if top else -H), (-W, H - T if top else -H)]
parts = [solid('oben', rounded(bar(True)[::-1], .24), .5, .2, CH, y=.12), solid('unten', rounded(bar(False)[::-1], .24), .5, .2, CH, y=.12)]
D = .285                         # halbe Breite des Glasriegels
dia = Vector((W - .24, H - .24)); n = Vector((-dia.y, dia.x)).normalized() * D; e = dia.normalized() * (dia.length + D)
parts.append(solid('glas', rounded([e + n, e - n, -e - n, -e + n][::-1], D, 24), .42, .19, GL, y=-.38))

root = bpy.data.objects.new('dreh', None); sc.collection.objects.link(root)
for p in parts: p.parent = root


def softbox(loc, size, power, target=(0, 0, 0)):
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc); o = bpy.context.object
    o.scale = (size[0], size[1], 1); o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    o.data.materials.append(light_mat(power)); o.visible_camera = False; return o


# schwarzes Studio mit hellen Lichtwannen, die sich im Metall spiegeln
softbox((0, -2.2, 7), (7, 2.2), 5); softbox((-7, -3.5, 1.2), (1.1, 7), 6); softbox((7, -2.5, 0), (1.5, 7), 3)
softbox((2.6, -9, 4.6), (4.2, .5), 5); softbox((-3.4, -10, 1.5), (2.2, 5.5), 2.4); sheen = softbox((-.75, -13, .75), (1.5, 9), 9); sheen.rotation_euler.rotate_axis('Z', math.radians(-52)); softbox((-3, -9, -3.4), (4, .6), 2); softbox((0, 5, 2.5), (9, 1.6), 5); softbox((0, -1, -7), (6, 1.2), 1.6)


def studio():
    """Der Raum, den das Metall spiegelt: oben hell, ein harter Horizont, unten dunkel mit Bodenlicht."""
    w = bpy.data.worlds.new('studio'); sc.world = w; w.use_nodes = True; t = w.node_tree; t.nodes.clear()
    co, sep, ramp, bg, out = (t.nodes.new('ShaderNode' + n) for n in ('TexCoord', 'SeparateXYZ', 'ValToRGB', 'Background', 'OutputWorld'))
    mr = t.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = -1
    t.links.new(co.outputs['Generated'], sep.inputs[0]); t.links.new(sep.outputs['Z'], mr.inputs['Value']); t.links.new(mr.outputs[0], ramp.inputs[0]); t.links.new(ramp.outputs[0], bg.inputs[0]); t.links.new(bg.outputs[0], out.inputs[0])
    stops = [(0, .55), (.16, .2), (.36, .02), (.485, .003), (.505, .95), (.58, .5), (.72, .16), (.80, .5), (1, 2.2)]
    el = ramp.color_ramp.elements
    while len(el) < len(stops): el.new(.5)
    for q, (pos, v) in zip(el, stops): q.position = pos; q.color = (v, v, v * 1.02, 1)


studio()

cam = bpy.data.objects.new('kamera', bpy.data.cameras.new('kamera')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.lens = 85; cam.location = (0, -7.6 / a.zoom, 0); cam.rotation_euler = (math.pi / 2, 0, 0)

r = sc.render; r.engine = 'CYCLES'; cy = sc.cycles; cy.samples = a.samples; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .02
cy.use_denoising = True; cy.max_bounces = 14; cy.transmission_bounces = 12; cy.glossy_bounces = 8; cy.transparent_max_bounces = 12; cy.caustics_refractive = True; cy.caustics_reflective = True
cy.film_transparent_glass = True; r.film_transparent = True
r.resolution_x = r.resolution_y = a.size; r.resolution_percentage = 100; r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_mode = 'RGBA'; r.image_settings.color_depth = '32'; r.use_persistent_data = True
sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'


def shot(path, yaw, pitch):
    root.rotation_euler = (math.radians(pitch), 0, math.radians(yaw)); raw = path + '.exr'; r.filepath = raw; bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(raw); im.colorspace_settings.name = 'Non-Color'; px = np.empty(a.size * a.size * 4, np.float32); im.pixels.foreach_get(px); bpy.data.images.remove(im); os.remove(raw)
    px = px.reshape(a.size, a.size, 4)[::-1]; c = np.clip(px[..., :3], 0, None); al = np.clip(px[..., 3:], 0, 1)
    c = np.where(c > .7, .7 + .3 * (1 - np.exp(-(c - .7) / .55)), c)                      # weiche Schulter statt harter Kante im Licht
    c = np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)
    al = np.maximum(al, c.max(-1, keepdims=True)); c = np.where(al > 0, c / np.maximum(al, 1e-5), 0)  # Glanz auf dem Glas bleibt auch ohne Grund dahinter hell
    Image.fromarray((np.concatenate([c, al], -1).clip(0, 1) * 255 + .5).astype(np.uint8), 'RGBA').save(path)


if a.turn:
    os.makedirs(a.out, exist_ok=True); lo, hi = ([int(x) for x in a.only.split('-')] if a.only else (0, a.turn))
    for k in range(lo, hi):
        yaw = a.start + (360 * k / a.turn if a.span == 360 else a.span * k / (a.turn - 1))
        shot(os.path.join(a.out, f'{k:03d}.png'), yaw, a.pitch)
else: shot(os.path.abspath(a.out), a.yaw, a.pitch)
