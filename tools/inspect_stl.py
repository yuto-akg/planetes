import bpy, sys, glob, os
from mathutils import Vector
src = sys.argv[sys.argv.index('--')+1]
print('SRC', src, os.path.isdir(src), len(glob.glob(os.path.join(src,'*.stl'))))
bpy.ops.wm.read_factory_settings(use_empty=True)
for f in sorted(glob.glob(os.path.join(src, '*.stl'))):
    bpy.ops.wm.stl_import(filepath=f)
    o = bpy.context.selected_objects[0]
    bb = [o.matrix_world @ Vector(c) for c in o.bound_box]
    mn = [min(v[i] for v in bb) for i in range(3)]; mx = [max(v[i] for v in bb) for i in range(3)]
    print('BB', os.path.basename(f), 'tris', len(o.data.polygons), 'min', [round(x,2) for x in mn], 'max', [round(x,2) for x in mx])
