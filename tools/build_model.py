# Blender (headless): r5 STL (print layout) -> assembled, named, materialed GLB + preview render.
import bpy, bmesh, json, os, sys, math
from mathutils import Vector, Matrix
ROOT = 'C:/dev/PLANETES_Website'
L = json.load(open(ROOT + '/tools/layout_r5.json', encoding='utf-8')); P = L['P']
bpy.ops.wm.read_factory_settings(use_empty=True)
S = 0.001  # mm -> m

def mat(name, rgb, rough=0.6, metal=0.0, emit=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 3.0
    return m
M = {
 'shell': mat('PLA_Black', (0.018, 0.018, 0.02), 0.55),
 'base': mat('PLA_White', (0.82, 0.82, 0.80), 0.55),
 'lid': mat('PLA_White2', (0.78, 0.78, 0.76), 0.55),
 'dial': mat('PLA_Black_Dial', (0.025, 0.025, 0.028), 0.5),
 'gear': mat('PLA_White_Gear', (0.86, 0.86, 0.84), 0.5),
 'servo': mat('Servo_Blue', (0.02, 0.16, 0.55), 0.3),
 'atom': mat('Atom_Body', (0.75, 0.75, 0.76), 0.5),
 'atomled': mat('Atom_Button', (0.9, 0.9, 0.9), 0.3, emit=(1.0, 0.32, 0.30)),
 'batt': mat('Battery_Black', (0.012, 0.012, 0.012), 0.7),
 'needle': mat('Needle_Red', (1.0, 0.32, 0.30), 0.35, emit=(1.0, 0.32, 0.30)),
}

def imp(fname):
    bpy.ops.wm.stl_import(filepath=ROOT + '/_source/stl_r5/' + fname)
    o = bpy.context.selected_objects[0]
    return o

def flat_area(o, at_min=True, tol=0.05):
    me = o.data; zs = [v.co.z for v in me.vertices]; z0 = min(zs) if at_min else max(zs)
    a = 0.0
    for p in me.polygons:
        if abs(p.normal.z) > 0.99 and all(abs(me.vertices[i].co.z - z0) < tol for i in p.vertices): a += p.area
    return a

def bounds(o):
    xs = [v.co.x for v in o.data.vertices]; ys = [v.co.y for v in o.data.vertices]; zs = [v.co.z for v in o.data.vertices]
    return min(xs), max(xs), min(ys), max(ys), min(zs), max(zs)

def place(o, cx, cy, flip, z_lo, z_hi, tx=0.0, ty=0.0):
    """move print-layout mesh so its xy center (cx,cy) -> (tx,ty); optionally flip about X; then z range -> [z_lo,z_hi]"""
    me = o.data
    me.transform(Matrix.Translation((-cx, -cy, 0)))
    if flip: me.transform(Matrix.Rotation(math.pi, 4, 'X'))
    x0, x1, y0, y1, z0, z1 = bounds(o)
    me.transform(Matrix.Translation((tx, ty, z_lo - z0)))
    return z1 - z0, z_hi - z_lo

log = {}
def stl_part(name, fname, matkey, z_lo, z_hi, center=None, target=(0, 0), decide_flip=None):
    o = imp(fname); o.name = name; o.data.name = name
    x0, x1, y0, y1, z0, z1 = bounds(o)
    cx, cy = center(x0, x1, y0, y1) if center else ((x0 + x1) / 2, (y0 + y1) / 2)
    a_lo, a_hi = flat_area(o, True), flat_area(o, False)
    flip = decide_flip(a_lo, a_hi) if decide_flip else False
    h, want = place(o, cx, cy, flip, z_lo, z_hi, *target)
    log[name] = dict(flip=flip, area_bottom=round(a_lo, 1), area_top=round(a_hi, 1), h=round(h, 2), want=round(want, 2))
    o.data.materials.append(M[matkey]); return o

a = L['a']
# Base: floor on bed (as printed)
stl_part('Base', 'Base_SG92R_r5.stl', 'base', 0.0, 18.9)
# Shell: top cover is the big flat face; printed upside-down if the big flat face is on the bed
stl_part('Shell', 'Shell_SG92R_r5.stl', 'shell', L['Ztop'] - 39.6, L['Ztop'], decide_flip=lambda lo, hi: lo > hi)
# Lid (battery lid + ATOM holder): flat lid on bed
stl_part('Lid', 'BatteryLid_SG92R_r5.stl', 'lid', L['Zlb'], L['Zlb'] + 13.7, decide_flip=lambda lo, hi: hi > lo)
# Rotor: dial face up at Zd1, shaft down to journal_bot
stl_part('Rotor', 'Rotor_r5_D60_J4p10.stl', 'dial', L['journal_bot'], L['Zd1'], decide_flip=lambda lo, hi: lo > hi)
# Sector: axis at (a,0); tip radius 15.5, teeth on -X in print -> center x = xmin + tip
tip = P['Module'] * (P['ZSector'] + 2) / 2
stl_part('Sector', 'Sector_r5_Direct_D4p85.stl', 'gear', L['Zg1'] - 6.2 + 3.0 - 3.0 if False else 28.9, 35.1,
         center=lambda x0, x1, y0, y1: (x0 + tip, (y0 + y1) / 2), target=(a, 0.0), decide_flip=lambda lo, hi: lo > hi)

# ---- procedural parts from measured/layout dims ----
def box(name, x0, y0, z0, x1, y1, z1, matkey, bevel=0.6):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.active_object; o.name = name; o.data.name = name
    o.scale = ((x1 - x0), (y1 - y0), (z1 - z0)); o.location = ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
    bpy.ops.object.transform_apply(location=True, scale=True)
    if bevel:
        m = o.modifiers.new('bv', 'BEVEL'); m.width = bevel; m.segments = 3
        bpy.ops.object.modifier_apply(modifier='bv')
    o.data.materials.append(M[matkey]); return o

def cyl(name, x, y, z0, z1, r, matkey, verts=48):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=z1 - z0, location=(x, y, (z0 + z1) / 2))
    o = bpy.context.active_object; o.name = name; o.data.name = name; o.data.materials.append(M[matkey]); return o

def join(name, objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); objs[0].name = name; objs[0].data.name = name; return objs[0]

sx0, sy0, sx1, sy1 = L['servo_box']; ex0, ey0, ex1, ey1 = L['ears_box']
zb = L['Zt'] - P['SvTabBottomReal']
servo = join('Servo', [
    box('sv_body', sx0, sy0, zb, sx1, sy1, L['case_top'], 'servo'),
    box('sv_ears', ex0, ey0, L['Zt'], ex1, ey1, L['Zt'] + P['SvTabT'], 'servo', 0.3),
    cyl('sv_turret', a, 0, L['case_top'], L['case_top'] + P['SvTurretH'], 5.5, 'servo'),
    cyl('sv_shaft', a, 0, L['case_top'], L['shaft_tip'], 2.4, 'gear', 24)])
bx0, by0, bx1, by1 = L['batt']
batt = box('Battery', bx0, by0, L['Zf'], bx1, by1, L['Zbt'], 'batt', 1.0)
ax0, ay0, ax1, ay1 = L['atom']
atom = join('AtomLite', [
    box('atom_body', ax0, ay0, L['atom_z0'], ax1, ay1, L['atom_top'], 'atom', 1.2),
    box('atom_btn', ax0 + 5, ay0 + 5, L['atom_top'] - 0.2, ax1 - 5, ay1 - 5, L['atom_top'] + 0.6, 'atomled', 1.0)])
# needle/index line on the dial (the dial itself carries the index; a thin red bar marks "destination")
needle = box('Needle', -0.8, 0.0, L['Zd1'], 0.8, 26.0, L['Zd1'] + 0.6, 'needle', 0.3)

# 印刷部品の角を 0.35 mm 面取りする（実物の角は光を拾って枠や段差が見える。2026-12-12）
for name in ('Shell', 'Base', 'Lid'):
    o = bpy.data.objects[name]
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.001)
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(1.0), verts=bm.verts, edges=bm.edges)
    bm.to_mesh(o.data); bm.free()
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
    md = o.modifiers.new('bevel', 'BEVEL'); md.width = 0.35; md.segments = 3
    md.limit_method = 'ANGLE'; md.angle_limit = math.radians(50); md.use_clamp_overlap = True
    bpy.ops.object.modifier_apply(modifier='bevel')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.object.mode_set(mode='OBJECT')

# scale to meters, smooth-ish shading, origin at each part center (for explode animation)
for o in list(bpy.data.objects):
    o.data.transform(Matrix.Scale(S, 4)); o.data.update()
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
    bpy.ops.object.origin_set(type='ORIGIN_GEOMETRY', center='BOUNDS')
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(32), keep_sharp_edges=True)
# Z-up (mm CAD) -> glTF exporter converts to Y-up automatically
out = ROOT + '/_build/planetes_mark1_r5.glb'
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_apply=True, export_yup=True)
json.dump(log, open(ROOT + '/_build/build_log.json', 'w'), indent=1)
print('LOG', json.dumps(log)); print('OUT', out, os.path.getsize(out))

# preview render (quick, EEVEE)
sc = bpy.context.scene; sc.render.engine = 'BLENDER_EEVEE_NEXT'; sc.render.resolution_x = 1200; sc.render.resolution_y = 900
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.02, 0.02, 0.025, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.0
for loc, e in [((0.15, -0.2, 0.25), 60), ((-0.2, 0.1, 0.15), 25)]:
    bpy.ops.object.light_add(type='AREA', location=loc); l = bpy.context.active_object; l.data.energy = e; l.data.size = 0.2
    l.rotation_euler = (Vector((0, 0, 0.02)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
bpy.ops.object.camera_add(location=(0.13, -0.15, 0.13)); cam = bpy.context.active_object; sc.camera = cam
cam.rotation_euler = (Vector((0, 0, 0.02)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 60
for tag, hide in [('assembled', []), ('noshell', ['Shell'])]:
    pass
for tag, hide in []:
    for o in bpy.data.objects:
        if o.type == 'MESH': o.hide_render = o.name in hide
    sc.render.filepath = ROOT + f'/_build/preview_{tag}.png'; bpy.ops.render.render(write_still=True)
