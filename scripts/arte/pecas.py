"""Peças do Criador de Guardiões (ADR-096): o rosto em partes, cabelos, barbas e acessórios.

Usado por `personagem.py pecas`, junto com `trajes.py` (roupas, chapéus, mãos e costas). Cada função
desenha uma peça sozinha; o app empilha e colore. O que sai em cor neutra recebe a cor da pessoa.
Arte própria: tipos e épocas, nunca personagem conhecido, marca ou símbolo de franquia.
"""

import math
import random

import barbas
import figura
import rosto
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


def mark(P, kind):
    def oval(x, z, size, material, out=0.0):
        spot, turn = on_face(x, z, out)
        ball(spot, size, material, turn)

    if kind == "rubor":  # a pele já é corada; aqui a bochecha fica bem marcada
        for side in (-1, 1):
            figura.decal(figura.oval(side * 0.212, 0.268, 0.052, 0.026), see_through("#f0705c", 0.34, 0.6), 1)
    elif kind == "sardas":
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
    cloth, h = P.tint(0.7), figura.H

    def spot(a, t, out):
        return tuple(figura.at_head(figura.around(a, t, out)))

    if kind == "ninja":  # malha justa, do nariz ao pescoço
        figura.veil(cloth, lambda a: 0.262 + 0.05 * (abs(a) / 130) ** 2, lambda a: -0.05, 130, 0.016, 0.0035)
        figura.strap([(a, 0.262 + 0.05 * (abs(a) / 130) ** 2) for a in range(-130, 131, 10)], 0.008, cloth, 0.02)
    elif kind == "bandoleiro":  # lenço dobrado em triângulo
        figura.veil(cloth, lambda a: 0.262 + 0.03 * (abs(a) / 130) ** 2, lambda a: -0.17 + 0.32 * min(1, abs(a) / 85), 130, 0.022, 0.005)
        for a, t in ((-40, 0.17), (0, 0.13), (40, 0.17), (-20, 0.06), (20, 0.06), (0, -0.03)):
            p = figura.around(a, max(t, 0.07), 0.031)
            figura.nova(ball(tuple(figura.at_head((p[0], p[1], t))), (0.014, 0.007, 0.014), mat("#fff6e6", 0.6), (0, 0, math.radians(a))))
    elif kind == "oni":
        lac, ivory, gold = P.tint(0.25, coat=1), mat("#f6ecd2", 0.3, coat=0.6), mat(GOLD, 0.25, 1)
        figura.veil(lac, lambda a: 0.258 + 0.035 * (abs(a) / 88) ** 2, lambda a: -0.035 + 0.13 * (abs(a) / 88) ** 1.5, 88, 0.03, thick=0.022)
        figura.strap([(a, 0.125 + 0.02 * (a / 24) ** 2) for a in range(-32, 33, 8)], [0.004, 0.02, 0.026, 0.028, 0.028, 0.028, 0.026, 0.02, 0.004], mat("#1a0c0c", 0.6), 0.04)
        for a in (-20, -10, 0, 10, 20):
            figura.nova(ball(spot(a, 0.128 + 0.02 * (a / 24) ** 2, 0.062), (0.02, 0.012, 0.017), ivory, (0, 0, math.radians(a))))
        for side in (-1, 1):
            figura.nova(tube([spot(side * 27, 0.118, 0.055), spot(side * 32, 0.16, 0.085), spot(side * 32, 0.215, 0.092)], [0.02, 0.014, 0.002], ivory, caps=False))
            figura.strap([(side * a, t) for a, t in ((10, 0.215), (32, 0.222), (56, 0.255))], [0.006, 0.014, 0.004], gold, 0.046)
            figura.strap([(side * a, t) for a, t in ((86, 0.2), (110, 0.27), (150, 0.32))], 0.012, mat("#1a0c0c", 0.6))
    elif kind == "respirador":
        dark, steel = mat("#23232d", 0.5), mat(STEEL, 0.3, 1)
        figura.veil(dark, lambda a: 0.268 - 0.055 * (abs(a) / 66) ** 2, lambda a: -0.02 + 0.13 * (abs(a) / 66) ** 2, 66, 0.032, thick=0.024)
        for side in (-1, 1):
            for low, high in ((0.12, 0.24), (0.19, 0.33)):
                figura.strap([(side * 62, low), (side * 90, (low + high) / 2), (side * 125, high), (side * 178, high + 0.04)], 0.014, dark)
            at = Vector(spot(side * 38, 0.12, 0.03))
            out = Vector((side * math.sin(math.radians(38)), -math.cos(math.radians(38)), -0.12)).to_track_quat("Z", "Y").to_euler()
            turn = [math.degrees(v) for v in out]
            figura.nova(lathe([(0.01, 0), (0.04, 0), (0.046, 0.013), (0.046, 0.04), (0.034, 0.05), (0.01, 0.05)], steel, at, turn))
            figura.nova(lathe([(0.01, 0.047), (0.028, 0.047), (0.025, 0.06), (0.01, 0.06)], P.tint(0.3, coat=0.6), at, turn))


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
    "olhos": (EYES, rosto.eyes),
    "sobrancelha": (BROWS, rosto.brows),
    "boca": (MOUTHS, rosto.mouth),
    "marca": (MARKS, mark),
    "barba": (BEARDS, barbas.beard),
    "oculos": (GLASSES, glasses),
    "mascara": (MASKS, mask),
    "brinco": (EARS, ears),
}
