# Blender 版の回転映像（Cycles）。動きは tools/film_motion.json（three.js 版と共通）。
# 使い方: blender -b -P tools/blender_film.py -- [--test フレーム番号] [--samples 64] [--start 0 --end 359]
# 出力: _build/film_blender/fNNNN.png（背景は透明、床の影だけ残す。合成は ffmpeg で #f5f5f7 に重ねる）
import bpy, bmesh, json, math, sys, os
from mathutils import Vector, Matrix

ROOT = 'C:/dev/PLANETES_Website'
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(name, default):
    return type(default)(argv[argv.index(name) + 1]) if name in argv else default
TEST = arg('--test', -1); SAMPLES = arg('--samples', 64)
M = json.load(open(ROOT + '/tools/' + arg('--motion', 'film_motion.json'), encoding='utf-8'))
HL1 = '--hl1' in argv   # ハイライト1枚目（src/scenes.js の gl-hl-body と同じ動き。8秒×黒白の2周）
if HL1: M = {**M, 'fps': arg('--fps', 30), 'duration': 16, 'light': None}
FPS = M['fps']; N = round(M['duration'] * FPS)
START = arg('--start', 0); END = arg('--end', N - 1)
OUT = ROOT + '/_build/film_blender/'
os.makedirs(OUT, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=ROOT + '/_build/planetes_mark1_r5.glb')
keep = {'Shell', 'Base', 'Rotor'}
for o in list(bpy.data.objects):
    if o.name not in keep: bpy.data.objects.remove(o, do_unlink=True)
sc = bpy.context.scene

# ---- 素材（three.js 版の数値に合わせる。色は sRGB → linear） ----
def lin(c):
    c = c / 255.0
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

class NB:
    def __init__(self, mat): self.t = mat.node_tree; self.n = self.t.nodes; self.l = self.t.links; self.x = -1400
    def node(self, kind, **kw):
        nd = self.n.new(kind); nd.location = (self.x, 0); self.x += 60
        for k, v in kw.items():
            if k.startswith('in_'): nd.inputs[k[3:].replace('_', ' ')].default_value = v
            else: setattr(nd, k, v)
        return nd
    def link(self, a, b): self.l.new(a, b)
    def math(self, op, a, b=None, clamp=False):
        nd = self.node('ShaderNodeMath', operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b)):
            if v is None: continue
            if isinstance(v, (int, float)): nd.inputs[i].default_value = v
            else: self.link(v, nd.inputs[i])
        return nd.outputs[0]
    def smooth(self, e0, e1, x):  # smoothstep
        nd = self.node('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP')
        nd.inputs['From Min'].default_value = e0; nd.inputs['From Max'].default_value = e1
        self.link(x, nd.inputs['Value']); return nd.outputs[0]
    def mix(self, a, b, f):  # a + (b - a) * f
        return self.math('ADD', a if not isinstance(a, (int, float)) else a, self.math('MULTIPLY', self.math('SUBTRACT', b, a) if not (isinstance(a, (int, float)) and isinstance(b, (int, float))) else (b - a), f))

def pla(name, color_hex, rough, coat, top_coat, side_coat, top_dark, top_rough, ring=False, matte_below=None, plate=False, env=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = NB(m); bsdf = b.n['Principled BSDF']
    tc = b.node('ShaderNodeTexCoord'); sep = b.node('ShaderNodeSeparateXYZ'); b.link(tc.outputs['Object'], sep.inputs[0])
    geo = b.node('ShaderNodeNewGeometry'); nsep = b.node('ShaderNodeSeparateXYZ'); b.link(geo.outputs['Normal'], nsep.inputs[0])
    psep = b.node('ShaderNodeSeparateXYZ'); b.link(geo.outputs['Position'], psep.inputs[0])
    X, Y, Nz, Zw = sep.outputs[0], sep.outputs[1], nsep.outputs[2], psep.outputs[2]
    up = b.smooth(0.75, 0.95, Nz)
    base = lin(color_hex); tint = (0.95, 1.0, 1.02) if color_hex < 0x80 else (1.0, arg('--wg', 0.975), arg('--wb', 0.92))   # 実物の黒はわずかに青緑寄り（写真の側面は RGB 26,30,31）
    if plate:
        # 文字盤の表：造形台（PEI シート）の型押し。実物写真 IMG_2384 に合わせ、幅 0.3 mm・長さ 0.5〜1.5 mm の
        # 細長いうねり。地は黒く、うねりの肩だけがつやっと光る
        mp = b.node('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.0, 0.62, 1.0)   # 片方向に少し長い
        b.link(tc.outputs['Object'], mp.inputs['Vector'])
        n1 = b.node('ShaderNodeTexNoise', in_Scale=arg('--gs', 2200.0), in_Detail=1.0, in_Roughness=0.4, in_Distortion=0.6)
        b.link(mp.outputs['Vector'], n1.inputs['Vector'])
        h = b.smooth(0.2, 0.8, n1.outputs['Fac'])   # 平らな部分を作らず、丸い山にする
        bump = b.node('ShaderNodeBump', in_Strength=1.0, in_Distance=arg('--gd', 0.00035))
        b.link(b.math('MULTIPLY', h, up), bump.inputs['Height']); b.link(bump.outputs['Normal'], bsdf.inputs['Normal'])
        bsdf.inputs['Base Color'].default_value = (base, base, base, 1)
        # 上面だけつやを出す（側面は元のつや消し）。谷はつや消しのまま
        gr = arg('--gr', 0.3)
        b.link(b.mix(rough, b.mix(0.85, gr, b.smooth(0.45, 0.75, h)), up), bsdf.inputs['Roughness'])
        bsdf.inputs['Coat Weight'].default_value = 0.0
        bsdf.inputs['Specular IOR Level'].default_value = arg('--gsp', 0.2)
        return m
    # 上面：45° の筋（0.42 mm）。丸い縁（r < 31.9 mm）は筋なし
    d = b.math('DIVIDE', b.math('ADD', X, Y), 0.42e-3 * math.sqrt(2))
    wave = b.math('SINE', b.math('MULTIPLY', d, 2 * math.pi))
    hm = up
    if ring:
        r = b.math('SQRT', b.math('ADD', b.math('MULTIPLY', X, X), b.math('MULTIPLY', Y, Y)))
        hm = b.math('MULTIPLY', hm, b.smooth(0.0316, 0.0322, r))
        # 斜めの筋は 1 mm くぼんだ面だけ。2 mm の枠（一番高い面）には出さない（実物写真どおり）
        hm = b.math('MULTIPLY', hm, b.math('LESS_THAN', Zw, 0.0427))
    bump = b.node('ShaderNodeBump', in_Strength=arg('--hs', 1.0 if color_hex < 0x80 else 0.22), in_Distance=0.00012)
    b.link(b.math('MULTIPLY', wave, hm), bump.inputs['Height'])
    # 側面：横に長い、ごく細い積層の筋（0.2 mm 前後、強さは場所ごとにばらつく）
    side = b.math('SUBTRACT', 1.0, b.smooth(0.1, 0.4, b.math('ABSOLUTE', Nz)))
    mp = b.node('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (45.0, 45.0, 3600.0); b.link(tc.outputs['Object'], mp.inputs['Vector'])
    ln = b.node('ShaderNodeTexNoise', in_Scale=1.0, in_Detail=2.0); b.link(mp.outputs['Vector'], ln.inputs['Vector'])
    b2 = b.node('ShaderNodeBump', in_Strength=1.0, in_Distance=arg('--ld', 0.00003 if color_hex < 0x80 else 0.000005))
    b.link(b.math('MULTIPLY', ln.outputs['Fac'], side), b2.inputs['Height']); b.link(bump.outputs['Normal'], b2.inputs['Normal'])
    b.link(b2.outputs['Normal'], bsdf.inputs['Normal'])
    # 色：上面は暗く
    col = b.math('MULTIPLY', base, b.mix(1.0, top_dark, up))
    col = b.math('MULTIPLY', col, b.math('ADD', 1.0, b.math('MULTIPLY', b.math('MULTIPLY', wave, hm), arg('--ha', 0.35 if color_hex < 0x80 else 0.012))))
    cc = b.node('ShaderNodeCombineColor'); [b.link(b.math('MULTIPLY', col, tint[i]), cc.inputs[i]) for i in range(3)]; b.link(cc.outputs[0], bsdf.inputs['Base Color'])
    rough_o = b.math('ADD', rough, b.math('MULTIPLY', up, top_rough))
    coat_o = b.math('MULTIPLY', coat, b.mix(side_coat, top_coat, up))
    if matte_below is not None:
        # 下側の縁の出っ張り（上・斜め上を向く面）だけつやを消す
        low = b.math('SUBTRACT', 1.0, b.smooth(matte_below - 0.0015, matte_below + 0.0015, Zw))
        edge = b.math('MULTIPLY', b.smooth(0.15, 0.35, Nz), low)
        coat_o = b.math('MULTIPLY', coat_o, b.math('SUBTRACT', 1.0, edge))
        rough_o = b.mix(rough_o, 0.85, edge)
        b.link(b.math('SUBTRACT', 0.5, b.math('MULTIPLY', edge, 0.33)), bsdf.inputs['Specular IOR Level'])
    b.link(rough_o, bsdf.inputs['Roughness']); b.link(coat_o, bsdf.inputs['Coat Weight'])
    bsdf.inputs['Coat Roughness'].default_value = 0.42
    return m

BODY = int(arg('--body', '12'), 16)   # 外装の色（灰色の明るさ 16進）。白は c8 前後
TD = arg('--td', 0.6 if BODY < 0x80 else 0.96)   # 上面の暗さ
WHITE = BODY >= 0x80   # 実物の白い PLA（IMG_6644〜6648）：ほぼ純白で、つやがなく、積層の筋はほとんど見えない
if WHITE: TD = arg('--td', 0.80)
RO, CO, TR = (arg('--wrough', 0.95), 0.0, 0.0) if WHITE else (0.6, 0.45, 0.24)
shell_m = pla('Shell', BODY, RO, CO, 0.08, 1.35, TD, TR, ring=True, matte_below=0.008)
base_m = pla('Base', BODY, RO, CO, 0.08, 1.35, TD, TR, matte_below=0.008)
if WHITE:
    for mt in (shell_m, base_m):
        p = mt.node_tree.nodes['Principled BSDF']
        for l in list(p.inputs['Specular IOR Level'].links): mt.node_tree.links.remove(l)
        p.inputs['Specular IOR Level'].default_value = 0.12; p.inputs['Roughness'].default_value = 0.95
dial_m = pla('Dial', int(arg('--dial', '07'), 16), 0.75, 0.08, 1, 1, 1, 0, plate=True)
for o, mt in ((bpy.data.objects['Shell'], shell_m), (bpy.data.objects['Base'], base_m), (bpy.data.objects['Rotor'], dial_m)):
    o.data.materials.clear(); o.data.materials.append(mt)
    # 平らな面は縁まで平らに見せる（面取りだけ丸く光る）：頂点をまとめ、面積で重みづけした法線にする
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    if o.data.has_custom_normals: bpy.ops.mesh.customdata_custom_splitnormals_clear()
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.000001); bm.to_mesh(o.data); bm.free()
    for p in o.data.polygons: p.use_smooth = True
    o.data.set_sharp_from_angle(angle=math.radians(40))
    wn = o.modifiers.new('wn', 'WEIGHTED_NORMAL'); wn.mode = 'FACE_AREA'; wn.weight = 100; wn.keep_sharp = True
    o.select_set(False)

# 針：文字盤（厚さ 1.5 mm）に開いた三角の穴と、裏から貼った赤い折り紙 1 枚（実物写真 IMG_2383・2358・2377）。
# 穴は埋めない。紙は文字盤の裏面（z 37.1 mm）にあり、斜めから見ると黒い穴の壁が見える。先端から縁への切れ込みの下には紙がない
me = bpy.data.meshes.new('Needle'); bm = bmesh.new()
paper = [(-3.4, 21.2), (3.4, 21.2), (0.62, 27.02), (-0.62, 27.02)]
bm.faces.new([bm.verts.new((x / 1000, y / 1000, 0.03708)) for x, y in paper])
bm.to_mesh(me); bm.free()
needle = bpy.data.objects.new('Needle', me); sc.collection.objects.link(needle)
nm = bpy.data.materials.new('Needle'); nm.use_nodes = True; nb = nm.node_tree.nodes['Principled BSDF']
nb.inputs['Base Color'].default_value = (arg('--red', 0.18), arg('--red', 0.18) * arg('--rg', 0.125), arg('--red', 0.18) * arg('--rb', 0.07), 1) if HL1 else (1.0, lin(0x5a), lin(0x45), 1); nb.inputs['Roughness'].default_value = 0.9; nb.inputs['Specular IOR Level'].default_value = 0.15
nb.inputs['Emission Color'].default_value = (1.0, lin(0x2a), lin(0x1a), 1); nb.inputs['Emission Strength'].default_value = 0.0
me.materials.append(nm)
needle.visible_diffuse = False; needle.visible_glossy = False   # 縁の内側に赤い色がにじむのを消す（実物写真にはない）

# 文字盤のすき間・切れ込みの奥：箱の中は影で暗い。白い筐体の内側に光が当たって、縁に白いかけらが見えるのを防ぐ
bpy.ops.mesh.primitive_circle_add(vertices=96, radius=0.0318, fill_type='NGON', location=(0, 0, 0.0366)); inside = bpy.context.active_object; inside.name = 'Inside'
im = bpy.data.materials.new('Inside'); im.use_nodes = True; ib = im.node_tree.nodes['Principled BSDF']
ib.inputs['Base Color'].default_value = (0.003, 0.003, 0.003, 1); ib.inputs['Roughness'].default_value = 1.0; ib.inputs['Specular IOR Level'].default_value = 0.0
inside.data.materials.append(im)
# 縁の下のすき間（内側 r 29 mm、下端 z 40.1 mm、奥の壁 r 34.75 mm）の手前に、暗い輪を立てる
bpy.ops.mesh.primitive_cylinder_add(vertices=128, radius=0.0304, depth=0.0035, end_fill_type='NOTHING', location=(0, 0, 0.03835)); ring = bpy.context.active_object; ring.name = 'InsideRing'
ring.data.materials.append(im)

# 階層：本体（向き）→ 文字盤（針の向き）
body = bpy.data.objects.new('Body', None); sc.collection.objects.link(body)
dial = bpy.data.objects.new('DialRig', None); sc.collection.objects.link(dial); dial.parent = body
for name in ('Shell', 'Base'): bpy.data.objects[name].parent = body
for o in (bpy.data.objects['Rotor'], needle): o.parent = dial
inside.parent = body; ring.parent = body

# ---- 床（影だけ写す）と光：three.js の撮影スタジオと同じ配置・明るさ ----
bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0)); floor = bpy.context.active_object
floor.is_shadow_catcher = True
floor.visible_glossy = False; floor.visible_diffuse = False; floor.visible_transmission = False   # 影だけ写し、本体には映り込まない
fm = bpy.data.materials.new('Floor'); fm.use_nodes = True; fm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.9, 0.9, 0.9, 1)
floor.data.materials.append(fm)

def to_b(v): return Vector((v[0], -v[2], v[1]))   # three.js (Y 上) → Blender (Z 上)
ENV_I = 1.8
def panel(w, h, power, pos, color=(1, 1, 1)):
    bpy.ops.mesh.primitive_plane_add(size=1, location=to_b(pos)); p = bpy.context.active_object
    p.scale = (w, h, 1)
    p.rotation_euler = (Vector((0, 0, 0)) - p.location).to_track_quat('Z', 'Y').to_euler()
    m = bpy.data.materials.new('Panel'); m.use_nodes = True; t = m.node_tree
    for nd in list(t.nodes):
        if nd.type != 'OUTPUT_MATERIAL': t.nodes.remove(nd)
    em = t.nodes.new('ShaderNodeEmission'); em.inputs['Color'].default_value = (*color, 1); em.inputs['Strength'].default_value = power * ENV_I
    t.links.new(em.outputs[0], t.nodes['Material Output'].inputs['Surface'])
    p.data.materials.append(m); p.visible_camera = False; p.visible_shadow = False
def srgb3(h): return tuple(lin((h >> s) & 255) for s in (16, 8, 0))
panel(5, 5, 0.9, (0, 7, 0.5))
panel(1.2, 7, 5.5, (6, 1.5, 2.5))
panel(6, 3, 1.7, (0, 0.6, 7))
panel(6, 3, 1.2, (-7, 0.4, 3))
panel(1.0, 7, 3.2, (-6, 1.2, -2), srgb3(0xf4f4f4))
panel(7, 1.0, 1.6, (0, 2.5, -6.5))

def sun(strength, pos, color=(1, 1, 1), angle=3.0):
    l = bpy.data.lights.new('Sun', 'SUN'); l.energy = strength; l.color = color; l.angle = math.radians(angle)
    o = bpy.data.objects.new('Sun', l); sc.collection.objects.link(o)
    o.rotation_euler = (-to_b(pos)).to_track_quat('-Z', 'Y').to_euler()
    return o
sun(0.55, (0.08, 0.5, 0.12), srgb3(0xfffcf8), 4.0)
rim = sun(0.7, (-0.3, 0.18, -0.35), srgb3(0xf0f0f0))
sun(0.2, (0.35, 0.05, -0.3), srgb3(0xe8e8ea))
# 真上の小さめのソフトボックス：本体の下に、製品写真のような柔らかい接地の影を作る
tl = bpy.data.lights.new('Top', 'AREA'); tl.energy = arg('--top', 10.0); tl.size = arg('--topsize', 0.35); tl.shape = 'DISK'
to = bpy.data.objects.new('Top', tl); sc.collection.objects.link(to); to.location = (0.05, 0.03, 0.55)
to.rotation_euler = (Vector((0, 0, 0)) - to.location).to_track_quat('-Z', 'Y').to_euler()
# この光は床だけを照らす（本体の側面を白っぽくしない）
fc = bpy.data.collections.new('FloorOnly'); fc.objects.link(floor)
to.light_linking.receiver_collection = fc

if HL1:   # 影を作らない光を床だけに足して、接地の影を薄くする
    fl = bpy.data.lights.new('FloorFill', 'SUN'); fl.energy = arg('--fill', 6.0); fl.use_shadow = False
    fo = bpy.data.objects.new('FloorFill', fl); sc.collection.objects.link(fo); fo.light_linking.receiver_collection = fc

# 文字盤の凹凸を光らせる小さめの光。実物の写真と同じく斜め上から。文字盤だけを照らす
gl = bpy.data.lights.new('Glint', 'AREA'); gl.energy = arg('--glint', 2.0); gl.size = 0.12; gl.shape = 'DISK'
go = bpy.data.objects.new('Glint', gl); sc.collection.objects.link(go); go.location = (-0.22, 0.16, 0.5)
go.rotation_euler = (Vector((0, 0, 0.038)) - go.location).to_track_quat('-Z', 'Y').to_euler()
dc = bpy.data.collections.new('DialOnly'); dc.objects.link(bpy.data.objects['Rotor']); dc.objects.link(needle)
go.light_linking.receiver_collection = dc
if WHITE:   # 白だけ：低い斜めの光。真っ白なまま、枠の段差に細い影を出す
    ws = sun(arg('--ws', 1.6), (-0.35, arg('--wh', 0.13), 0.12), angle=arg('--wa', 14.0)); wc = bpy.data.collections.new('WhiteOnly')
    for n in ('Shell', 'Base'): wc.objects.link(bpy.data.objects[n])
    ws.light_linking.receiver_collection = wc
# 後ろからの光は文字盤に当てない（低い角度で文字盤が白っぽくなるのを防ぐ）
rc = bpy.data.collections.new('NoDial'); [rc.objects.link(bpy.data.objects[n]) for n in ('Shell', 'Base', 'Needle')]
rim.light_linking.receiver_collection = rc

w = bpy.data.worlds.new('W'); sc.world = w; w.use_nodes = True
bg = w.node_tree.nodes['Background']; amb = lin(0x2a) * ENV_I + 0.036
bg.inputs['Color'].default_value = (amb, amb, amb, 1); bg.inputs['Strength'].default_value = 1.0

# ---- カメラ ----
cam_d = bpy.data.cameras.new('Cam'); cam_d.sensor_fit = 'VERTICAL'; cam_d.angle_y = math.radians(28)
cam_d.clip_start = 0.005; cam_d.clip_end = 20
cam = bpy.data.objects.new('Cam', cam_d); sc.collection.objects.link(cam); sc.camera = cam

# 光の一周（--motion に light がある場合）：床の影用の Top 以外の光をまとめて回す
rig = bpy.data.objects.new('LightRig', None); sc.collection.objects.link(rig)
for o in list(sc.collection.all_objects):
    if o.name not in ('Top', 'FloorFill') and (o.type == 'LIGHT' or (o.type == 'MESH' and o.data.materials and o.data.materials[0].name.startswith('Panel'))): o.parent = rig
def light_at(t):
    K = M.get('light') or [[0, 0]]
    for (t0, a), (t1, b) in zip(K, K[1:]):
        if t <= t1:
            u = max(0, (t - t0) / (t1 - t0)); return math.radians(a + (b - a) * u * u * (3 - 2 * u))
    return math.radians(K[-1][1])

# ---- 動き（three.js 版と同じ計算：ばね・遅れて追う針・減衰つきカメラ） ----
def step_keys(keys, t):
    v = keys[0][1]
    for k, x in keys:
        if t >= k: v = x
    return v
def cam_at(t):
    K = M['cam']; i = 0
    while i < len(K) - 2 and t > K[i + 1][0]: i += 1
    p0, p1, p2, p3 = K[max(0, i - 1)], K[i], K[i + 1], K[min(len(K) - 1, i + 2)]
    u = min(1, max(0, (t - p1[0]) / (p2[0] - p1[0])))
    cr = lambda a, b, c, d: 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u ** 3)
    return [cr(p0[j], p1[j], p2[j], p3[j]) for j in (1, 2, 3, 4)]
def damp(c, tg, k, dt): return c + (tg - c) * (1 - math.exp(-k * dt))
def ang_damp(c, tg, k, dt):
    d = ((tg - c + math.pi) % (2 * math.pi)) - math.pi
    return c + d * (1 - math.exp(-k * dt))

dt = 1 / FPS; w0, z = M['spring']['w0'], M['spring']['zeta']
cam_s = cam_at(0); head = math.radians(step_keys(M['dest'], 0))
yaw = vel = 0.0; frames = []
for i in range(N):
    t = i * dt; tg = math.radians(step_keys(M['yaw'], t))
    for _ in range(8):
        h = dt / 8; vel += (w0 * w0 * (tg - yaw) - 2 * z * w0 * vel) * h; yaw += vel * h
    head = ang_damp(head, math.radians(step_keys(M['dest'], t)) - yaw, M['needleDamp'], dt)
    ct = cam_at(t); cam_s = [damp(cam_s[j], ct[j], M['camDamp'], dt) for j in range(4)]
    frames.append((yaw, head, cam_s))

if HL1:
    def ss(a, b, x): u = min(1, max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u)
    frames = []; TAU = 2 * math.pi
    for i in range(N):
        t = i * dt; lap = int(t // 8); q = t - lap * 8
        up = ss(0.8, 3, q) * (1 - ss(4.6, 6.6, q)); spin = ss(6.9, 7.9, q)
        yaw = -0.5 + ss(0, 6.6, q) * TAU + spin * TAU * 2 + lap * TAU * 3   # 周の境目でも角度をつなげる（ブレ用）
        u = min(1, max(0, (q - 1.4) / 2.6)); seek = 2.2 * math.exp(-4 * u) * math.cos(u * 11) * (1 - u)
        frames.append((yaw, -yaw + (seek if q < 6.9 else 2.2 * spin), (0, 0.16 + 0.96 * up, 0.26 - 0.025 * up, 0.0217)))
    cam_d.shift_y = arg('--sy', -0.012)
    def color_of(i):   # そのコマの本体の色（速く回っている最中に入れ替わる）
        t = i * dt; lap = int(t // 8); return 'white' if (lap == 1) != (ss(6.9, 7.9, t - lap * 8) > 0.5) else 'black'

def pose(i):
    yaw, head, (az, el, dist, ty) = frames[i]
    rig.rotation_euler = (0, 0, light_at(i * dt))
    body.rotation_euler = (0, 0, yaw); dial.rotation_euler = (0, 0, head)
    tgt = Vector((0, 0, ty))
    cam.location = tgt + to_b((dist * math.cos(el) * math.sin(az), dist * math.sin(el), dist * math.cos(el) * math.cos(az)))
    cam.rotation_euler = (tgt - cam.location).to_track_quat('-Z', 'Y').to_euler()

# ---- 描画設定 ----
sc.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
dev = 'NONE'
for kind in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI'):
    try:
        prefs.compute_device_type = kind; prefs.get_devices()
        if any(d.type == kind for d in prefs.devices): dev = kind; break
    except Exception: pass
if dev != 'NONE':
    for d in prefs.devices: d.use = d.type == dev
    sc.cycles.device = 'GPU'
print('DEVICE', dev)
sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True; sc.cycles.adaptive_threshold = 0.03
sc.cycles.max_bounces = 6; sc.cycles.diffuse_bounces = 2; sc.cycles.glossy_bounces = 2; sc.cycles.transparent_max_bounces = 2
try: sc.cycles.denoising_use_gpu = True
except Exception: pass
sc.render.film_transparent = True
sc.render.resolution_x, sc.render.resolution_y = arg('--w', 1920), arg('--h', 1080)
if '--nocatch' in argv: floor.is_shadow_catcher = False; sc.render.film_transparent = False
print('CATCHER', floor.is_shadow_catcher, floor.name, floor.location[:], floor.dimensions[:])
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
VT = arg('--vt', 'Khronos PBR Neutral')
sc.view_settings.view_transform = VT
sc.view_settings.exposure = arg('--exposure', 1.1)

if '--crop' in argv:   # 文字盤のあたりだけ描く（試し描き用）：x0,x1,y0,y1（0〜1、下が0）
    sc.render.use_border = True; sc.render.use_crop_to_border = True
    sc.render.border_min_x, sc.render.border_max_x, sc.render.border_min_y, sc.render.border_max_y = map(float, arg('--crop', '').split(','))
OUT = arg('--out', OUT)
# 動きをキーフレームにして、速い動きに自然なブレ（モーションブラー）を入れる
q = None
for i in range(N):
    pose(i)
    if q: cam.rotation_euler = cam.rotation_euler.to_quaternion().to_euler('XYZ', q)
    q = cam.rotation_euler.copy()
    for o, ps in ((body, ('rotation_euler',)), (dial, ('rotation_euler',)), (rig, ('rotation_euler',)), (cam, ('location', 'rotation_euler'))):
        for pr in ps: o.keyframe_insert(pr, frame=i)
sc.render.fps = FPS; sc.render.use_motion_blur = '--noblur' not in argv; sc.render.motion_blur_shutter = 0.5
sc.render.use_persistent_data = True   # コマごとの準備を使い回して速くする
rng = [TEST] if TEST >= 0 else range(START, END + 1)
if '--frames' in argv: rng = [int(x) for x in arg('--frames', '').split(',')]
if HL1: rng = [i for i in rng if color_of(i) == ('black' if BODY < 0x80 else 'white')]   # 今の色のコマだけ描く
for i in rng:
    if os.path.exists(OUT + f'f{i:04d}.png') and '--resume' in argv: continue   # 途中で止まっても続きから
    sc.frame_set(i)
    sc.render.filepath = OUT + f'f{i:04d}.png'
    bpy.ops.render.render(write_still=True)
    print('FRAME', i, flush=True)
