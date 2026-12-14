"""Build the realistic body for STYLE=real from the MakeHuman base mesh (CC0).

Usage: python3 real/build_body.py <makehuman/data folder> [scale]
Writes real/body.json: a young woman (MakeHuman macro targets), in the
engine's coordinates (metres, x = forward, y = up), with the MakeHuman
skeleton (joint positions) and skin weights (4 per vertex), a hair cap,
eyes, and per-vertex clothing zones.
"""
import json, os, sys
import numpy as np

D = sys.argv[1]
# 1.0765 makes the legs as long as the engine's (thigh + shin = 0.83 m), so
# the poses, benches and bars of the exercises fit her (height ~1.72 m).
SCALE = float(sys.argv[2]) if len(sys.argv) > 2 else 1.0765
OUT = os.path.join(os.path.dirname(__file__), "body.json")

# ---- base mesh ----
V, VT, faces = [], [], []  # faces: (group, [v...], [vt...])
group = None
for line in open(os.path.join(D, "3dobjs/base.obj")):
    if line.startswith("v "):
        V.append([float(x) for x in line.split()[1:4]])
    elif line.startswith("vt "):
        VT.append([float(x) for x in line.split()[1:3]])
    elif line.startswith("g "):
        group = line.split()[1]
    elif line.startswith("f "):
        ids = [t.split("/") for t in line.split()[1:]]
        faces.append((group, [int(a[0]) - 1 for a in ids], [int(a[1]) - 1 if len(a) > 1 and a[1] else -1 for a in ids]))
V = np.array(V)

# ---- shape: young woman, a bit toned and slim, ideal proportions ----
def target(name, w):
    global V
    if w == 0:
        return
    for line in open(os.path.join(D, "targets", name)):
        if line[:1].isdigit():
            p = line.split()
            V[int(p[0])] += w * np.array([float(p[1]), float(p[2]), float(p[3])])

MUSCLE = {"averagemuscle": 0.7, "maxmuscle": 0.3}
WEIGHT = {"averageweight": 0.75, "minweight": 0.25}
for m, wm in MUSCLE.items():
    for g, wg in WEIGHT.items():
        target(f"macrodetails/universal-female-young-{m}-{g}.target", wm * wg)
        target(f"macrodetails/proportions/female-young-{m}-{g}-idealproportions.target", wm * wg * 0.8)
for race in ["caucasian", "african", "asian"]:
    target(f"macrodetails/{race}-female-young.target", 1 / 3)

# ---- skeleton ----
skel = json.load(open(os.path.join(D, "rigs/default.mhskel")))
joints = {k: V[v].mean(axis=0) for k, v in skel["joints"].items()}
names = list(skel["bones"].keys())
# parents before children
order, seen = [], set()
def visit(n):
    if n in seen: return
    p = skel["bones"][n]["parent"]
    if p: visit(p)
    seen.add(n); order.append(n)
for n in names: visit(n)
bi = {n: i for i, n in enumerate(order)}

# MakeHuman (x = character's left, y = up, z = forward, decimetres) ->
# engine (x = forward, y = up, z = character's right; metres). A rotation,
# so the figure is not mirrored. Engine side "L" therefore drives ".R" bones.
def eng(p):
    p = np.asarray(p, dtype=float)
    return np.stack([p[..., 2], p[..., 1], -p[..., 0]], axis=-1) * 0.1

Ve = eng(V)
ground = Ve[19150:19158].mean(axis=0)[1]
Ve[:, 1] -= ground  # soles on y = 0
Ve *= SCALE
J = {k: (eng(v) - [0, ground, 0]) * SCALE for k, v in joints.items()}
bones = []
for n in order:
    b = skel["bones"][n]
    bones.append({"name": n, "parent": bi[b["parent"]] if b["parent"] else -1, "head": J[b["head"]].round(5).tolist(), "tail": J[b["tail"]].round(5).tolist()})

# ---- skin weights: 4 strongest bones per vertex ----
wts = json.load(open(os.path.join(D, "rigs/default_weights.mhw")))["weights"]
per = [[] for _ in range(len(V))]
for bn, lst in wts.items():
    for v, w in lst:
        per[v].append((w, bi[bn]))

# ---- meshes to keep ----
def mesh(groups):
    used, tris, uv = {}, [], []
    for g, fv, ft in faces:
        if g not in groups: continue
        for a, b, c in ([(0, 1, 2), (0, 2, 3)] if len(fv) == 4 else [(0, 1, 2)]):
            tris.append([fv[a], fv[b], fv[c]])
    vids = sorted({v for t in tris for v in t})
    remap = {v: i for i, v in enumerate(vids)}
    return vids, [[remap[v] for v in t] for t in tris]

def pack(vids, tris):
    sk = []
    for v in vids:
        l = sorted(per[v], reverse=True)[:4]
        s = sum(w for w, _ in l) or 1
        l = [(w / s, b) for w, b in l] + [(0, 0)] * (4 - len(l))
        sk.append([x for w, b in l for x in (b, round(w, 4))])
    return {"pos": Ve[vids].round(5).tolist(), "tri": tris, "skin": sk, "src": vids}

body = pack(*mesh({"body"}))
hair = pack(*mesh({"helper-hair"}))
eyes = pack(*mesh({"helper-l-eye", "helper-r-eye"}))

# ---- clothing zones on the body (rest pose, engine coordinates) ----
P = np.array(body["pos"])
def jy(n): return J[n][1]
waist = jy("spine04____head") if "spine04____head" in J else P[:, 1].max() * 0.58
names_j = list(J.keys())
hipY = (J["upperleg01.L____head"][1] + J["upperleg01.R____head"][1]) / 2
ankleY = (J["foot.L____head"][1] + J["foot.R____head"][1]) / 2
chestTop = (J["clavicle.L____head"][1] + J["clavicle.R____head"][1]) / 2
shL, shR = J["upperarm01.L____head"], J["upperarm01.R____head"]
domb = []
for sk in body["skin"]:
    domb.append(order[sk[0]])
zone = []
for i, p in enumerate(P):
    b = domb[i]
    arm = any(k in b for k in ["upperarm", "lowerarm", "wrist", "finger", "metacarpal", "shoulder01"])
    head = any(k in b for k in ["head", "neck", "jaw", "eye", "oculi", "oris", "levator", "orbicularis", "risorius", "temporalis", "tongue", "special"])
    footb = any(k in b for k in ["foot", "toe"])
    z = 0  # skin
    if footb and p[1] < ankleY + 0.02:
        z = 3  # shoes
    elif not arm and not head and p[1] < hipY + 0.17 and p[1] > ankleY + 0.04:
        z = 2  # leggings (high waist), to the ankle
    elif not arm and not head and p[1] > hipY + 0.27 and p[1] < chestTop - 0.035:
        z = 1  # sports top
    zone.append(z)
body["zone"] = zone

out = {"bones": bones, "body": body, "hair": hair, "eyes": eyes,
       "note": "Built from the MakeHuman base mesh, targets, skeleton and weights (CC0)."}
for m in (body, hair, eyes):
    m.pop("src")
json.dump(out, open(OUT, "w"), separators=(",", ":"))

L = lambda a, b: float(np.linalg.norm(J[a] - J[b]))
print("verts", len(body["pos"]), "tris", len(body["tri"]), "hair", len(hair["pos"]), "eyes", len(eyes["pos"]))
print("height", round(float(P[:, 1].max()), 3))
print("thigh", round(L("upperleg01.L____head", "lowerleg01.L____head"), 3), "shin", round(L("lowerleg01.L____head", "foot.L____head"), 3), "ankleH", round(float(J["foot.L____head"][1]), 3))
print("uarm", round(L("upperarm01.L____head", "lowerarm01.L____head"), 3), "farm", round(L("lowerarm01.L____head", "wrist.L____head"), 3), "hand", round(L("wrist.L____head", "finger3-1.L____head"), 3))
print("hipW", round(abs(float(J["upperleg01.L____head"][2] - J["upperleg01.R____head"][2])) / 2, 3), "shW", round(abs(float(shL[2] - shR[2])) / 2, 3))
print("neckAboveHips", round(float(J["neck01____head"][1] - hipY), 3), "shAboveHips", round(float(shL[1] - hipY), 3))
print("hipY", round(float(hipY), 3), "shY", round(float(shL[1]), 3), "neck", round(float(J["neck01____head"][1]), 3), "headTop", round(float(P[:, 1].max()), 3))
print("size kb", os.path.getsize(OUT) // 1024)
