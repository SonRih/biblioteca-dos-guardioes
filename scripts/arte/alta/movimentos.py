"""python movimentos.py <ual1.glb> <ual2.glb> <saida.json> — movimentos da Universal Animation Library (Quaternius, CC0).

Guarda, a 30 quadros por segundo, quanto cada osso girou no mundo desde a pose em T, e quanto o quadril andou.
"""

import base64
import json
import struct
import sys

import numpy as np

QUERO = {
    1: ["Punch_Jab", "Punch_Cross", "Pistol_Idle_Loop", "Pistol_Shoot", "Pistol_Reload", "Roll", "Idle_Loop", "Spell_Simple_Enter", "Spell_Simple_Idle_Loop", "Spell_Simple_Exit", "Idle_Torch_Loop", "Jog_Fwd_Loop", "Jump_Start", "Jump_Loop", "Jump_Land", "Dance_Loop", "Sword_Idle", "Sword_Attack", "Spell_Simple_Shoot", "Walk_Loop", "Sprint_Loop", "Idle_Talking_Loop", "Driving_Loop", "Sitting_Idle_Loop", "Interact"],
    2: ["Idle_Shield_Loop", "Shield_OneShot", "Sword_Regular_Combo", "Sword_Heavy_Combo", "Zombie_Scratch", "Melee_Hook", "Melee_Hook_Rec", "NinjaJump_Start", "NinjaJump_Idle_Loop", "NinjaJump_Land", "Idle_FoldArms_Loop", "Sword_Block", "Sword_Dash", "Idle_Lantern_Loop", "Idle_TalkingPhone_Loop", "OverhandThrow", "TreeChopping_Loop", "Consume", "Yes", "Shield_Dash", "Zombie_Idle_Loop", "Chest_Open"],
}
LADO = ["clavicle", "upperarm", "lowerarm", "hand", "thigh", "calf", "foot"] + [f"{d}_0{i}" for d in ("thumb", "index", "middle", "ring", "pinky") for i in (1, 2, 3)]
OSSOS = ["pelvis", "spine_01", "spine_02", "spine_03", "neck_01", "Head"] + [f"{o}_{s}" for s in "lr" for o in LADO]


def mul(a, b):
    ax, ay, az, aw = np.moveaxis(a, -1, 0)
    bx, by, bz, bw = np.moveaxis(b, -1, 0)
    return np.stack([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz], -1)


inv = lambda q: q * np.array([-1, -1, -1, 1])  # noqa: E731


def gira(q, v):
    p = np.concatenate([np.broadcast_to(v, q.shape[:-1] + (3,)), np.zeros(q.shape[:-1] + (1,))], -1)
    return mul(mul(q, p), inv(q))[..., :3]


def le(path):
    raw = open(path, "rb").read()
    n = struct.unpack("<I", raw[12:16])[0]
    return json.loads(raw[20 : 20 + n]), raw[28 + n :]


def dado(doc, blob, i):
    a = doc["accessors"][i]
    v = doc["bufferViews"][a["bufferView"]]
    c = {"SCALAR": 1, "VEC3": 3, "VEC4": 4, "MAT4": 16}[a["type"]]
    return np.frombuffer(blob, np.float32, a["count"] * c, v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, c).astype(float)


def quat(m):  # matriz de giro -> quaternion
    t = m[0, 0] + m[1, 1] + m[2, 2]
    q = np.array([m[2, 1] - m[1, 2], m[0, 2] - m[2, 0], m[1, 0] - m[0, 1], 1 + t])
    if np.linalg.norm(q) < 1e-3:
        w, v = np.linalg.eigh(np.block([[m + m.T - t * np.eye(3), np.zeros((3, 1))], [np.zeros((1, 3)), np.array([[t]])]]))
        q = v[:, -1]
    return q / np.linalg.norm(q)


saida = {"ossos": OSSOS, "repouso": {}, "clipes": {}}
for k, nomes in QUERO.items():
    doc, blob = le(sys.argv[k])
    nos = doc["nodes"]
    pai = {c: i for i, n in enumerate(nos) for c in n.get("children", [])}
    onde = {n["name"]: i for i, n in enumerate(nos)}
    pele = doc["skins"][0]
    bind = {j: np.linalg.inv(m.reshape(4, 4).T) for j, m in zip(pele["joints"], dado(doc, blob, pele["inverseBindMatrices"]))}
    rest = {}
    for o in OSSOS:
        m = bind[onde[o]]
        r = m[:3, :3] / np.linalg.norm(m[:3, :3], axis=0)
        rest[o] = quat(r)
        saida["repouso"][o] = np.round(m[:3, 3], 4).tolist()
    for an in doc["animations"]:
        if an["name"] not in nomes:
            continue
        fim = max(doc["accessors"][s["input"]]["max"][0] for s in an["samplers"])
        ts = np.arange(0, fim + 1e-4, 1 / 30)
        loc = {}
        for c in an["channels"]:
            s = an["samplers"][c["sampler"]]
            x, y = dado(doc, blob, s["input"])[:, 0], dado(doc, blob, s["output"])
            path = c["target"]["path"]
            if path == "rotation":
                for i in range(1, len(y)):
                    if y[i] @ y[i - 1] < 0:
                        y[i] = -y[i]
            v = np.stack([np.interp(ts, x, y[:, j]) for j in range(y.shape[1])], 1)
            loc[(c["target"]["node"], path)] = v / np.linalg.norm(v, axis=1, keepdims=True) if path == "rotation" else v
        pronto = {}

        def mundo(i):
            if i in pronto:
                return pronto[i]
            n = nos[i]
            r = loc.get((i, "rotation"), np.tile(n.get("rotation", [0, 0, 0, 1]), (len(ts), 1)).astype(float))
            t = loc.get((i, "translation"), np.tile(n.get("translation", [0, 0, 0]), (len(ts), 1)).astype(float))
            if i in pai:
                pr, pt = mundo(pai[i])
                r, t = mul(pr, r), pt + gira(pr, t)
            pronto[i] = (r, t)
            return pronto[i]

        giros = np.stack([mul(mundo(onde[o])[0], np.broadcast_to(inv(rest[o]), (len(ts), 4))) for o in OSSOS], 1)
        anda = mundo(onde["pelvis"])[1] - bind[onde["pelvis"]][:3, 3]
        saida["clipes"][an["name"]] = {
            "n": len(ts),
            "giros": base64.b64encode(np.round(giros * 32767).astype("<i2").tobytes()).decode(),
            "anda": np.round(anda, 4).ravel().tolist(),
        }
json.dump(saida, open(sys.argv[3], "w"), separators=(",", ":"))
print({n: c["n"] for n, c in saida["clipes"].items()})
