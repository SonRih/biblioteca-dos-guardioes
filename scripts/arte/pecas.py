"""Peças do Criador de Guardiões (ADR-096): o rosto em partes, cabelos, barbas e acessórios.

Usado por `personagem.py pecas`, junto com `trajes.py` (roupas, chapéus, mãos e costas). Cada função
desenha uma peça sozinha; o app empilha e colore. O que sai em cor neutra recebe a cor da pessoa.
Arte própria: tipos e épocas, nunca personagem conhecido, marca ou símbolo de franquia.
"""

import math
import random

from base import *  # noqa: F403
from herois import GOLD, STEEL

INK = "#17100c"
EYE_X, EYE_Z = 0.255, -0.03


def see_through(color, alpha, rough=0.05):
    """Vidro: deixa ver o que está atrás, com reflexo na frente."""
    material = bpy.data.materials.new(f"vidro {color} {alpha}")
    material.use_nodes = True
    node = next(n for n in material.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    node.inputs["Base Color"].default_value = (*rgb(color), 1)
    node.inputs["Roughness"].default_value = rough
    node.inputs["Alpha"].default_value = alpha
    node.inputs["Coat Weight"].default_value = 1
    return material


def at_eye(side, dx=0.0, dz=0.0, out=0.0):
    """Ponto em volta do olho; `dx` cresce para fora do rosto."""
    return on_face(side * (EYE_X + dx), EYE_Z + dz, out)


def dot(side, dx, dz, out, size, material):
    spot, turn = at_eye(side, dx, dz, out)
    ball(spot, size, material, turn)


def line(side, points, radii, material, out=0.02):
    tube([at_eye(side, x, z, out)[0] for x, z in points], radii, material)


def shine(side, lift=0.0):
    """O brilho fica do mesmo lado nos dois olhos: a luz é uma só."""
    white = mat("#ffffff", 0.3, glow=1.1)
    for dx, dz, out, size in ((0.032, 0.055 + lift, 0.045, (0.03, 0.012, 0.036)), (-0.03, -0.055 + lift, 0.043, (0.014, 0.008, 0.016))):
        spot, turn = on_face(side * EYE_X + dx, EYE_Z + dz, out)
        ball(spot, size, white, turn)


# ---------------------------------------------------------------------------
# Rosto
# ---------------------------------------------------------------------------


def eyes(P, kind):
    ink, iris = mat(INK, 0.08, coat=1), P.tint(0.15, coat=1)
    white = mat("#fbfaf7", 0.25, coat=0.6)
    for side in (-1, 1):
        if kind in ("gota", "cilios") or (kind == "piscada" and side == -1):
            dot(side, 0, 0, -0.012, (0.092, 0.045, 0.128), ink)
            dot(side, 0, -0.052, 0.012, (0.062, 0.03, 0.058), iris)
            shine(side)
        elif kind == "piscada":
            line(side, ((-0.1, -0.03), (0, 0.035), (0.1, -0.03)), [0.018, 0.026, 0.018], ink)
        elif kind == "fechados":
            line(side, ((-0.105, -0.035), (0, 0.055), (0.105, -0.035)), [0.018, 0.028, 0.018], ink)
        elif kind == "sono":
            dot(side, 0, -0.045, -0.012, (0.088, 0.04, 0.06), ink)
            dot(side, 0, -0.06, 0.01, (0.055, 0.03, 0.035), iris)
            line(side, ((-0.12, 0.0), (0, 0.012), (0.12, -0.012)), [0.018, 0.028, 0.016], ink, 0.03)
        elif kind in ("anime", "serio", "felino"):
            tall = 0.112 if kind == "serio" else 0.146
            drop = -0.022 if kind == "serio" else 0
            dot(side, 0.005, drop, -0.018, (0.124, 0.045, tall), white)
            dot(side, -0.012, drop - 0.004, 0.008, (0.092, 0.036, tall * 0.86), iris)
            if kind == "felino":
                dot(side, -0.012, drop, 0.03, (0.018, 0.02, 0.1), ink)
            else:
                dot(side, -0.012, drop + 0.006, 0.03, (0.05, 0.02, tall * 0.5), ink)
            shine(side, drop)
            lid = ((-0.128, 0.035), (-0.06, 0.066), (0.06, 0.098), (0.15, 0.108)) if kind == "serio" else ((-0.128, 0.05), (-0.055, 0.132), (0.055, 0.142), (0.142, 0.062), (0.178, 0.088))
            line(side, lid, [0.014, 0.026, 0.032, 0.022, 0.006][: len(lid)], ink, 0.028)
        elif kind == "coracao":
            outline = []
            for i in range(28):
                a = i / 28 * 2 * math.pi
                outline.append((0.0068 * 16 * math.sin(a) ** 3, 0.0068 * (13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a))))
            spot, turn = at_eye(side, 0, 0.0, 0.02)
            plate(outline, 0.03, mat("#ff3b5c", 0.15, coat=1, glow=0.4), spot, [math.degrees(v) for v in turn], 0.014)
        if kind == "cilios":
            for dx, dz in ((0.0, 0.0), (0.035, -0.05)):
                line(side, ((0.075 + dx, 0.07 + dz), (0.155 + dx, 0.13 + dz)), [0.018, 0.006], ink, 0.025)


def brows(P, kind):
    hair = P.tint(0.6)
    shapes = {
        "arco": ((0.14, 0.185), (0.26, 0.225), (0.38, 0.185)),
        "reta": ((0.12, 0.2), (0.26, 0.212), (0.4, 0.2)),
        "brava": ((0.11, 0.135), (0.25, 0.2), (0.4, 0.25)),
        "grossa": ((0.12, 0.185), (0.26, 0.225), (0.4, 0.185)),
        "fina": ((0.13, 0.19), (0.27, 0.245), (0.4, 0.19)),
        "triste": ((0.13, 0.25), (0.26, 0.222), (0.39, 0.155)),
        "torta": ((0.14, 0.15), (0.26, 0.225), (0.38, 0.185)),
        "cortada": ((0.12, 0.185), (0.26, 0.225), (0.4, 0.185)),
    }
    grow = {"grossa": 1.75, "fina": 0.55, "brava": 1.25, "reta": 1.2}.get(kind, 1)
    for side in (-1, 1):
        lift = 0.035 if kind == "torta" and side == 1 else 0
        spots = [on_face(side * x, z + lift, 0.018)[0] for x, z in shapes[kind]]
        radii = [0.022 * grow, 0.032 * grow, 0.018 * grow]
        if kind == "cortada" and side == 1:
            tube([on_face(side * x, z, 0.018)[0] for x, z in ((0.12, 0.185), (0.2, 0.213), (0.265, 0.222))], [0.022, 0.03, 0.03], hair)
            tube([on_face(side * x, z, 0.018)[0] for x, z in ((0.325, 0.212), (0.4, 0.18))], [0.026, 0.014], hair)
        else:
            tube(spots, radii, hair)


def mouth(P, kind):
    lip, inside, white = mat("#6b2a20", 0.5), mat("#5c1a17", 0.5), mat("#ffffff", 0.3)

    def curve(points, radii, material=lip, out=0.004):
        tube([on_face(x, z, out)[0] for x, z in points], radii, material)

    def oval(x, z, out, size, material):
        spot, turn = on_face(x, z, out)
        ball(spot, size, material, turn)

    smile = [(x, -0.27 - 0.055 * (1 - (x / 0.13) ** 2)) for x in (-0.13, -0.065, 0, 0.065, 0.13)]
    if kind == "aberta":
        oval(0, -0.3, -0.02, (0.12, 0.035, 0.085), inside)
        oval(0, -0.255, 0.004, (0.085, 0.02, 0.026), white)
    elif kind == "sorriso":
        curve(smile, [0.012, 0.018, 0.019, 0.018, 0.012])
    elif kind == "torta":
        curve([(x, z + 0.05 * x / 0.13) for x, z in smile], [0.012, 0.018, 0.019, 0.018, 0.012])
    elif kind == "dentes":
        oval(0, -0.29, -0.016, (0.165, 0.034, 0.078), lip)
        oval(0, -0.29, -0.004, (0.145, 0.034, 0.06), white)
        curve([(-0.13, -0.29), (0, -0.294), (0.13, -0.29)], 0.006, mat("#b9aaa0", 0.5), 0.028)
        for x in (-0.08, -0.027, 0.027, 0.08):
            curve([(x, -0.245), (x, -0.335)], 0.005, mat("#b9aaa0", 0.5), 0.028)
    elif kind == "seria":
        curve([(-0.085, -0.29), (0, -0.287), (0.085, -0.29)], [0.012, 0.018, 0.012])
    elif kind == "surpresa":
        oval(0, -0.3, -0.012, (0.062, 0.035, 0.078), lip)
        oval(0, -0.3, 0.004, (0.045, 0.03, 0.06), mat("#3c0f0d", 0.5))
    elif kind == "triste":
        curve([(x, -0.335 + 0.055 * (1 - (x / 0.12) ** 2)) for x in (-0.12, -0.06, 0, 0.06, 0.12)], [0.012, 0.018, 0.019, 0.018, 0.012])
    elif kind == "lingua":
        oval(0.035, -0.345, 0.0, (0.05, 0.034, 0.062), mat("#ef6a74", 0.35, coat=0.6))
        curve(smile, [0.012, 0.018, 0.019, 0.018, 0.012], out=0.012)
    elif kind == "presas":
        curve(smile, [0.012, 0.018, 0.019, 0.018, 0.012])
        for side in (-1, 1):
            curve([(side * 0.068, -0.3), (side * 0.064, -0.362)], [0.021, 0.003], white, 0.02)
    elif kind == "batom":
        red = mat("#c2273f", 0.18, coat=1)
        for side in (-1, 1):
            oval(side * 0.034, -0.272, 0.006, (0.05, 0.026, 0.024), red)
        oval(0, -0.306, 0.004, (0.062, 0.03, 0.028), red)
        curve([(-0.085, -0.284), (0, -0.29), (0.085, -0.284)], [0.004, 0.007, 0.004], mat("#6e1322", 0.4), 0.03)


def mark(P, kind):
    def oval(x, z, size, material, out=0.0):
        spot, turn = on_face(x, z, out)
        ball(spot, size, material, turn)

    if kind != "limpo":
        for side in (-1, 1):
            oval(side * 0.42, -0.2, (0.1, 0.022, 0.06), mat("#e8765e", 0.6), -0.012)
    if kind == "sardas":
        rnd = random.Random(4)
        for side in (-1, 1):
            for i in range(7):
                a = i * 2.4
                r = 0.03 + 0.075 * math.sqrt(i / 7)
                size = rnd.uniform(0.009, 0.014)
                oval(side * (0.36 + math.cos(a) * r), -0.165 + math.sin(a) * r * 0.55, (size, 0.006, size), mat("#9a4f2c", 0.7), 0.012)
        for x in (-0.05, 0.045):
            oval(x, -0.07, (0.011, 0.006, 0.011), mat("#9a4f2c", 0.7), 0.004)
    elif kind == "cicatriz":
        pink = mat("#b8453a", 0.45)
        tube([on_face(x, z, 0.004)[0] for x, z in ((-0.36, 0.31), (-0.31, 0.12), (-0.24, -0.22))], [0.004, 0.017, 0.004], pink)
        for x, z in ((-0.335, 0.2), (-0.262, -0.13)):
            tube([on_face(x - 0.045, z - 0.012, 0.006)[0], on_face(x + 0.045, z + 0.012, 0.006)[0]], 0.009, pink)
    elif kind == "curativo":
        strip, pad = mat("#f3cfa2", 0.6), mat("#fff3df", 0.7)
        for a, b, material, r in (((-0.17, -0.055), (0.17, -0.095), strip, 0.05), ((-0.055, -0.068), (0.055, -0.08), pad, 0.054)):
            tube([on_face(a[0], a[1], 0.005)[0], Vector((0, -0.745, HEAD.z - 0.075)), on_face(b[0], b[1], 0.005)[0]], r, material)
    elif kind == "pintura":
        for side in (-1, 1):
            for i in range(2):
                z = -0.145 - i * 0.075
                tube([on_face(side * x, z + dz, 0.0)[0] for x, dz in ((0.27, 0), (0.4, -0.004), (0.53, 0.022))], [0.024, 0.027, 0.01], P.tint(0.6))
    elif kind == "pinta":
        oval(0.24, -0.275, (0.018, 0.01, 0.018), mat("#2a140d", 0.6), 0.004)
    elif kind == "circuito":
        cyan = mat("#3fe0ff", 0.3, glow=2.2)
        for side in (-1, 1):
            path = ((0.6, 0.02), (0.47, -0.12), (0.47, -0.24), (0.36, -0.33))
            tube([on_face(side * x, z, 0.002)[0] for x, z in path], 0.011, cyan, bezier=False)
            oval(side * 0.36, -0.33, (0.026, 0.012, 0.026), cyan, 0.004)
            tube([on_face(side * x, z, 0.002)[0] for x, z in ((0.5, -0.09), (0.36, -0.13))], 0.009, cyan, bezier=False)


# ---------------------------------------------------------------------------
# Cabelo e barba
# ---------------------------------------------------------------------------


def spike(P, h, base, tip, radius, bend=(0, 0, 0)):
    base, tip = Vector(base), Vector(tip)
    middle = base.lerp(tip, 0.5) + Vector(bend)
    tube([base, middle, tip], [radius, radius * 0.72, 0.008], h)


def hair(P, kind):
    """Como em `personagem.hair`: `base` cabe em qualquer chapéu, `mechas` em capuz, `volume` só sem chapéu."""
    h, name, layer = P.tint(0.42), f"cabelo-{kind}", P.layer
    long_back = {"ondulado": -0.7, "dread": -0.7, "chanel": -0.7, "mullet": -0.6, "rabo": -0.55, "samurai": -0.5, "maria": -0.6, "nago": -0.65}
    with layer(f"{name}-tras"):
        if kind == "ondulado":
            for i in range(11):
                a = math.pi * (0.02 + 0.96 * i / 10)
                x, y = math.cos(a) * 0.7, 0.05 + math.sin(a) * 0.44
                sway = 0.07 * (1 if i % 2 else -1)
                tube([(x, y, 2.2), (x * 1.12 + sway, y + 0.06, 1.8), (x * 1.04 - sway, y + 0.08, 1.45), (x * 1.12 + sway, y + 0.04, 1.2)], [0.2, 0.22, 0.2, 0.05], h)
        elif kind == "dread":
            for row in range(2):
                for i in range(11):
                    a = math.pi * (-0.04 + 1.08 * i / 10)
                    x, y = math.cos(a) * (0.7 - row * 0.12), 0.06 + math.sin(a) * (0.44 - row * 0.1)
                    tube([(x, y, 2.25), (x * 1.1, y + 0.05, 1.75), (x * 1.08, y + 0.05, 1.22 + 0.09 * math.sin(i * 2.3 + row))], [0.085, 0.08, 0.055], h)
        elif kind == "chanel":
            for i in range(11):
                a = math.pi * (0.0 + 1.0 * i / 10)
                x, y = math.cos(a) * 0.72, 0.02 + math.sin(a) * 0.46
                tube([(x, y, 2.25), (x * 1.13, y + 0.04, 1.86), (x * 1.0, y, 1.56)], [0.2, 0.22, 0.08], h)
        elif kind == "mullet":
            for i in range(9):
                a = math.pi * (0.1 + 0.8 * i / 8)
                x, y = math.cos(a) * 0.6, 0.1 + math.sin(a) * 0.4
                tube([(x, y, 2.05), (x * 1.05, y + 0.12, 1.66), (x * 1.2, y + 0.22, 1.36 + 0.05 * math.sin(i * 2))], [0.17, 0.15, 0.01], h)
        elif kind == "rabo":
            tube([(0.0, 0.62, 2.72), (0.42, 0.86, 2.98), (0.98, 0.8, 2.62), (1.06, 0.68, 2.02), (0.86, 0.6, 1.56)], [0.12, 0.25, 0.29, 0.22, 0.02], h)
            tube([(0.05, 0.64, 2.7), (0.7, 0.8, 2.76), (1.2, 0.7, 2.24), (1.16, 0.6, 1.78)], [0.1, 0.2, 0.18, 0.01], h)
        elif kind == "maria":
            for side in (-1, 1):
                tube([(side * 0.66, 0.1, 2.42), (side * 1.02, 0.12, 2.5), (side * 1.2, 0.06, 2.06), (side * 1.08, 0.0, 1.52)], [0.12, 0.23, 0.24, 0.02], h)
    with layer(f"{name}-base"):
        if kind == "raspado":  # máquina baixa: a pele aparece por baixo
            h = see_through(P.NEUTRAL, 0.72, 0.95)
            h["tinge"] = 1
        thin = {"raspado": 0.018, "undercut": 0.02, "nago": 0.03}.get(kind, 0.06)
        front = {"raspado": 0.38, "topete": 0.44, "social": 0.4, "samurai": 0.44, "rabo": 0.44, "nago": 0.44, "undercut": 0.42}.get(kind, 0.36)
        P.scalp(h, front, long_back.get(kind, -0.45), thick=thin)
        if kind == "samurai":
            for side in (-1, 1):
                P.strands(h, [([(side * 0.5, 0.3, 0.02), (side * 0.6, 0.05, 0.03), (side * 0.6, -0.2, 0.02)], 0.055)])
        if kind == "chanel":
            for side in (-1, 1):
                tube([(side * 0.66, -0.24, 2.3), (side * 0.8, -0.3, 1.9), (side * 0.66, -0.36, 1.6)], [0.14, 0.16, 0.05], h)
        if kind == "ondulado":
            for side in (-1, 1):
                tube([(side * 0.68, -0.2, 2.25), (side * 0.82, -0.26, 1.85), (side * 0.72, -0.28, 1.5), (side * 0.8, -0.26, 1.25)], [0.13, 0.15, 0.13, 0.02], h)
        if kind == "nago":
            for i in range(9):
                x = -0.52 + i * 0.13
                points = []
                for j in range(9):
                    t = j / 8
                    a = math.radians(-58 + 170 * t)
                    r = math.sqrt(max(0.02, 1 - (x / 0.76) ** 2))
                    points.append(HEAD + Vector((x, math.sin(a) * 0.72 * r, math.cos(a) * 0.73 * r)))
                for p, q in zip(points, points[1:]):
                    for t in (0.0, 0.5):
                        ball(p.lerp(q, t), (0.05, 0.06, 0.05), h)
            for i in range(7):
                a = math.pi * (0.08 + 0.84 * i / 6)
                x, y = math.cos(a) * 0.62, 0.1 + math.sin(a) * 0.42
                tube([(x, y, 1.95), (x * 1.08, y + 0.06, 1.6), (x * 1.05, y + 0.06, 1.28)], [0.06, 0.055, 0.03], h)
                ball((x * 1.05, y + 0.06, 1.3), 0.05, mat(GOLD, 0.25, 1))
    with layer(f"{name}-mechas"):
        if kind == "espetado":
            for x, z, lift, lean in ((-0.44, 0.36, -0.16, -0.12), (-0.26, 0.46, -0.24, -0.05), (-0.06, 0.48, -0.3, 0.04), (0.16, 0.47, -0.24, 0.1), (0.36, 0.4, -0.2, 0.14)):
                a, b = on_face(x, z, 0.03)[0], on_face(x + lean, z + lift, 0.09)[0]
                spike(P, h, a, b, 0.13, (0, -0.06, 0.02))
        elif kind == "bagunca":
            for x, z, dx, dz in ((-0.5, 0.32, -0.1, -0.3), (-0.34, 0.44, -0.12, -0.34), (-0.16, 0.5, -0.04, -0.33), (0.04, 0.5, 0.08, -0.36), (0.24, 0.46, 0.1, -0.26), (0.42, 0.36, 0.12, -0.32), (0.55, 0.18, 0.06, -0.34)):
                spike(P, h, on_face(x, z, 0.03)[0], on_face(max(-0.66, min(0.66, x + dx)), z + dz, 0.07)[0], 0.12, (0, -0.07, 0))
        elif kind == "social":
            P.strands(h, [([(-0.36, 0.44, 0.03), (-0.1, 0.52, 0.1), (0.22, 0.5, 0.1), (0.5, 0.3, 0.04)], 0.13), ([(-0.38, 0.42, 0.02), (-0.5, 0.26, 0.05), (-0.58, 0.04, 0.02)], 0.08)])
        elif kind == "topete":
            for x in (-0.36, -0.18, 0, 0.18, 0.36):
                tube([on_face(x, 0.42, 0.02)[0], on_face(x * 1.02, 0.5, 0.22)[0], HEAD + Vector((x * 0.95, -0.42, 0.86 - abs(x) * 0.35)), HEAD + Vector((x * 0.8, -0.05, 0.74 - abs(x) * 0.2))], [0.1, 0.15, 0.17, 0.06], h)
        elif kind in ("ondulado", "chanel"):
            if kind == "chanel":
                for x in (-0.46, -0.33, -0.2, -0.07, 0.07, 0.2, 0.33, 0.46):
                    P.strands(h, [([(x * 0.8, 0.6, 0.04), (x, 0.42, 0.08), (x * 1.04, 0.17, 0.05)], 0.11)])
            else:
                P.strands(h, [([(0.06, 0.6, 0.05), (-0.18, 0.46, 0.09), (-0.42, 0.24, 0.07), (-0.58, -0.02, 0.06)], 0.14), ([(0.1, 0.6, 0.05), (0.3, 0.44, 0.09), (0.5, 0.2, 0.07), (0.6, -0.08, 0.06)], 0.13)])
        elif kind == "dread":
            for x, z, dx, dz in ((-0.5, 0.32, -0.1, -0.36), (-0.36, 0.42, -0.14, -0.3), (0.38, 0.42, 0.14, -0.32), (0.52, 0.3, 0.09, -0.38)):
                P.strands(h, [([(x * 0.7, z + 0.12, 0.04), (x, z, 0.09), (x + dx, z + dz, 0.07)], 0.075)])
        elif kind == "mullet":
            for x in (-0.36, -0.18, 0.0, 0.18, 0.36):
                P.strands(h, [([(x * 0.8, 0.62, 0.03), (x, 0.46, 0.08), (x * 1.06, 0.29, 0.04)], 0.11)])
        elif kind in ("rabo", "maria"):
            P.strands(h, [([(-0.04, 0.6, 0.04), (-0.24, 0.44, 0.07), (-0.46, 0.2, 0.06), (-0.57, -0.12, 0.05)], 0.11), ([(0.02, 0.6, 0.04), (0.2, 0.46, 0.06), (0.42, 0.28, 0.05)], 0.1)])
        elif kind == "undercut":
            P.strands(h, [([(-0.3, 0.6, 0.03), (0.0, 0.6, 0.12), (0.32, 0.42, 0.13), (0.56, 0.1, 0.09)], 0.17), ([(-0.3, 0.5, 0.03), (0.0, 0.5, 0.1), (0.36, 0.3, 0.1), (0.5, 0.02, 0.06)], 0.13)])
    with layer(f"{name}-volume"):
        if kind == "espetado":
            for ring, (count, height, reach, radius) in enumerate(((9, 0.34, 0.66, 0.2), (8, 0.62, 0.7, 0.2), (5, 0.86, 0.72, 0.19))):
                for i in range(count):
                    a = (i + 0.5 * (ring % 2)) / count * 2 * math.pi
                    flat = math.sqrt(max(0.0, 1 - height**2))
                    d = Vector((math.cos(a) * flat, math.sin(a) * flat, height))
                    if d.y < -0.45 and ring == 0:
                        continue
                    spike(P, h, HEAD + d * 0.6, HEAD + d * (1.12 + 0.12 * math.sin(i * 2.1 + ring)) + Vector((0, 0.1, 0.12)), radius)
        elif kind == "bagunca":
            rnd = random.Random(11)
            for i in range(34):
                z = 1 - 1.1 * (i + 0.5) / 34
                r, a = math.sqrt(max(0, 1 - z * z)), i * 2.39996
                d = Vector((math.cos(a) * r, math.sin(a) * r, z))
                if d.y < -0.35 and z < 0.6:
                    continue
                side = Vector((rnd.uniform(-0.2, 0.2), 0.08, rnd.uniform(-0.12, 0.1)))
                spike(P, h, HEAD + d * 0.6, HEAD + d * 0.98 + side, 0.19)
        elif kind == "social":
            for i in range(5):
                y = -0.3 + i * 0.17
                tube([HEAD + Vector((-0.4, y, 0.52)), HEAD + Vector((-0.08, y, 0.76)), HEAD + Vector((0.34, y, 0.68)), HEAD + Vector((0.66, y + 0.03, 0.3))], [0.07, 0.13, 0.14, 0.05], h)
        elif kind == "samurai":
            for i in range(9):  # os fios puxados até o coque
                a = math.pi * (0.04 + 0.92 * i / 8)
                tube([HEAD + Vector((math.cos(a) * 0.7, -math.sin(a) * 0.5, 0.42 + 0.06 * math.sin(a))), HEAD + Vector((math.cos(a) * 0.42, -math.sin(a) * 0.26, 0.68)), HEAD + Vector((math.cos(a) * 0.1, 0.08, 0.76))], [0.05, 0.08, 0.06], h)
            ball(HEAD + Vector((0, 0.12, 0.93)), (0.25, 0.23, 0.2), h)
            tube([HEAD + Vector((0.05, 0.12, 1.08)), HEAD + Vector((0.14, 0.2, 1.2)), HEAD + Vector((0.3, 0.26, 1.18))], [0.09, 0.07, 0.01], h)
            lathe([(0.12, -0.03), (0.175, -0.03), (0.175, 0.03), (0.12, 0.03)], mat("#c8231c", 0.5), HEAD + Vector((0, 0.1, 0.78)))
        elif kind == "ondulado":
            ball(HEAD + Vector((0, 0.2, 0.13)), (0.82, 0.74, 0.7), h)
            P.strands(h, [([(-0.3, -0.1, 2.7), (0.05, -0.2, 2.8), (0.45, -0.1, 2.62)], 0.12)])
        elif kind == "chanel":
            ball(HEAD + Vector((0, 0.2, 0.13)), (0.82, 0.74, 0.7), h)
        elif kind == "dread":
            for i in range(26):
                z = 1 - 0.8 * (i + 0.5) / 26
                r, a = math.sqrt(max(0, 1 - z * z)), i * 2.39996
                d = Vector((math.cos(a) * r, math.sin(a) * r, z))
                if d.y < -0.5 and z < 0.6:
                    continue
                tube([HEAD + d * 0.66, HEAD + d * 0.86 + Vector((0, 0.02, 0.05)), HEAD + Vector((d.x * 1.02, d.y * 0.95 + 0.04, d.z * 0.45))], [0.08, 0.085, 0.07], h)
        elif kind == "black":
            for i in range(150):
                z = 1 - 1.25 * (i + 0.5) / 150
                r, a = math.sqrt(max(0, 1 - z * z)), i * 2.39996
                x, y = math.cos(a) * r, math.sin(a) * r
                if y < -0.42 and z < 0.42:
                    continue
                ball(HEAD + Vector((x * 0.98, y * 0.86 + 0.06, z * 0.96 + 0.14)), 0.17, h)
            ball(HEAD + Vector((0, 0.16, 0.2)), (0.94, 0.8, 0.9), h)
        elif kind == "mullet":
            for i in range(9):
                x = -0.44 + i * 0.11
                spike(P, h, HEAD + Vector((x, -0.2, 0.6 - abs(x) * 0.35)), HEAD + Vector((x * 1.15, 0.1, 0.92 - abs(x) * 0.3)), 0.15)
        elif kind == "rabo":
            lathe([(0.1, -0.05), (0.17, -0.05), (0.17, 0.05), (0.1, 0.05)], mat(GOLD, 0.25, 1), HEAD + Vector((0.1, 0.62, 0.66)), (-52, 30, 0))
        elif kind == "maria":
            for side in (-1, 1):
                ball((side * 0.74, 0.1, 2.44), (0.1, 0.12, 0.12), mat("#ff7fa8", 0.4, coat=0.5))
        elif kind == "undercut":
            for i in range(6):
                y = -0.34 + i * 0.15
                tube([HEAD + Vector((-0.34, y, 0.56)), HEAD + Vector((0.02, y + 0.02, 0.86)), HEAD + Vector((0.44, y, 0.7)), HEAD + Vector((0.72, y + 0.04, 0.3))], [0.1, 0.17, 0.17, 0.04], h)


def beard(P, kind):
    hair_mat = P.tint(0.5)
    if kind == "cavanhaque":
        for side in (-1, 1):
            tube([on_face(side * x, z, o)[0] for x, z, o in ((0.02, -0.2, 0.045), (0.13, -0.23, 0.055), (0.16, -0.36, 0.045), (0.08, -0.46, 0.05))], [0.035, 0.045, 0.04, 0.05], hair_mat)
        tube([on_face(0, -0.42, 0.03)[0], Vector((0, -0.64, 1.52)), Vector((0, -0.62, 1.36))], [0.1, 0.09, 0.015], hair_mat)
    elif kind == "cerrada":
        P.whiskers(hair_mat)

        def keep(x, y, z):
            around = min(-0.36 + 0.75 * max(0.0, abs(x) - 0.28) - z, 0.36 - y)
            lips = math.hypot(x * 4.2, (z + 0.45) * 6.5) - 1
            return min(around, lips) if y < -0.2 else around

        shell(HEAD, 0.715, keep, hair_mat, 0.07, (1.02, 0.965, 0.97))
    elif kind == "costeleta":
        for side in (-1, 1):
            tube([on_face(side * x, z, o)[0] for x, z, o in ((0.66, 0.05, 0.02), (0.64, -0.18, 0.05), (0.52, -0.34, 0.07), (0.34, -0.36, 0.05))], [0.06, 0.1, 0.12, 0.02], hair_mat)
    elif kind == "trancada":
        P.whiskers(hair_mat)
        for x in (-0.42, -0.3, -0.17, -0.05, 0.05, 0.17, 0.3, 0.42):
            start, _ = on_face(x * 1.3, -0.4 + 0.36 * abs(x), 0.02)
            tube([start, Vector((x * 0.9, -0.67, 1.55)), Vector((x * 0.3, -0.68, 1.36))], [0.12, 0.13, 0.07], hair_mat)
        for i in range(6):
            t = i / 5
            for side in (-1, 1):
                ball((side * 0.045 * (1 - t * 0.5), -0.7 - 0.02 * t, 1.36 - t * 0.42), (0.085 - 0.03 * t, 0.075, 0.06), hair_mat)
        for z in (1.33, 1.02):
            lathe([(0.03, -0.035), (0.11, -0.035), (0.11, 0.035), (0.03, 0.035)], mat(GOLD, 0.25, 1), (0, -0.7, z), subsurf=0)
    elif kind == "bigodao":
        for side in (-1, 1):
            tube([on_face(side * x, z, o)[0] for x, z, o in ((0.015, -0.19, 0.06), (0.18, -0.235, 0.1), (0.36, -0.2, 0.12), (0.46, -0.08, 0.13), (0.4, -0.02, 0.13))], [0.055, 0.075, 0.05, 0.028, 0.008], hair_mat)
    elif kind == "rala":  # por fazer: só a sombra dos fios
        shade = see_through(P.NEUTRAL, 0.5, 0.95)
        shade["tinge"] = 1

        def keep(x, y, z):
            around = min(-0.26 + 0.8 * max(0.0, abs(x) - 0.3) - z, 0.3 - y)
            lips = math.hypot(x * 4.6, (z + 0.45) * 8) - 1
            return min(around, lips) if y < -0.2 else around

        shell(HEAD, 0.74, keep, shade, 0.006, (1.004, 0.922, 0.922))


# ---------------------------------------------------------------------------
# Óculos, máscaras e orelhas
# ---------------------------------------------------------------------------

LENS_Y, LENS_Z = -0.76, HEAD.z - 0.02


def frame(outline, material, radius=0.026):
    """Armação: a mesma curva nos dois olhos, espelhada, com a ponte e as hastes."""
    for side in (-1, 1):
        points = [(side * x, LENS_Y - 0.03 * (1 - abs(x) / 0.5), LENS_Z + z) for x, z in outline]
        tube([*points, points[0]], radius, material, caps=False, bezier=False)
        edge = max(outline)
        tube([(side * edge[0], LENS_Y, LENS_Z + 0.05), (side * 0.7, -0.4, LENS_Z + 0.05), (side * 0.78, -0.02, LENS_Z + 0.03)], radius * 0.8, material)


def lens(outline, material):
    for side in (-1, 1):
        plate([(side * x, z) for x, z in (outline if side == 1 else outline[::-1])], 0.02, material, (0, LENS_Y - 0.01, LENS_Z), bevel=0.004)


def rounded(cx, w, h, power=2.6, n=36, tilt=0.0):
    """Superelipse: 2 é oval, 4 é quase um retângulo de cantos macios."""
    points = []
    for i in range(n):
        a = i / n * 2 * math.pi
        c, s = math.cos(a), math.sin(a)
        x, z = math.copysign(abs(c) ** (2 / power), c) * w, math.copysign(abs(s) ** (2 / power), s) * h
        points.append((cx + x, z + tilt * x))
    return points


def glint(z=0.05, size=0.09):
    """Um risco de luz em cada lente."""
    white = see_through("#ffffff", 0.55)
    for side in (-1, 1):
        x = side * EYE_X - 0.05
        plate([(x - size * 0.5, z - size), (x - size * 0.1, z - size), (x + size * 0.75, z + size * 0.5), (x + size * 0.35, z + size * 0.5)], 0.004, white, (0, LENS_Y - 0.035, LENS_Z), bevel=0.001)


def glasses(P, kind):
    rim, clear = P.tint(0.3, coat=0.8), see_through("#dff1ff", 0.16)
    gold, dark = mat(GOLD, 0.2, 1), see_through("#0c0d12", 0.94, 0.03)
    if kind == "redondo":
        shape = rounded(0.262, 0.185, 0.185, 2)
        frame(shape, gold, 0.02)
        lens(shape, clear)
        tube([(-0.08, LENS_Y - 0.03, LENS_Z + 0.04), (0, LENS_Y - 0.05, LENS_Z + 0.075), (0.08, LENS_Y - 0.03, LENS_Z + 0.04)], 0.018, gold)
    elif kind in ("quadrado", "escuro"):
        shape = rounded(0.272, 0.205, 0.155, 4, tilt=0.06)
        frame(shape, rim, 0.036)
        lens(shape, clear if kind == "quadrado" else dark)
        if kind == "escuro":
            glint()
        tube([(-0.09, LENS_Y - 0.03, LENS_Z + 0.06), (0.09, LENS_Y - 0.03, LENS_Z + 0.06)], 0.034, rim)
    elif kind == "gatinho":
        shape = [(x, z + (0.11 * max(0, x - 0.26) / 0.2 if z > 0 else 0)) for x, z in rounded(0.265, 0.2, 0.14, 2.8, tilt=0.2)]
        frame(shape, rim, 0.032)
        lens(shape, clear)
        tube([(-0.09, LENS_Y - 0.03, LENS_Z + 0.03), (0.09, LENS_Y - 0.03, LENS_Z + 0.03)], 0.026, rim)
    elif kind == "aviador":
        shape = [(x + (0.035 if z < 0 else 0) * (z / -0.19), z) for x, z in rounded(0.262, 0.2, 0.185, 2.5)]
        frame(shape, gold, 0.016)
        lens(shape, P.tint(0.05, coat=1))
        glint()
        for z in (0.06, 0.125):
            tube([(-0.09, LENS_Y - 0.03, LENS_Z + z), (0.09, LENS_Y - 0.03, LENS_Z + z)], 0.013, gold)
    elif kind == "viseira":
        glow = P.tint(0.15, coat=1)
        node = next(n for n in glow.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        node.inputs["Emission Color"].default_value = (1, 1, 1, 1)
        node.inputs["Emission Strength"].default_value = 0.75
        shell(HEAD, 0.79, lambda x, y, z: min(0.17 - z, z + 0.24, -0.18 - y), glow, 0.05, (1.02, 0.99, 1.0))
        shell(HEAD, 0.83, lambda x, y, z: min(0.25 - z, z - 0.13, 0.1 - y), mat("#17171f", 0.4, coat=0.5), 0.04, (1.01, 0.97, 1.0))
        shell(HEAD, 0.83, lambda x, y, z: min(-0.2 - z, z + 0.32, 0.0 - y), mat("#17171f", 0.4, coat=0.5), 0.04, (1.01, 0.97, 1.0))
        for side in (-1, 1):
            lathe([(0.02, 0), (0.14, 0), (0.15, 0.06), (0.1, 0.1), (0.02, 0.1)], mat("#2a2a38", 0.35, 0.6), HEAD + Vector((side * 0.8, -0.05, 0)), (0, side * 90, 0))
    elif kind == "pixel":
        u = 0.062
        black, white = mat("#101015", 0.4, coat=0.4), mat("#ffffff", 0.4, glow=0.5)
        rows = ("111111111111111", "011111000111111", "001111000011110")
        for r, row in enumerate(rows):
            for c, on in enumerate(row):
                if on == "1":
                    x = (c - 7) * u
                    shiny = (r, c) in ((1, 2), (1, 3), (2, 3), (1, 10), (1, 11), (2, 11))
                    box((x, LENS_Y - 0.03 + abs(x) * 0.2, LENS_Z + 0.07 - r * u), (u, 0.05, u), white if shiny else black, bevel=0.002)
        for side in (-1, 1):
            tube([(side * 0.46, LENS_Y + 0.08, LENS_Z + 0.07), (side * 0.72, -0.35, LENS_Z + 0.06), (side * 0.78, 0, LENS_Z + 0.04)], 0.026, black)
    elif kind == "tapaolho":
        cloth = mat("#17131a", 0.7)
        spot, turn = at_eye(1, 0.0, 0.0, 0.04)
        ball(spot, (0.17, 0.045, 0.175), cloth, turn)
        for path in (((0.2, 0.1), (-0.06, 0.3), (-0.34, 0.45), (-0.5, 0.46)), ((0.36, -0.02), (0.55, 0.0), (0.7, -0.02))):
            tube([on_face(x, z, 0.004)[0] for x, z in path], 0.024, cloth)
    elif kind == "monoculo":
        shape = rounded(0.262, 0.19, 0.19, 2)
        points = [(x, LENS_Y - 0.01, LENS_Z + z) for x, z in shape]
        tube([*points, points[0]], 0.024, gold, caps=False, bezier=False)
        plate(shape, 0.02, clear, (0, LENS_Y - 0.01, LENS_Z), bevel=0.004)
        tube([(0.44, LENS_Y, LENS_Z - 0.06), (0.62, -0.62, 1.72), (0.52, -0.5, 1.5), (0.36, -0.42, 1.36)], 0.01, gold)
    elif kind == "aventureiro":
        leather, brass = P.tint(0.6), mat("#c08a3a", 0.3, 1)
        shell(HEAD, 0.785, lambda x, y, z: min(z - 0.34, 0.54 - z), leather, 0.03, (1.02, 0.97, 0.98))
        for side in (-1, 1):
            spot = HEAD + Vector((side * 0.25, -0.73, 0.33))
            lathe([(0.02, 0), (0.2, 0), (0.22, 0.05), (0.19, 0.12), (0.02, 0.12)], brass, spot, (112, 0, side * 14))
            lathe([(0.01, 0.1), (0.155, 0.1), (0.14, 0.15), (0.01, 0.16)], mat("#66d9e8", 0.05, 0.2, coat=1, glow=0.25), spot, (112, 0, side * 14))
        tube([HEAD + Vector((-0.07, -0.83, 0.35)), HEAD + Vector((0.07, -0.83, 0.35))], 0.03, brass)


def mask(P, kind):
    cloth = P.tint(0.7)
    if kind == "ninja":
        shell(HEAD, 0.735, lambda x, y, z: -0.17 - z - 0.12 * max(0, y), cloth, 0.045, (1.02, 0.97, 0.98))
        for z, sag in ((-0.36, 0.05), (-0.52, 0.04)):
            tube([on_face(x, z - sag * (1 - (x / 0.4) ** 2), 0.075)[0] for x in (-0.4, -0.2, 0, 0.2, 0.4)], [0.006, 0.02, 0.024, 0.02, 0.006], cloth)
    elif kind == "bandoleiro":
        shell(HEAD, 0.75, lambda x, y, z: -0.17 - z if y < 0.2 else 0.08 - abs(z + 0.25), cloth, 0.04, (1.02, 0.97, 0.98))
        plate([(-0.5, 0.12), (0.5, 0.12), (0.0, -0.44)], 0.05, cloth, (0, -0.6, 1.52), (-16, 0, 0), 0.02)
        for x, z in ((-0.3, -0.3), (0, -0.36), (0.3, -0.3), (-0.15, -0.46), (0.15, -0.46)):
            spot, turn = on_face(x, z, 0.1)
            ball(spot, (0.026, 0.012, 0.026), mat("#fff6e6", 0.6), turn)
    elif kind == "oni":
        lac = P.tint(0.25, coat=1)
        shell(HEAD, 0.75, lambda x, y, z: min(-0.15 - z, -0.05 - y), lac, 0.07, (1.03, 1.0, 0.99))
        tube([on_face(x, -0.33 - 0.05 * (1 - (x / 0.3) ** 2), 0.09)[0] for x in (-0.3, -0.15, 0, 0.15, 0.3)], [0.02, 0.05, 0.055, 0.05, 0.02], mat("#1a0c0c", 0.6))
        ivory = mat("#f6ecd2", 0.3, coat=0.6)
        for x in (-0.19, -0.1, 0.0, 0.1, 0.19):
            spot, turn = on_face(x, -0.355, 0.14)
            ball(spot, (0.036, 0.02, 0.03), ivory, turn)
        for side in (-1, 1):
            tube([on_face(side * 0.25, -0.38, 0.12)[0], on_face(side * 0.3, -0.2, 0.17)[0]], [0.04, 0.005], ivory)
            tube([on_face(side * x, z, 0.09)[0] for x, z in ((0.1, -0.2), (0.28, -0.22), (0.46, -0.14))], [0.02, 0.035, 0.01], mat(GOLD, 0.25, 1))
    elif kind == "respirador":
        dark, steel = mat("#23232d", 0.5), mat(STEEL, 0.3, 1)
        shell(HEAD, 0.745, lambda x, y, z: min(-0.14 - z - 0.35 * max(0, abs(x) - 0.3), -0.3 - y), dark, 0.09, (1.0, 1.02, 0.98))
        shell(HEAD, 0.75, lambda x, y, z: 0.055 - abs(z + 0.2), dark, 0.02, (1.02, 0.97, 0.98))
        for side in (-1, 1):
            spot, _ = on_face(side * 0.27, -0.36, 0.1)
            lathe([(0.02, 0), (0.13, 0), (0.15, 0.04), (0.15, 0.13), (0.11, 0.16), (0.02, 0.16)], steel, spot, (96, 0, side * 32))
            lathe([(0.02, 0.15), (0.09, 0.15), (0.08, 0.19), (0.02, 0.19)], P.tint(0.3, coat=0.6), spot, (96, 0, side * 32))


def ears(P, kind):
    gold = mat(GOLD, 0.2, 1)
    for side in (-1, 1):
        lobe = HEAD + Vector((side * 0.79, -0.06, -0.2))
        if kind == "argola":
            points = [lobe + Vector((side * 0.03, math.sin(a) * 0.1, -0.1 + math.cos(a) * 0.1)) for a in [i / 16 * 2 * math.pi for i in range(17)]]
            tube(points, 0.022, gold, caps=False, bezier=False)
        elif kind == "brilhante":
            ball(lobe + Vector((side * 0.03, -0.04, 0.02)), 0.05, gold)
            ball(lobe + Vector((side * 0.045, -0.06, 0.02)), 0.042, mat("#d8f4ff", 0.03, 0.1, coat=1, glow=0.7))
        elif kind == "pena":
            ball(lobe + Vector((side * 0.02, -0.02, 0)), 0.03, gold)
            tip = lobe + Vector((side * 0.06, -0.04, -0.42))
            plate([(0, 0.2), (0.06, 0.08), (0.07, -0.06), (0.03, -0.18), (0, -0.24), (-0.03, -0.18), (-0.07, -0.06), (-0.06, 0.08)], 0.02, P.tint(0.6), lobe.lerp(tip, 0.55), (0, side * -8, 0), 0.008)
            tube([lobe, tip], 0.008, mat("#f6efe0", 0.6))
        elif kind == "elfo":
            skin_tone = P.tint(0.5)
            tube([HEAD + Vector((side * 0.68, 0.02, -0.06)), HEAD + Vector((side * 0.83, 0.06, 0.04)), HEAD + Vector((side * 1.03, 0.14, 0.27))], [0.12, 0.105, 0.006], skin_tone)
            tube([HEAD + Vector((side * 0.77, -0.08, -0.03)), HEAD + Vector((side * 0.92, 0.0, 0.13))], [0.035, 0.006], mat("#c4745a", 0.6))
        elif kind == "piercing" and side == 1:
            for x, z in ((0.33, 0.265), (0.36, 0.17)):
                spot, _ = on_face(x, z, 0.035)
                ball(spot, 0.022, mat(STEEL, 0.15, 1))
            points = [on_face(0, -0.13, 0.05)[0] + Vector((math.cos(a) * 0.045, -0.012, -0.03 + math.sin(a) * 0.045)) for a in [math.pi * (1.1 + i / 10 * 0.8) for i in range(11)]]
            tube(points, 0.011, mat(STEEL, 0.15, 1), bezier=False)
            ball(HEAD + Vector((0.79, -0.08, 0.06)), 0.026, mat(STEEL, 0.15, 1))
            ball(HEAD + Vector((0.8, -0.07, -0.03)), 0.026, mat(STEEL, 0.15, 1))


EYES = ("gota", "anime", "serio", "cilios", "piscada", "fechados", "sono", "felino", "coracao")
BROWS = ("arco", "reta", "brava", "grossa", "fina", "triste", "torta", "cortada")
MOUTHS = ("aberta", "sorriso", "torta", "dentes", "seria", "surpresa", "triste", "lingua", "presas", "batom")
MARKS = ("limpo", "rubor", "sardas", "cicatriz", "curativo", "pintura", "pinta", "circuito")
HAIRS = ("espetado", "bagunca", "raspado", "social", "topete", "undercut", "samurai", "rabo", "maria", "chanel", "ondulado", "dread", "nago", "black", "mullet")
BEARDS = ("rala", "cavanhaque", "cerrada", "costeleta", "trancada", "bigodao")
GLASSES = ("redondo", "quadrado", "gatinho", "escuro", "aviador", "viseira", "pixel", "tapaolho", "monoculo", "aventureiro")
MASKS = ("ninja", "bandoleiro", "oni", "respirador")
EARS = ("argola", "brilhante", "pena", "piercing", "elfo")

FACE_PIECES = {
    "olhos": (EYES, eyes),
    "sobrancelha": (BROWS, brows),
    "boca": (MOUTHS, mouth),
    "marca": (MARKS, mark),
    "barba": (BEARDS, beard),
    "oculos": (GLASSES, glasses),
    "mascara": (MASKS, mask),
    "brinco": (EARS, ears),
}
