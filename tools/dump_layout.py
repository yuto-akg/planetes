import sys, json, importlib.util
spec = importlib.util.spec_from_file_location('p', sys.argv[1]); p = importlib.util.module_from_spec(spec); spec.loader.exec_module(p)
P = {r[0]: r[1] for r in p.PARAMS}
L = p.layout(P)
keys = ['a','Zf','Zbt','Zlb','Zlt','Zt','Zsb','shaft_tip','case_top','horn_top','Zg0','Zg1','Zd0','Zd1','Zcu','Ztop','OctS','OctC','servo_box','ears_box','bp','batt','atom','atom_z0','atom_top','atom_holder','sw','open_d','r_ring','journal_bot']
out = {k: L[k] for k in keys if k in L}
out['P'] = {k: P[k] for k in P if any(s in k for s in ['Sv','Batt','Atom','Dial','Floor','Lid','Wall','Cover','Gear','Journal','Shell','Horn','Module','Sector'])}
print(json.dumps(out, ensure_ascii=False, default=str, indent=0))
