"""Os moldes de roupa do estilo figura de anime (ADR-117): camisa, calça, manga, casaco, túnica, bota e luva.

Todas as roupas passam por aqui. Cada molde é uma casca do corpo ou um pano em volta dele (`figura.wrap`), com
folga, pregas e barra; o que cada roupa acrescenta depois se assenta por cima (`figura.assenta`).
"""

import math

import numpy as np

import figura as F
from base import *  # noqa: F403
from figura import cord, crease, mesh, nova, skin_of, wrap


def soft(material):
    """É pano, e não metal, laca ou vidro?"""
    node = next(n for n in material.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    return node.inputs["Metallic"].default_value < 0.5 and node.inputs["Roughness"].default_value > 0.45


def height(z):
    """Altura no corpo novo de uma medida do boneco antigo."""
    return float(np.interp(z, [a for a, _ in F.torso_z(F.pose())], [b for _, b in F.torso_z(F.pose())]))


def thigh(b):
    """Quanto da perna já desceu, de 0 no quadril a 1 no pé, na posição de repouso (vale em qualquer pose)."""
    head = F.DADOS["head"].astype(float) * F.ALTURA
    top, low = head[F.OSSO["upperleg01.L"]][2], head[F.OSSO["foot.L"]][2]
    return (top - b.rest[:, 2]) / (top - low)


def reach(b):
    """O mesmo para o braço: 0 no ombro, 1 no pulso."""
    head = F.DADOS["head"].astype(float) * F.ALTURA
    a, c = head[F.OSSO["upperarm01.L"]], head[F.OSSO["wrist.L"]]
    p = b.rest * [1, 1, 1]
    p = np.c_[np.abs(p[:, 0]), p[:, 1], p[:, 2]]
    return (p - a) @ (c - a) / ((c - a) @ (c - a))


def torso(cloth, legs, boots, pose, wide=0.0, squash=0.8):
    b = F.pose()
    if legs is not None:
        trousers(legs, boots, pose)
    low, top = height(0.56), b.j["neck01"][2]
    off = 0.022 + max(0, wide) * 0.7
    pano = soft(cloth)
    fold = None
    if pano:
        side, small = crease(12, 6, 0.010, 2), crease(26, 14, 0.003, 5)
        waist = height(0.84)
        fold = lambda p: side(p) * (0.35 + 0.65 * math.exp(-(((p.z - waist) / 0.16) ** 2))) + small(p)  # noqa: E731
    mask = b.trunk & (b.rest[:, 2] < (F.DADOS["head"][F.OSSO["neck01"]][2] * F.ALTURA + 0.012)) & (thigh(b) < 0.08)
    skin_of(mask, cloth, lambda p: off + 0.012 * max(0, min(1, (low + 0.18 - p[2]) / 0.2)), flat=16, fold=fold, thick=0.010, cut=lambda c: c.z < height(0.68 if b.seated else 0.60) + 0.03 * abs(c.x))
    # gola rente
    n = b.j["neck01"]
    c = (0.0, float((b.j["neck01"][1] + b.j["neck03"][1]) / 2))
    wrap([(top + 0.028, 0.018), (top - 0.03, 0.036)], cloth, mask="pescoco", center=c, thick=0.012)


def trousers(legs, boots, pose):
    b = F.pose()
    t = thigh(b)
    pano = soft(legs)
    knee, ankle, small = crease(16, 30, 0.009, 1), crease(20, 34, 0.010, 4), crease(24, 12, 0.003, 7)
    fold = None
    if pano:
        spots = [(b.j[f"lowerleg01.{s}"], b.j[f"foot.{s}"], b.j[f"upperleg01.{s}"]) for s in "LR"]

        def fold(p):
            v = np.array(p)
            k = max(math.exp(-(np.linalg.norm(v - j) / 0.17) ** 2) for j, _, _ in spots)
            h_ = max(math.exp(-(np.linalg.norm(v - j) / 0.2) ** 2) for _, _, j in spots)
            f = max(math.exp(-(np.linalg.norm(v - j) / 0.16) ** 2) for _, j, _ in spots)
            return knee(p) * (k + 0.6 * h_) + ankle(p) * f + small(p)

    mask = (b.arm < 0.1) & (b.rest[:, 2] < F.DADOS["head"][F.OSSO["spine03"]][2] * F.ALTURA) & (t < 1.02)
    skin_of(mask, legs, 0.014 if pano else 0.01, flat=5, fold=fold)
    boot(boots)


def boot(material, tall=0.56, sole=None, low=False, sock=None):
    """Bota de cano alto ou, com `low`, sapato baixo: cano da perna, pé com bico, sola e salto."""
    b = F.pose()
    t = thigh(b)
    parts = []
    rub = sole or mat("#1d1512", 0.6)
    if not low:
        fold = None
        if soft(material):
            ring = crease(10, 40, 0.010, 3)
            feet = [b.j[f"foot.{s}"] for s in "LR"]
            fold = lambda p: ring(p) * max(math.exp(-(np.linalg.norm(np.array(p) - f) / 0.17) ** 2) for f in feet)  # noqa: E731
        parts.append(skin_of((b.leg > 0.5) & (t > tall) & (t < 1.035), material, lambda p: 0.026, flat=6, fold=fold, thick=0.014))
        if not b.seated:  # a dobra no alto do cano
            top = max(v.co.z for v in parts[-1].data.vertices)
            for tag, side in (("L", 1), ("R", -1)):
                knee, foot = b.j[f"lowerleg01.{tag}"], b.j[f"foot.{tag}"]
                c = knee + (foot - knee) * (knee[2] - top) / (knee[2] - foot[2])
                parts.append(wrap([(top + 0.012, 0.030), (top - 0.02, 0.042), (top - 0.075, 0.038)], material, mask=f"perna{side}", center=(float(c[0]), float(c[1])), thick=0.012))
    elif sock:
        parts.append(skin_of((b.leg > 0.5) & (t > 0.70) & (b.foot < 0.75), sock, 0.014, flat=3))
    for tag, side in (("L", 1), ("R", -1)):
        ankle = b.j[f"foot.{tag}"]
        ahead = b.end[f"foot.{tag}"] - ankle
        ahead = np.array([ahead[0], ahead[1], 0]) if np.hypot(*ahead[:2]) > 1e-3 else np.array([0, -1, 0])
        ahead /= np.linalg.norm(ahead)
        across = np.array([-ahead[1], ahead[0], 0])
        ground = ankle[2] - (F.DADOS["head"][F.OSSO["foot.L"]][2] * F.ALTURA + F.SOLA) + 0.012
        rows = ((-0.092, 0.016, 0.055, 0.035), (-0.084, 0.050, 0.150, 0.03), (-0.040, 0.066, 0.230 if not low else 0.185, 0.026), (0.030, 0.068, 0.230 if not low else 0.185, 0.022), (0.095, 0.064, 0.160 if not low else 0.145, 0.016), (0.155, 0.071, 0.104, 0.010), (0.215, 0.073, 0.080, 0.007), (0.270, 0.060, 0.066, 0.007), (0.308, 0.034, 0.048, 0.010), (0.322, 0.008, 0.030, 0.018))
        n = fine(36, 16)
        verts = []
        for y, w, high, base_ in rows:
            for k in range(n):
                a = 2 * math.pi * k / n
                x = math.copysign(abs(math.cos(a)) ** 0.8, math.cos(a)) * w
                z = base_ + (high - base_) * (0.5 + 0.5 * math.copysign(abs(math.sin(a)) ** 0.8, math.sin(a)))
                p = np.array([ankle[0], ankle[1], ground]) + ahead * y + across * x
                verts.append((p[0], p[1], ground + z))
        count = len(rows)
        faces = [(i * n + k, (i + 1) * n + k, (i + 1) * n + (k + 1) % n, i * n + (k + 1) % n) for i in range(count - 1) for k in range(n)]
        faces += [tuple(range(n)), tuple(range(count * n - 1, (count - 1) * n - 1, -1))]
        parts.append(mesh(verts, faces, material, "pe", sub=fine(2, 1)))
        verts = []
        for y, w, _, base_ in rows:
            for q in (-1, 1):
                p = np.array([ankle[0], ankle[1], 0]) + ahead * (y * 1.03) + across * (q * (w + 0.006))
                verts.append((p[0], p[1], ground + base_ + 0.004))
        parts.append(mesh(verts, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(count - 1)], rub, "sola", sub=fine(2, 1), thick=0.022, offset=0))
        if not low:
            at = np.array([ankle[0], ankle[1], ground + 0.002]) - ahead * 0.045
            parts.append(nova(box(tuple(at), (0.10, 0.088, 0.045), rub, (0, 0, math.degrees(math.atan2(ahead[0], -ahead[1]))), 0.01)))
    for o in parts:
        if o:
            o["bota"] = 1


def shoes(pose, upper, sole="#f4f1ea", sock=None):
    """Troca a bota por um tênis ou sapato baixo."""
    for o in [o for o in bpy.data.objects if o.get("bota") and not o.get("fixo") and not o.get("camada")]:
        bpy.data.objects.remove(o)
    top = mat(upper, 0.5) if isinstance(upper, str) else upper
    boot(top, sole=mat(sole, 0.6), low=True, sock=(mat(sock, 0.75) if isinstance(sock, str) else sock) if sock else None)


def sleeves(cloth, pose, radius=0.14):
    b = F.pose()
    off = 0.018 + max(0, radius - 0.12) * 0.75
    fold = None
    if soft(cloth):
        bend, small = crease(15, 15, 0.012, 3), crease(30, 22, 0.003, 9)
        elbows = [b.j[f"lowerarm01.{s}"] for s in "LR"] + [b.j[f"wrist.{s}"] for s in "LR"]
        fold = lambda p: bend(p) * (0.35 + 0.85 * max(math.exp(-(np.linalg.norm(np.array(p) - e) / 0.14) ** 2) for e in elbows)) + small(p)  # noqa: E731
    r = reach(b)
    mask = (b.arm > 0.16) & (r < 0.965) & (b.hand < 0.7)
    skin_of(mask, cloth, off, flat=6, fold=fold, thick=0.012)


def short_sleeves(P, cloth, pose, radius=0.17, reach_=0.6, trim=None):
    b = F.pose()
    r = reach(b)
    off = 0.026 + max(0, radius - 0.15) * 0.7
    bend = crease(14, 9, 0.009, 3) if soft(cloth) else None
    skin_of((b.arm > 0.16) & (r < reach_ * 0.52), cloth, lambda p: off, flat=4, fold=bend, thick=0.010)
    if trim:
        skin_of((b.arm > 0.5) & (r < reach_ * 0.53) & (r > reach_ * 0.42), trim, off + 0.008, flat=4, thick=0.012)


def shorts(P, cloth, pose, trim=None):
    b = F.pose()
    t = thigh(b)
    hang = crease(12, 6, 0.012, 2) if soft(cloth) else None
    skin_of((b.arm < 0.1) & (b.rest[:, 2] < F.DADOS["head"][F.OSSO["spine03"]][2] * F.ALTURA) & (t < 0.36), cloth, lambda p: 0.040, flat=6, fold=hang, thick=0.012)


def body(P, pose):
    """Pele por baixo da roupa: braços, pernas e peito, para mangas curtas, bermudas e coletes."""
    b = F.pose()
    top = F.DADOS["head"][F.OSSO["neck01"]][2] * F.ALTURA
    skin_of((b.hand < 0.6) & (b.rest[:, 2] < top) & (b.foot < 0.9), P.tint(0.5), 0.0, flat=4)


def fists(material, pose, grow=1.0):
    b = F.pose()
    skin_of((b.arm > 0.5) & (reach(b) > 0.945), material, 0.0 if grow <= 1.0 else 0.012 + (grow - 1.12) * 0.1, sub=1, flat=0 if grow <= 1 else 1)


def head(P):
    """Cabeça e orelhas: a cor da pele vezes o rubor."""
    tone = F.painted(P)
    F.skull(tone)
    plain = P.tint(0.5)
    for side in (-1, 1):
        at = F.at_head((side * 0.378, 0.02, 0.36))
        nova(ball(tuple(at), (0.018 * F.H, 0.055 * F.H, 0.095 * F.H), plain, (0, side * 10, side * 14)))
        nova(ball(tuple(at + np.array([side * 0.010, -0.012, 0.004]) * F.H), (0.016 * F.H, 0.034 * F.H, 0.062 * F.H), plain, (0, side * 10, side * 22)))


def neck(P):
    """O pescoço vai por baixo da roupa: a gola passa na frente dele."""
    b = F.pose()
    plain = P.tint(0.5)
    low, top = b.j["neck01"], b.j["neck03"]
    skin_of((b.arm < 0.2) & (b.verts[:, 2] > low[2] - 0.20) & (b.verts[:, 2] < b.chin[2] - 0.012), plain, 0.0)
    y = float(low[1] + top[1]) / 2
    nova(tube([(0, low[1] + 0.006, low[2] - 0.03), (0, y + 0.02, (low[2] + b.chin[2]) / 2), (0, top[1] + 0.04, b.chin[2] + 0.04), (0, top[1] + 0.055, b.chin[2] + 0.16)], [0.092, 0.084, 0.083, 0.088], plain, caps=False))


def coat(P, cloth, pose, trim=None, end=0.42, open_front=0.3):
    """Casaco aberto: ombros e costas numa casca só, frente cortada, gola, lapela e saia com pregas."""
    b = F.pose()
    end = height(end) if not b.seated else height(0.5)
    waist, neck = height(0.80), b.j["neck01"][2]
    gap = 0.075 + max(0, open_front - 0.22) * 0.6
    side = crease(12, 7, 0.009, 6) if soft(cloth) else None
    mask = b.trunk & (b.rest[:, 2] < F.DADOS["head"][F.OSSO["neck01"]][2] * F.ALTURA + 0.02) & (thigh(b) < 0.02)
    front = lambda z: gap + 0.05 * max(0, min(1, (neck - z) / max(neck - waist, 0.1)))  # noqa: E731
    skin_of(mask, cloth, 0.052, flat=16, fold=side, thick=0.012, cut=lambda c: (c.y < 0 and abs(c.x) < front(c.z)) or c.z < waist - 0.03)
    opening = lambda z: 0.42 + 0.55 * max(0, waist - z)  # noqa: E731
    mask_ = "tronco" if b.seated else "quadril"
    drop = waist - end
    wrap([(waist + 0.02, 0.054), (waist - 0.10, 0.052), (end, 0.07 + 0.16 * drop)], cloth, mask=mask_, opening=opening, fold=0.03 + 0.06 * drop, count=8, seed=1.3, trim=trim, trim_width=0.008)
    if trim:
        for s in (-1, 1):
            path = []
            for i in range(14):
                z = neck - 0.03 + (waist - neck + 0.03) * i / 13
                p = F.on_body(z, s * front(z), 0.062, mask=mask_)
                path.append(p)
            cord(path, 0.008, trim)
    c = (0.0, float((b.j["neck01"][1] + b.j["neck03"][1]) / 2))
    wrap([(neck + 0.085, 0.052), (neck + 0.01, 0.034)], cloth, mask="pescoco", center=c, opening=0.62, trim=trim, trim_width=0.007)


def lapel(cloth, trim=None, wide=1.0, low=0.86, out=0.066):
    """As duas pontas da gola deitadas no peito, curvas como o corpo."""
    b = F.pose()
    top, end = b.j["neck01"][2] - 0.035, height(low)
    right = ((0.175, 0.0), (0.215, 0.24), (0.160, 0.34), (0.135, 0.62), (0.100, 1.0))
    for s in (-1, 1):
        rows, cols = fine(16, 8), fine(8, 4)
        verts = []
        for i in range(rows):
            t = i / (rows - 1)
            z = top + (end - top) * t
            x0 = 0.070 + 0.018 * t
            x1 = float(np.interp(t, [q for _, q in right], [x for x, _ in right])) * wide
            for k in range(cols):
                u = k / (cols - 1)
                p = F.on_body(z, s * (x0 + (x1 - x0) * u), out + 0.012 * math.sin(u * math.pi), mask="tronco" if b.seated else "quadril")
                verts.append(tuple(p))
        mesh(verts, [(i * cols + k, i * cols + k + 1, (i + 1) * cols + k + 1, (i + 1) * cols + k) for i in range(rows - 1) for k in range(cols - 1)], cloth, "lapela", sub=fine(2, 1), thick=0.008, offset=0)
        if trim:
            cord([verts[i * cols + cols - 1] for i in range(rows)], 0.006, trim)


def robe(cloth, pose, trim=None, flare=0.62):
    """Túnica até os pés; no sofá, até o joelho."""
    b = F.pose()
    waist, neck = height(0.84), b.j["neck01"][2]
    side = crease(11, 6, 0.010, 6) if soft(cloth) else None
    skin_of(b.trunk & (b.rest[:, 2] < F.DADOS["head"][F.OSSO["neck01"]][2] * F.ALTURA + 0.02) & (thigh(b) < 0.0), cloth, 0.036, flat=16, fold=side, thick=0.012, cut=lambda c: c.z < waist - 0.03)
    wide = 0.10 + (flare - 0.42) * 0.7
    if b.seated:
        t = thigh(b)
        skin_of((b.arm < 0.1) & (t > -0.05) & (t < 0.62), cloth, 0.05, flat=6, fold=crease(9, 7, 0.018, 2), thick=0.012)
        wrap([(waist + 0.02, 0.040), (height(0.5), 0.10)], cloth, mask="tronco", fold=0.02, count=9, seed=0.7, trim=trim)
        return
    low = 0.07 if flare > 0.5 else height(0.3)
    wrap([(waist + 0.02, 0.040), (height(0.6), 0.052), (low, wide + 0.03)], cloth, fold=0.050, count=10, seed=0.7, trim=trim, trim_width=0.016)
    c = (0.0, float((b.j["neck01"][1] + b.j["neck03"][1]) / 2))
    wrap([(neck + 0.05, 0.030), (neck - 0.02, 0.036)], cloth, mask="pescoco", center=c, trim=trim)


def belt(color="#5a3820", buckle="#e9c46a", z=0.78):
    b = F.pose()
    at = height(z)
    mask = "tronco" if b.seated else "quadril"
    wrap([(at + 0.030, 0.046), (at - 0.030, 0.048)], mat(color, 0.5), mask=mask, thick=0.012)
    y = float(F.on_body(at, 0, 0.062, mask=mask)[1])
    metal = mat(buckle, 0.25, 1)
    nova(box((0, y - 0.004, at), (0.082, 0.018, 0.078), metal, bevel=0.012))
    nova(box((0, y - 0.013, at), (0.050, 0.014, 0.046), mat(color, 0.5), bevel=0.006))
    nova(box((0.012, y - 0.022, at), (0.05, 0.008, 0.010), metal, bevel=0.003))


def cape(material, width=0.62, length=1.25, top=1.42, flare=0.35):
    """Capa nas costas, presa nos ombros, com pregas que abrem até a barra."""
    material = mat(material, 0.75) if isinstance(material, str) else material
    b = F.pose()
    high = b.j["upperarm01.L"][2] + 0.085
    low = height(top - length) if not b.seated else height(max(0.45, top - length))
    span = high - low
    opening = lambda z: 1.52 - 0.34 * min(1, (high - z) / max(span, 0.1)) * (width / 0.62) ** 0.5  # noqa: E731
    wrap([(high, 0.05), (high - 0.16, 0.085), (low, 0.13 + 0.10 * span * (flare / 0.35))], material, mask="tronco" if b.seated else "quadril", opening=opening, fold=0.05 + 0.035 * span, count=9, seed=2.1, thick=0.014)


def vest(cloth, trim=None, low=0.74, gap=0.085, out=0.044):
    """Colete ou jaqueta curta aberta: a frente cortada e a barra na cintura."""
    b = F.pose()
    end, neck = height(low), b.j["neck01"][2]
    side = crease(13, 8, 0.008, 6) if soft(cloth) else None
    mask = b.trunk & (b.rest[:, 2] < F.DADOS["head"][F.OSSO["neck01"]][2] * F.ALTURA + 0.02) & (thigh(b) < 0.06)
    skin_of(mask, cloth, out, flat=16, fold=side, thick=0.014, cut=lambda c: (c.y < 0 and abs(c.x) < gap) or c.z < end)
    where = "tronco" if b.seated else "quadril"
    if trim:
        for s in (-1, 1):
            cord([F.on_body(neck - 0.03 + (end - neck + 0.03) * i / 13, s * gap, out + 0.014, mask=where) for i in range(14)], 0.008, trim)
        a = [F.on_body(end, x, out + 0.012, mask=where) for x in np.linspace(gap, 0.24, 6)]
        for s in (-1, 1):
            cord([Vector((s * p.x, p.y, p.z)) for p in a], 0.008, trim)


def singlet(cloth, top=1.42, low=0.58, arms=0.30, out=0.018):
    """Regata ou corpete: só o tronco, com as cavas livres e o decote em `top`."""
    b = F.pose()
    high, end = height(top), height(low)
    side = crease(12, 7, 0.007, 2) if soft(cloth) else None
    skin_of((b.arm < arms) & b.trunk & (thigh(b) < 0.10), cloth, out, flat=10, fold=side, thick=0.009, cut=lambda c: c.z > high or (c.z < end and not b.seated))


def skirt(cloth, low=0.3, wide=0.30, trim=None, top=0.86, fold=0.06, count=11):
    """Saia rodada, da cintura até `low`; no sofá, até o meio da coxa."""
    b = F.pose()
    if b.seated:
        t = thigh(b)
        skin_of((b.arm < 0.1) & (t > -0.1) & (t < 0.42), cloth, 0.06, flat=8, fold=crease(9, 7, 0.016, 2), thick=0.012)
        wrap([(height(top), 0.024), (height(0.5), 0.10)], cloth, mask="tronco", fold=0.02, count=count, trim=trim)
        return
    wrap([(height(top), 0.024), (height(0.64), 0.075), (height(low), wide)], cloth, fold=fold, count=count, seed=0.4, trim=trim, trim_width=0.014)
