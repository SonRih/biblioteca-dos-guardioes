"""Personagens montáveis (ADR-092): cada peça do boneco vira uma camada, e o app monta e colore.

Uso: python scripts/arte/personagem.py <pasta> [amostras] [poses…]
     python scripts/arte/personagem.py <pasta> [amostras] sala [níveis…]
     python scripts/arte/personagem.py <pasta> [amostras] skins [poses…] [nomes…]  (skins.py)
     python scripts/arte/personagem.py <pasta> [amostras] pecas [poses…] [nomes…]  (pecas.py e trajes.py)
     python scripts/arte/personagem.py <pasta> [amostras] festa
Poses: `esq` e `dir` (sentados no sofá, na câmera do quarto) e `pe` (em pé, retrato).
Saem `<pose>-<camada>.png` (a peça em cor neutra) e, quando só parte dela muda de cor,
`<pose>-<camada>.m.png` (onde a cor entra). `sala` tira os dois amigos do quarto, mas deixa a sombra
deles no sofá, e separa a mesinha, que fica na frente dos pés. `<pose>.json` diz o que muda de cor.
Arte própria.
"""

import json
import math
import os
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
import amizade  # noqa: E402
from amizade import controller  # noqa: E402
from base import *  # noqa: E402,F403
from bpy_extras.object_utils import world_to_camera_view  # noqa: E402  (só existe depois do bpy)
from herois import GOLD, STEEL, WOOD, blade, d_pad  # noqa: E402
from luzes import passadas  # noqa: E402

LAYERS, TINTS = {}, {}
NEUTRAL = "#ededed"


class layer:
    """Tudo o que for criado aqui dentro pertence à camada."""

    def __init__(self, name):
        self.name = name

    def __enter__(self):
        self.before = set(bpy.data.objects)

    def __exit__(self, *_):
        LAYERS.setdefault(self.name, []).extend(o for o in bpy.data.objects if o not in self.before and o.type != "EMPTY")


def dye(color):
    """Marca como tingível o que já foi feito nesta cor."""
    for material in bpy.data.materials:
        if material.name.startswith(f"('{color}'"):
            material["tinge"] = 1


def tint(rough=0.6, metal=0.0, coat=0.0):
    """Material que recebe a cor escolhida pela pessoa."""
    material = mat(NEUTRAL, rough, metal, coat)
    material["tinge"] = 1
    return material


# ---------------------------------------------------------------------------
# Cabeça, rosto, barba e cabelo
# ---------------------------------------------------------------------------


def head():
    tone = tint(0.5)
    ball(HEAD, HEAD_SIZE, tone)
    for side in (-1, 1):
        ball(HEAD + Vector((side * 0.735, 0.02, -0.06)), (0.09, 0.12, 0.15), tone)
    spot, _ = on_face(0, -0.13, 0.015)
    ball(spot, (0.052, 0.05, 0.042), tone)


def whiskers(hair):
    for side in (-1, 1):
        points = [on_face(side * x, z, o)[0] for x, z, o in ((0.02, -0.19, 0.05), (0.2, -0.21, 0.075), (0.38, -0.26, 0.09))]
        tube(points, [0.05, 0.062, 0.012], hair)


def beard(kind):
    hair = tint(0.5)
    whiskers(hair)
    if kind == "bigode":
        return
    long = kind == "longa"
    for x in (-0.42, -0.3, -0.17, -0.05, 0.05, 0.17, 0.3, 0.42):
        start, _ = on_face(x * 1.3, -0.4 + 0.36 * abs(x), 0.02)
        end = Vector((x * 0.5, -0.6, 1.02 + abs(x) * 0.7)) if long else Vector((x * 0.95, -0.62, 1.44 + abs(x) * 0.35))
        tube([start, Vector((x * 1.0, -0.66, 1.52)), end], [0.12, 0.12, 0.02 if long else 0.05], hair)


def strands(hair, items):
    for points, radius in items:
        real = [on_face(p[0], p[1], p[2])[0] if len(p) == 3 and p[2] < 0.5 else Vector(p) for p in points]
        n = len(real)
        tube(real, [radius * (1 - 0.8 * (i / (n - 1)) ** 1.6) for i in range(n)], hair)


def scalp(hair, front=0.36, back=-0.45, radius=0.735, thick=0.06):
    def keep(_x, y, z):
        t = (y + 1) / 2
        t = t * t * (3 - 2 * t)
        return z - (front + (back - front) * t)

    shell(HEAD, radius, keep, hair, thick, (1.0, 0.94, 0.95))


def hair(kind):
    """`base` fica sob qualquer chapéu; `mechas` some nos justos; `volume` some em todos os fechados."""
    h, name = tint(0.42), f"cabelo-{kind}"
    if kind in ("longo", "tranca"):
        with layer(f"{name}-tras"):
            if kind == "longo":
                for i in range(11):
                    a = math.pi * (0.02 + 0.96 * i / 10)
                    x, y = math.cos(a) * 0.68, 0.05 + math.sin(a) * 0.42
                    tube([(x, y, 2.2), (x * 1.08, y + 0.06, 1.6), (x * 1.02, y + 0.04, 1.0 + 0.1 * abs(math.cos(a)))], [0.2, 0.2, 0.06], h)
    with layer(f"{name}-base"):
        scalp(h, 0.4 if kind == "moicano" else 0.36, -0.7 if kind in ("longo", "tranca", "coque", "cacheado") else -0.45, thick=0.03 if kind == "moicano" else 0.06)
        if kind == "longo":
            for side in (-1, 1):
                tube([(side * 0.68, -0.2, 2.2), (side * 0.77, -0.24, 1.75), (side * 0.72, -0.26, 1.2)], [0.13, 0.13, 0.03], h)
        if kind == "tranca":
            for i in range(6):
                t = i / 5
                ball((0.46 - 0.03 * math.sin(t * 6), -0.42 - 0.06 * math.sin(t * 3), 1.62 - t * 0.62), (0.105 - 0.035 * t, 0.09, 0.1), h)
    with layer(f"{name}-mechas"):
        if kind == "curto":
            strands(h, [([(-0.3, 0.5, 0.02), (-0.1, 0.56, 0.1), (0.2, 0.42, 0.1), (0.46, 0.2, 0.04)], 0.15), ([(-0.34, 0.5, 0.02), (-0.44, 0.34, 0.06), (-0.54, 0.1, 0.03)], 0.11), ([(-0.1, 0.6, 0.02), (0.1, 0.62, 0.14), (0.36, 0.5, 0.08)], 0.14)])
        elif kind == "franja":
            for x in (-0.46, -0.33, -0.2, -0.07, 0.07, 0.2, 0.33, 0.46):
                strands(h, [([(x * 0.8, 0.6, 0.04), (x, 0.42, 0.08), (x * 1.04, 0.2 - 0.12 * abs(x), 0.05)], 0.115)])
        elif kind in ("longo", "tranca", "coque"):
            strands(h, [([(-0.02, 0.6, 0.05), (-0.22, 0.42, 0.07), (-0.44, 0.2, 0.06), (-0.56, -0.05, 0.05)], 0.13), ([(0.02, 0.6, 0.05), (0.2, 0.44, 0.07), (0.42, 0.26, 0.06), (0.56, 0.02, 0.05)], 0.14)])
        elif kind == "cacheado":
            for x, z in ((-0.5, 0.3), (-0.36, 0.42), (-0.2, 0.47), (-0.02, 0.44), (0.16, 0.48), (0.34, 0.42), (0.5, 0.28)):
                ball(on_face(x, z, 0.03)[0], 0.125, h)
    with layer(f"{name}-volume"):
        if kind == "curto":
            strands(h, [([(-0.2, -0.2, 2.62), (0.05, -0.1, 2.76), (0.4, 0.1, 2.6)], 0.17)])
        elif kind == "coque":
            for i in range(9):
                a = math.pi * i / 8
                ball(HEAD + Vector((math.cos(a) * 0.62, 0.1 + math.sin(a) * 0.36, 0.42 + 0.2 * math.sin(i * 1.9) ** 2)), 0.25, h)
        elif kind == "cacheado":
            for i in range(70):
                z = 1 - 1.15 * (i + 0.5) / 70
                r, a = math.sqrt(max(0, 1 - z * z)), i * 2.39996
                x, y = math.cos(a) * r, math.sin(a) * r
                if y < -0.3 and z < 0.55:
                    continue
                ball(HEAD + Vector((x * 0.78, y * 0.72, z * 0.74 + 0.05)), 0.19, h)
        elif kind == "moicano":
            for i in range(11):
                t = i / 10
                a = math.radians(-52 + 165 * t)
                d = Vector((0, math.sin(a), math.cos(a)))
                tube([HEAD + d * 0.62, HEAD + d * (0.98 + 0.12 * math.sin(math.pi * t)), HEAD + d * 1.1 + Vector((0, 0.14, 0.03))], [0.13, 0.12, 0.02], h)
        elif kind == "franja":
            ball(HEAD + Vector((0, 0.1, 0.17)), (0.79, 0.74, 0.68), h)


# ---------------------------------------------------------------------------
# Roupas
# ---------------------------------------------------------------------------


def torso(cloth, legs, boots, pose, wide=0.0, squash=0.8):
    lathe([(0.02, 0.5), (0.36 + wide, 0.5), (0.43 + wide, 0.66), (0.43 + wide, 0.95), (0.43 + wide, 1.2), (0.38 + wide / 2, 1.38), (0.24, 1.48), (0.02, 1.5)], cloth, squash=squash)
    trousers(legs, boots, pose)


def trousers(legs, boots, pose):
    if pose == "pe":
        for side in (-1, 1):
            tube([(side * 0.19, 0, 0.68), (side * 0.24, 0, 0.42), (side * 0.25, 0, 0.22)], [0.2, 0.17, 0.16], legs)
            lathe([(0.02, 0.0), (0.18, 0.0), (0.2, 0.05), (0.18, 0.18), (0.2, 0.34), (0.2, 0.38), (0.02, 0.38)], boots, (side * 0.25, 0.02, 0))
            ball((side * 0.264, -0.13, 0.1), (0.18, 0.25, 0.13), boots)
    else:
        for side in (-1, 1):
            tube([(side * 0.2, -0.1, 0.62), (side * 0.27, -0.72, 0.66), (side * 0.28, -0.84, 0.18)], [0.21, 0.2, 0.17], legs)
            ball((side * 0.29, -0.98, 0.05), (0.18, 0.28, 0.15), boots)


# A pose de vitória (ADR-099) é a de pé com o braço direito erguido: só estas peças mudam, e o resto do
# personagem o app busca em `pe`.
RAISED = False
ARM_SLOTS = ("pele", "corpo", "roupa", "frente", "luva", "pulso", "direita")


def hands(pose):
    """Onde ficam as mãos: (cotovelo, mão) de cada lado; no sofá, a de dentro dá o soquinho."""
    if pose == "pe":
        right = ((0.86, -0.04, 1.36), (1.0, -0.3, 1.8)) if RAISED else ((0.8, 0.0, 1.06), (0.56, -0.3, 0.88))
        return {-1: ((-0.76, -0.06, 1.1), (-0.86, -0.35, 1.06)), 1: right}
    inner = 1 if pose == "esq" else -1
    return {-inner: ((-inner * 0.66, -0.3, 1.0), (-inner * 0.3, -0.62, 0.98)), inner: ((inner * 0.64, -0.24, 1.12), (inner * 0.86, -0.4, 1.42))}


def sleeves(cloth, pose, radius=0.14):
    for side, (elbow, hand) in hands(pose).items():
        tube([(side * 0.38, 0, 1.3), elbow, Vector(hand) - (Vector(hand) - Vector(elbow)).normalized() * 0.06], [radius, radius * 0.95, radius * 0.88], cloth)


def fists(material, pose, grow=1.0):
    for side, (_, hand) in hands(pose).items():
        hand = Vector(hand)
        ball(hand, 0.14 * grow, material)
        if pose != "pe" and hand.z > 1.3:
            for i in range(4):
                ball(hand + Vector((side * 0.11, -0.01, 0.085 - i * 0.055)), (0.055 * grow, 0.07 * grow, 0.036 * grow), material)


def outfit(kind, pose):
    """Devolve quem usa luva: ela entra na frente da mão."""
    c, gold, steel = tint(0.75), mat(GOLD, 0.25, 1), mat(STEEL, 0.28, 1)
    gloves = None
    if kind == "moletom":
        torso(c, mat("#2f3a52", 0.8), mat("#e9e6df", 0.5), pose, 0.03)
        tube([(-0.3, 0.12, 1.42), (-0.34, 0.36, 1.5), (0, 0.5, 1.42), (0.34, 0.36, 1.5), (0.3, 0.12, 1.42)], 0.13, c)
        tube([(-0.26, -0.3, 1.42), (0, -0.38, 1.3), (0.26, -0.3, 1.42)], 0.07, c)
        for side in (-1, 1):
            tube([(side * 0.08, -0.4, 1.3), (side * 0.09, -0.44, 1.08)], 0.016, mat("#efe9dc", 0.7))
        box((0, -0.4, 0.82), (0.42, 0.07, 0.2), c, bevel=0.03)
        sleeves(c, pose, 0.15)
    elif kind == "cavaleiro":
        torso(steel, mat("#7d8591", 0.4, 0.9), mat("#8b93a0", 0.35, 0.9), pose)
        lathe([(0.3, 0.52), (0.52, 0.5), (0.47, 0.72), (0.42, 0.84)], c, squash=0.8)
        belt()
        d_pad((0, -0.38, 1.13), 0.12)
        lathe([(0.2, 1.4), (0.34, 1.42), (0.3, 1.52), (0.2, 1.54)], gold)
        sleeves(steel, pose)
        for side in (-1, 1):
            ball((side * 0.47, 0, 1.32), (0.23, 0.24, 0.2), steel)
            ball((side * 0.5, 0, 1.22), (0.25, 0.25, 0.12), gold)
        gloves = mat("#6b7280", 0.4, 1)
    elif kind == "samurai":
        lac, dark = tint(0.32, coat=0.7), mat("#1d1a22", 0.5)
        torso(lac, mat("#24202b", 0.7), mat("#17141c", 0.5), pose)
        for i in range(4):
            z = 0.92 + i * 0.13
            lathe([(0.3, z), (0.45, z), (0.45, z + 0.1), (0.3, z + 0.1)], lac, squash=0.82, subsurf=0)
            lathe([(0.3, z + 0.1), (0.456, z + 0.1), (0.456, z + 0.125), (0.3, z + 0.125)], gold, squash=0.82, subsurf=0)
        belt("#e6dcc8", GOLD, 0.84)
        for i in range(5):
            a = math.radians(-64 + i * 32)
            box((math.sin(a) * 0.46, -math.cos(a) * 0.4, 0.62), (0.22, 0.06, 0.32), lac, (14, 0, math.degrees(a)), 0.03)
            box((math.sin(a) * 0.485, -math.cos(a) * 0.43, 0.49), (0.225, 0.065, 0.05), gold, (14, 0, math.degrees(a)), 0.015)
        sleeves(dark, pose)
        for side in (-1, 1):
            box((side * 0.56, 0.0, 1.27), (0.32, 0.42, 0.3), lac, (0, side * 22, 0), 0.05)
            box((side * 0.61, 0.0, 1.13), (0.33, 0.43, 0.06), gold, (0, side * 22, 0), 0.02)
    elif kind == "mago":
        if pose == "pe":
            lathe([(0.02, 0.0), (0.66, 0.0), (0.68, 0.06), (0.56, 0.45), (0.45, 0.85), (0.43, 1.15), (0.38, 1.36), (0.2, 1.5), (0.02, 1.5)], c, squash=0.84)
            lathe([(0.6, 0.02), (0.7, 0.02), (0.68, 0.13), (0.6, 0.13)], gold, squash=0.84)
        else:
            torso(c, c, mat("#5a3820", 0.5), pose, 0.02)
            for side in (-1, 1):
                lathe([(0.18, -0.05), (0.215, -0.05), (0.215, 0.05), (0.18, 0.05)], gold, (side * 0.28, -0.86, 0.26), subsurf=0)
        belt("#e0a83c", "#7ef0dc", 0.86)
        sleeves(c, pose, 0.17)
    elif kind == "arqueiro":
        leather = mat("#7a4a28", 0.55)
        torso(c, mat("#4a3a2a", 0.7), mat("#5c3820", 0.45), pose)
        lathe([(0.3, 0.5), (0.54, 0.48), (0.46, 0.74), (0.4, 0.86)], c, squash=0.8)
        belt()
        lathe([(0.2, 1.3), (0.56, 1.24), (0.5, 1.4), (0.34, 1.54), (0.2, 1.56)], c, squash=0.85)
        ball((0, -0.46, 1.42), (0.08, 0.04, 0.08), gold)
        sleeves(leather, pose, 0.13)
    elif kind == "astronauta":
        white, grey = mat("#e9ebf0", 0.4, coat=0.3), mat("#4a4f5c", 0.5)
        torso(white, mat("#e0e3ea", 0.5), grey, pose, 0.07, 0.86)
        lathe([(0.3, 1.36), (0.56, 1.38), (0.6, 1.46), (0.54, 1.54), (0.3, 1.54)], c)
        if pose == "pe":
            box((0, 0.5, 1.12), (0.86, 0.36, 0.86), mat("#c9ced8", 0.4), bevel=0.12)
        box((0, -0.46, 1.06), (0.46, 0.12, 0.28), grey, bevel=0.05)
        d_pad((-0.11, -0.53, 1.06), 0.075)
        for x, z, k in ((0.08, 1.1, "#e2552c"), (0.17, 1.06, "#5ad1c0"), (0.08, 1.02, "#f0c24a")):
            ball((x, -0.53, z), 0.032, mat(k, 0.3, glow=1.5))
        sleeves(white, pose, 0.17)
        gloves = tint(0.5)
    elif kind == "pirata":
        torso(mat("#efe6d2", 0.7), mat("#5b2b26", 0.7), mat("#241812", 0.45), pose)
        for side in (-1, 1):
            tube([(side * 0.3, -0.22, 1.42), (side * 0.36, -0.3, 1.0), (side * 0.42, -0.28, 0.6 if pose != "pe" else 0.45)], [0.12, 0.13, 0.15], c)
            for z in (1.2, 1.0, 0.8):
                ball((side * 0.33, -0.44, z), 0.035, gold)
            ball((side * 0.48, 0, 1.33), (0.2, 0.22, 0.12), c)
            for i in range(6):
                a = i * math.pi / 3
                tube([(side * 0.48, 0, 1.3), (side * 0.48 + math.cos(a) * 0.23, math.sin(a) * 0.23, 1.25)], 0.035, gold)
        belt("#8c2f22", GOLD, 0.82)
        box((0, 0.24, 0.98), (0.98, 0.36, 1.02), c, bevel=0.16)  # as costas do casaco
        sleeves(c, pose, 0.15)
    elif kind == "ninja":
        torso(c, c, mat("#1a1d2c", 0.6), pose)
        red = mat("#d23b2c", 0.6)
        for a, b in (((-0.34, 1.38), (0.3, 0.86)), ((0.34, 1.38), (-0.3, 0.86))):
            tube([(a[0], -0.26, a[1]), (0, -0.39, 1.12), (b[0], -0.3, b[1])], 0.045, red)
        belt("#d23b2c", STEEL, 0.8)
        lathe([(0.2, 1.38), (0.36, 1.42), (0.38, 1.52), (0.3, 1.6), (0.2, 1.6)], red)
        sleeves(c, pose, 0.13)
        gloves = mat("#1a1d2c", 0.6)
    elif kind == "viking":
        fur = mat("#8a6a4a", 0.95)
        torso(c, mat("#4d3a2a", 0.7), mat("#6b4a30", 0.5), pose)
        belt("#4a2d1a", GOLD, 0.8)
        for i in range(22):
            a = i / 22 * 2 * math.pi
            ball((math.cos(a) * 0.46, math.sin(a) * 0.36, 1.38 + 0.03 * math.sin(i * 2.4)), (0.15, 0.14, 0.13), fur)
        sleeves(c, pose, 0.155)
    return gloves


def weapon(kind):
    """O que cada classe segura no retrato em pé."""
    gold, steel = mat(GOLD, 0.25, 1), mat(STEEL, 0.25, 1)
    left, right = Vector(hands("pe")[-1][1]), Vector(hands("pe")[1][1])
    x, y, z = left
    if kind == "moletom":
        controller(right + Vector((-0.2, -0.12, 0.05)), "#e9e6df", (30, -8, 0))
    elif kind == "cavaleiro":
        blade(left + Vector((0, 0, 0.2)), 1.5, 0.1, lean=-9)
        box(left + Vector((0, 0, 0.18)), (0.46, 0.1, 0.09), gold)
        tube([left + Vector((0, 0, -0.2)), left + Vector((0, 0, 0.16))], 0.05, mat(WOOD, 0.6))
        ball(left + Vector((0, 0, -0.26)), 0.08, gold)
        outline = [(-0.4, 0.42), (-0.2, 0.47), (0, 0.52), (0.2, 0.47), (0.4, 0.42), (0.4, 0.05), (0.33, -0.22), (0.18, -0.42), (0, -0.56), (-0.18, -0.42), (-0.33, -0.22), (-0.4, 0.05)]
        plate([(a * 1.12, b * 1.1) for a, b in outline], 0.06, gold, (0.74, -0.47, 0.92), (0, 0, 14), 0.02)
        plate(outline, 0.09, tint(0.35, coat=0.6), (0.735, -0.5, 0.92), (0, 0, 14), 0.02)
        d_pad((0.72, -0.575, 0.96), 0.2, rot=(0, 0, 14))
    elif kind == "samurai":
        blade(left + Vector((-0.04, 0, 0.17)), 1.62, 0.055, "#e3e7ee", -8, -0.12)
        lathe([(0.02, -0.02), (0.13, -0.02), (0.13, 0.02), (0.02, 0.02)], gold, left + Vector((-0.03, 0, 0.17)), (0, -8, 0), subsurf=0)
        tube([left + Vector((0.05, 0, -0.3)), left + Vector((-0.02, 0, 0.16))], 0.05, mat("#2f4c7a", 0.6))
    elif kind == "mago":
        wood = mat(WOOD, 0.65)
        tube([(x, y, 0.02), (x + 0.02, y, 0.9), (x - 0.02, y, 1.7), (x, y, 2.1)], [0.05, 0.055, 0.05, 0.06], wood)
        for i in range(4):
            a = i * math.pi / 2
            dx, dy = math.cos(a), math.sin(a)
            tube([(x, y, 2.05), (x + dx * 0.17, y + dy * 0.17, 2.2), (x + dx * 0.16, y + dy * 0.16, 2.42), (x + dx * 0.05, y + dy * 0.05, 2.52)], [0.05, 0.04, 0.03, 0.012], wood)
        ball((x, y, 2.32), 0.13, mat("#66f0dc", 0.15, glow=4))
    elif kind == "arqueiro":
        tube([(x + 0.34, y, z + 1.0), (x + 0.12, y, z + 0.82), (x - 0.06, y, z + 0.35), (x, y, z), (x - 0.06, y, z - 0.35), (x + 0.12, y, z - 0.82), (x + 0.34, y, z - 1.0)], [0.022, 0.04, 0.05, 0.055, 0.05, 0.04, 0.022], mat(WOOD, 0.4, coat=0.5))
        tube([(x + 0.34, y, z + 1.0), (x + 0.33, y, z - 1.0)], 0.008, mat("#f2ead8", 0.6), caps=False, bezier=False)
    elif kind == "astronauta":
        tube([(x, y - 0.04, z - 0.5), (x, y - 0.04, z + 1.0)], 0.035, mat("#c9ced8", 0.3, 1))
        plate([(0, 0), (0.62, 0.02), (0.62, 0.42), (0, 0.4)], 0.02, tint(0.6), (x + 0.02, y - 0.04, z + 0.56), bevel=0.01)
        d_pad((x + 0.33, y - 0.075, z + 0.77), 0.1)
    elif kind == "pirata":
        blade(left + Vector((0, 0, 0.12)), 1.25, 0.1, "#dfe4ea", -6, -0.3)
        tube([left + Vector((0.17, -0.02, 0.12)), left + Vector((0.22, -0.06, -0.04)), left + Vector((0.05, -0.04, -0.2))], 0.035, gold)
        box(left + Vector((0, 0, 0.13)), (0.36, 0.1, 0.06), gold, bevel=0.02)
    elif kind == "ninja":
        plate([(0, 0.5), (0.1, 0.16), (0.03, 0.02), (-0.03, 0.02), (-0.1, 0.16)], 0.03, steel, left + Vector((0, -0.05, 0.1)), (0, -18, 0), 0.012)
        tube([left + Vector((0.08, -0.05, -0.2)), left + Vector((0, -0.05, 0.12))], 0.032, mat("#15131c", 0.5))
        star = []
        for i in range(8):
            a, r = i * math.pi / 4, 0.27 if i % 2 == 0 else 0.085
            star.append((math.sin(a) * r, math.cos(a) * r))
        plate(star, 0.03, steel, right + Vector((0.12, -0.17, 0.05)), (0, 12, 10), 0.012)
    elif kind == "viking":
        tube([(x, y, 0.35), (x, y, 2.12)], 0.05, mat(WOOD, 0.6))
        for side in (-1, 1):
            edge = [(0.04, 0.1), (0.2, 0.16), (0.34, 0.3), (0.42, 0.12), (0.44, -0.05), (0.38, -0.24), (0.28, -0.36), (0.18, -0.16), (0.04, -0.1)]
            edge = [(side * a * 0.95, b) for a, b in edge]
            plate(edge if side == 1 else edge[::-1], 0.04, steel, (x, y, 1.88), (0, 0, 0), 0.02)
        lathe([(0.02, -0.14), (0.085, -0.14), (0.085, 0.14), (0.02, 0.14)], gold, (x, y, 1.88), subsurf=0)


# ---------------------------------------------------------------------------
# Chapéus
# ---------------------------------------------------------------------------


def headwear(kind, pose):
    gold, outer = mat(GOLD, 0.22, 1), 1 if pose == "dir" else -1
    c = tint(0.65)
    if kind == "fone":
        band = tint(0.35, coat=0.5)
        tube([HEAD + Vector((math.cos(a) * 0.88, 0.02, math.sin(a) * 0.88)) for a in [math.pi * i / 10 for i in range(11)]], 0.055, band)
        for side in (-1, 1):
            lathe([(0.02, -0.09), (0.19, -0.09), (0.23, 0), (0.19, 0.09), (0.02, 0.09)], band, HEAD + Vector((side * 0.85, 0.0, -0.04)), (0, 90, 0))
            ball(HEAD + Vector((side * 0.96, 0.0, -0.04)), (0.03, 0.09, 0.09), mat("#ffb347", 0.3, glow=2.5))
        tube([HEAD + Vector((outer * 0.85, -0.12, -0.14)), HEAD + Vector((outer * 0.7, -0.6, -0.36)), HEAD + Vector((outer * 0.42, -0.78, -0.4))], 0.022, mat("#22222a", 0.5))
        ball(HEAD + Vector((outer * 0.42, -0.78, -0.4)), 0.05, mat("#17171c", 0.7))
    elif kind == "coroa":
        top = HEAD + Vector((outer * 0.08, -0.05, 0.74))
        lathe([(0.33, 0), (0.37, 0), (0.39, 0.16), (0.35, 0.16)], gold, top, (-6, outer * 7, 0))
        turn = Euler((math.radians(-6), math.radians(outer * 7), 0))
        for i in range(7):
            a = i * 2 * math.pi / 7
            p, q = Vector((math.cos(a) * 0.37, math.sin(a) * 0.37, 0.13)), Vector((math.cos(a) * 0.38, math.sin(a) * 0.38, 0.34))
            p.rotate(turn)
            q.rotate(turn)
            lathe([(0.075, 0), (0.05, 0.1), (0.005, 0.2)], gold, top + p, (-6, outer * 7, 0), subsurf=0)
            ball(top + q, 0.04, tint(0.15, coat=1))
    elif kind == "bone":
        shell(HEAD, 0.8, lambda _x, y, z: z - 0.3, c, 0.05, (1.02, 0.98, 0.98))
        visor = []
        for i in range(13):
            a = math.pi * (0.12 + 0.76 * i / 12)
            visor.append((math.cos(a) * 0.74, -math.sin(a) * 0.74 - 0.42))
        mesh = bpy.data.meshes.new("aba")
        inner = [(math.cos(math.pi * (0.12 + 0.76 * i / 12)) * 0.74, -math.sin(math.pi * (0.12 + 0.76 * i / 12)) * 0.66) for i in range(13)]
        verts = [(x, y, HEAD.z + 0.3) for x, y in inner] + [(x * 0.92, y, HEAD.z + 0.2 + 0.05 * abs(x)) for x, y in visor]
        mesh.from_pydata(verts, [], [(i, i + 1, 14 + i, 13 + i) for i in range(12)])
        dark = mat("#a9a9a9", 0.6)  # a aba é um tom mais escuro da cor escolhida
        dark["tinge"] = 1
        mesh.materials.append(dark)
        brim = bpy.data.objects.new("aba", mesh)
        bpy.context.scene.collection.objects.link(brim)
        brim.parent = Group.current.root
        brim.modifiers.new("e", "SOLIDIFY").thickness = 0.05
        sub = brim.modifiers.new("s", "SUBSURF")
        sub.levels = sub.render_levels = 2
        ball(HEAD + Vector((0, 0, 0.79)), (0.06, 0.06, 0.035), c)
        spot, turn = on_face(0, 0.5, 0.17)
        d_pad(spot, 0.13, rot=(-32, 0, 0))
    elif kind == "elmo":
        steel = mat(STEEL, 0.28, 1)
        shell(HEAD, 0.76, lambda x, y, z: max(z - 0.36, y - 0.02 + 0.25 * max(0, -z), abs(x) - 0.86 if y < 0.1 else -1), steel, 0.055, (1.02, 0.96, 0.98))
        shell(HEAD + Vector((0, -0.03, 0.12)), 0.83, lambda x, y, z: min(z - 0.36, 0.72 - z, 0.45 - y), mat("#9aa2b0", 0.25, 1), 0.04, (1.03, 0.98, 0.98))
        tube([(0, -0.62, 2.62), (0, -0.2, 2.86), (0, 0.4, 2.82), (0, 0.78, 2.4)], [0.03, 0.05, 0.05, 0.03], gold)
        for i in range(9):
            t = i / 8
            top = Vector((0, -0.42 + 1.05 * t, 2.88 + 0.32 * math.sin(math.pi * (0.25 + t * 0.6)) - 0.35 * t))
            tube([(0, -0.35 + 0.95 * t, 2.78 - 0.4 * t * t), top, top + Vector((0, 0.26, -0.05))], [0.09, 0.12, 0.03], c)
    elif kind == "kabuto":
        lac, dark = tint(0.32, coat=0.7), mat("#1d1a22", 0.5)
        shell(HEAD, 0.79, lambda _x, y, z: z - (0.4 - 0.36 * (y + 1) / 2), dark, 0.06, (1.02, 0.97, 0.97))
        for i in range(3):
            low = -0.08 - i * 0.17
            shell(HEAD, 0.84 + i * 0.09, lambda x, y, z, low=low: min(z - low, low + 0.2 - z, y + 0.42), lac if i % 2 == 0 else dark, 0.04, (1.03, 0.98, 0.98))
        box((0, -0.72, 2.46), (0.9, 0.2, 0.05), dark, (24, 0, 0), 0.02)
        for side in (-1, 1):
            tube([(side * 0.05, -0.74, 2.56), (side * 0.36, -0.76, 2.74), (side * 0.52, -0.74, 3.02), (side * 0.44, -0.7, 3.3)], [0.075, 0.08, 0.06, 0.012], gold)
        ball((0, -0.77, 2.58), (0.12, 0.05, 0.12), gold)
    elif kind == "mago":
        lathe([(0.02, -0.02), (1.02, -0.05), (1.08, -0.01), (1.02, 0.03), (0.72, 0.05), (0.02, 0.05)], c, (0, 0, 2.46), (8, 0, 0))
        lathe([(0.66, 0), (0.7, 0.02), (0.69, 0.16), (0.64, 0.16)], gold, (0, 0.0, 2.48), (8, 0, 0))
        tube([(0, 0, 2.52), (0.01, 0.06, 2.85), (0.08, 0.12, 3.18), (0.3, 0.14, 3.42), (0.52, 0.1, 3.4)], [0.66, 0.46, 0.27, 0.14, 0.05], c)
        for x, z, s in ((-0.28, 2.82, 0.07), (0.2, 2.98, 0.055), (0.02, 2.7, 0.045)):
            star = [(math.sin(i * math.pi / 5) * s * (1 if i % 2 == 0 else 0.45), math.cos(i * math.pi / 5) * s * (1 if i % 2 == 0 else 0.45)) for i in range(10)]
            plate(star, 0.02, mat("#ffd873", 0.3, glow=1.5), (x, -0.5 + (z - 2.7) * 0.62, z), (-24, 0, 0), 0.008)
    elif kind == "capuz":
        shell(HEAD + Vector((0, 0.05, 0.02)), 0.86, lambda _x, y, z: max(min(y + 0.42 + 0.18 * z, 1), min(z - 0.62, 1)), c, 0.06, (1.02, 1.0, 1.04))
        tube([(0, 0.32, 2.88), (0, 0.72, 2.86), (0, 1.0, 2.62)], [0.22, 0.13, 0.02], c)
    elif kind == "astronauta":
        white = mat("#e9ebf0", 0.4, coat=0.3)
        shell(HEAD + Vector((0, 0.03, 0.03)), 0.98, lambda x, y, z: max(y - 0.02, z - 0.72, abs(x) - 0.84), white, 0.06, (1.03, 0.98, 0.98))
        shell(HEAD + Vector((0, 0.0, 0.05)), 1.01, lambda _x, y, z: min(z - 0.66, 0.93 - z, 0.1 - y), mat("#ffb347", 0.08, 0.6, coat=1), 0.03, (1.03, 1, 1))
        for side in (-1, 1):
            lathe([(0.02, 0), (0.2, 0), (0.22, 0.05), (0.16, 0.1), (0.02, 0.1)], c, HEAD + Vector((side * 1.0, 0.05, 0)), (0, side * 90, 0))
        tube([HEAD + Vector((0.72, 0.3, 0.7)), HEAD + Vector((0.8, 0.34, 1.12))], 0.02, mat("#4a4f5c", 0.5))
        ball(HEAD + Vector((0.8, 0.34, 1.16)), 0.06, mat("#e2552c", 0.3, glow=2))
    elif kind == "pirata":
        ball((0, 0.02, 2.62), (0.78, 0.72, 0.36), c)
        for turn in (0, 125, 235):
            spin = Euler((0, 0, math.radians(turn)))
            points = [Vector(p) for p in ((-0.86, -0.28, 2.66), (-0.5, -0.66, 2.74), (0, -0.78, 2.9), (0.5, -0.66, 2.74), (0.86, -0.28, 2.66))]
            trim = [Vector((x, y - 0.06 * (1 if abs(x) < 0.8 else 0), z + (0.2 if abs(x) < 0.1 else 0.15 if abs(x) < 0.6 else 0.05))) for x, y, z in points]
            for p in points + trim:
                p.rotate(spin)
            tube(points, [0.06, 0.17, 0.22, 0.17, 0.06], c)
            tube(trim, 0.028, gold)
        bone, dark = mat("#f1ece0", 0.5), mat("#1a1518", 0.6)
        ball((0, -1.0, 2.94), (0.12, 0.05, 0.11), bone)
        box((0, -1.0, 2.84), (0.12, 0.07, 0.08), bone, bevel=0.03)
        for side in (-1, 1):
            ball((side * 0.045, -1.045, 2.93), (0.03, 0.02, 0.034), dark)
    elif kind == "faixa":
        shell(HEAD, 0.8, lambda _x, _y, z: min(z - 0.3, 0.56 - z), c, 0.045, (1.02, 0.97, 0.98))
        plate([(-0.24, -0.075), (0.24, -0.075), (0.24, 0.075), (-0.24, 0.075)], 0.04, mat(STEEL, 0.25, 1), (0, -0.765, 2.42), (-24, 0, 0), 0.015)
        d_pad((0, -0.805, 2.43), 0.05, rot=(-24, 0, 0))
        ball((0.32, 0.72, 2.4), 0.12, c)
        tube([(0.3, 0.72, 2.42), (0.75, 0.8, 2.56), (1.05, 0.8, 2.36), (1.32, 0.8, 2.5)], [0.07, 0.12, 0.11, 0.02], c)
        tube([(0.3, 0.72, 2.36), (0.7, 0.8, 2.28), (0.98, 0.8, 2.06), (1.2, 0.8, 2.12)], [0.07, 0.11, 0.1, 0.02], c)
    elif kind == "viking":
        steel = mat("#8d95a3", 0.32, 1)
        shell(HEAD, 0.78, lambda _x, _y, z: z - 0.32, steel, 0.06, (1.02, 0.97, 1.0))
        shell(HEAD, 0.81, lambda _x, _y, z: min(z - 0.3, 0.44 - z), gold, 0.05, (1.02, 0.97, 1.0))
        tube([(0, -0.7, 2.5), (0, -0.5, 2.76), (0, 0, 2.92), (0, 0.5, 2.76)], 0.045, gold)
        tube([(0, -0.76, 2.42), (0, -0.79, 2.12)], [0.06, 0.05], gold)
        for side in (-1, 1):
            lathe([(0.02, 0), (0.17, 0), (0.17, 0.08), (0.12, 0.1)], gold, (side * 0.7, 0, 2.5), (0, side * 62, 0))
            tube([(side * 0.72, 0, 2.52), (side * 1.0, -0.02, 2.62), (side * 1.14, -0.04, 2.9), (side * 1.06, -0.06, 3.2)], [0.14, 0.12, 0.08, 0.012], mat("#f0e4c8", 0.4, coat=0.4))


BEARDS = ("bigode", "curta", "longa")
HAIRS = ("curto", "franja", "coque", "longo", "tranca", "cacheado", "moicano")
OUTFITS = ("moletom", "cavaleiro", "samurai", "mago", "arqueiro", "astronauta", "pirata", "ninja", "viking")
HATS = ("fone", "bone", "coroa", "elmo", "kabuto", "mago", "capuz", "astronauta", "pirata", "faixa", "viking")

# Recorte de cada pose na imagem inteira: (x0, y0, x1, y1), em fração, de baixo para cima.
SEAT_VIEW = (2000, 760)
CROPS = {"esq": (0.155, 0.04, 0.515, 1.0), "dir": (0.42, 0.04, 0.78, 1.0), "pe": (0, 0, 1, 1), "vitoria": (0, 0, 1, 1)}


def skins_doll(pose, chosen):
    """Só o que as skins acrescentam; a cabeça entra para esconder e fazer sombra."""
    import celebracoes
    import colecoes
    import skins

    here = sys.modules[__name__]
    with Group("boneco") as root:
        with layer("pele"):
            head()
            fists(tint(0.5), pose)
        for kind in chosen:
            with layer(f"roupa-{kind}"):
                gloves = skins.outfit(here, kind, pose)
                if kind in celebracoes.ANTIGAS:
                    celebracoes.refine(here, kind, pose)
            with layer(f"frente-{kind}"):
                if gloves:
                    fists(gloves, pose, 1.12)
                if pose == "pe":
                    skins.weapon(here, kind)
            with layer(f"chapeu-{kind}"):
                skins.headwear(here, kind, pose)
            if kind in colecoes.KINDS and pose == "pe":
                collection_layers(kind)
            if kind in celebracoes.KINDS and pose == "pe":
                with layer(f"solto-{kind}"):
                    celebracoes.floating(here, kind)
    settle(root, pose)


def collection_layers(kind):
    """Coleções (ADR-106): cada mão solta e, nas lendárias, o que flutua e os estágios."""
    import colecoes

    here = sys.modules[__name__]
    for side, build in (("esquerda", colecoes.left), ("direita", colecoes.right)):
        with layer(f"{side}-{kind}"):
            build(here, kind)
    if kind in colecoes.LENDARIAS:
        for name, build in (("solto", colecoes.floating), ("fase2", colecoes.stage2), ("fase3", colecoes.stage3)):
            with layer(f"{name}-{kind}"):
                build(here, kind)
    if kind == "ceifador":
        with layer("noite-ceifador"):
            colecoes.night_eyes()


def pieces_doll(pose, chosen):
    """As peças do Criador (ADR-096). `chosen` filtra por começo de nome: `cabelo`, `oculos-pixel`…"""
    import mascotes
    import oficios
    import pecas
    import trajes
    import variedade

    here = sys.modules[__name__]
    wanted = lambda name: not chosen or any(name.startswith(item) for item in chosen)  # noqa: E731
    with Group("boneco") as root:
        with layer("pele"):
            head()
            fists(tint(0.5), pose)
        for slot, (names, build) in (*pecas.FACE_PIECES.items(), *variedade.FACE_PIECES.items(), ("marca", (oficios.MARKS, oficios.mark))):
            for kind in names:
                if wanted(f"{slot}-{kind}"):
                    with layer(f"{slot}-{kind}"):
                        build(here, kind)
        for source in (pecas, variedade):
            for kind in source.HAIRS:
                if wanted(f"cabelo-{kind}"):
                    source.hair(here, kind)
        if wanted("corpo"):
            with layer("corpo"):
                trajes.body(here, pose)
        for source in (trajes, variedade):
            for kind in source.OUTFITS:
                if wanted(f"roupa-{kind}"):
                    with layer(f"roupa-{kind}"):
                        gloves = source.outfit(here, kind, pose)
                    if gloves:
                        with layer(f"luva-{kind}"):
                            fists(gloves, pose, 1.12)
        if pose == "pe":  # luvas à parte, para quando a pessoa escolhe outra coisa para as mãos
            import skins

            for kind in (*OUTFITS, *skins.SKINS):
                if wanted(f"luva-{kind}"):
                    with layer("descarte"):
                        gloves = outfit(kind, pose) if kind in OUTFITS else skins.outfit(here, kind, pose)
                    if gloves:
                        with layer(f"luva-{kind}"):
                            fists(gloves, pose, 1.12)
        for slot, names, build in (
            ("chapeu", trajes.HATS, trajes.headwear),
            ("chapeu", variedade.HATS, variedade.headwear),
            ("chapeu", oficios.HATS, oficios.headpiece),
            ("colar", trajes.NECK, trajes.neckwear),
            ("colar", variedade.NECK, variedade.neckwear),
            ("pulso", trajes.WRIST, lambda p, k: trajes.wristwear(p, k, pose)),
            ("pulso", variedade.WRIST, lambda p, k: variedade.wristwear(p, k, pose)),
            ("costas", trajes.BACK, lambda p, k: trajes.back(p, k, False)),
            ("alca", trajes.BACK, lambda p, k: trajes.back(p, k, True)),
            ("esquerda", trajes.LEFT, trajes.left_hand),
            ("direita", trajes.RIGHT, trajes.right_hand),
            ("mascote", mascotes.PETS, lambda p, k: mascotes.pet(p, k, pose)),
        ):
            if slot in ("esquerda", "direita") and pose != "pe":
                continue  # sentados, os dois seguram o controle
            for kind in names:
                if wanted(f"{slot}-{kind}"):
                    with layer(f"{slot}-{kind}"):
                        build(here, kind)
    settle(root, pose)


def settle(root, pose):
    if pose == "esq":
        root.place((-0.99, -0.12, 0.28), 0, 1.0, 3)
    elif pose == "dir":
        root.place((0.99, -0.12, 0.28), 0, 1.0, -3)
    else:
        root.place(turn=9)


def doll(pose):
    with Group("boneco") as root:
        with layer("pele"):
            head()
            fists(tint(0.5), pose)
        for kind in BEARDS:
            with layer(f"barba-{kind}"):
                beard(kind)
        for kind in HAIRS:
            hair(kind)
        for kind in OUTFITS:
            with layer(f"roupa-{kind}"):
                gloves = outfit(kind, pose)
            with layer(f"frente-{kind}"):
                if gloves:
                    fists(gloves, pose, 1.12)
                if pose == "pe":
                    weapon(kind)
        for kind in HATS:
            with layer(f"chapeu-{kind}"):
                headwear(kind, pose)
        with layer("capa"):
            cape(NEUTRAL, 0.7, 0.95 if pose != "pe" else 1.25, 1.46, 0.35)
        with layer("fecho"):
            ball((0, -0.42, 1.4), (0.08, 0.05, 0.08), mat(GOLD, 0.25, 1))
        if pose != "pe":
            outer = -1 if pose == "esq" else 1
            with layer("controle"):
                controller(Vector(hands(pose)[outer][1]) + Vector((-outer * 0.14, -0.12, 0.05)), "#e9e6df" if pose == "esq" else "#2b2b33", (28, outer * 10, 0))
    settle(root, pose)


def gloves_of(name):
    """As mãos passam na frente das luzes da roupa."""
    return LAYERS.get(name.replace("roupa-", "frente-"), []) if name.startswith("roupa-") else []


def framed(objs):
    """O retângulo da câmera, de 0 a 1, em que estes objetos aparecem, com folga."""
    scene, graph = bpy.context.scene, bpy.context.evaluated_depsgraph_get()
    spots = []
    for obj in objs:
        ready = obj.evaluated_get(graph)
        spots += [world_to_camera_view(scene, scene.camera, ready.matrix_world @ Vector(corner)) for corner in ready.bound_box]
    x, y = [spot.x for spot in spots], [spot.y for spot in spots]
    return min(x) - 0.02, min(y) - 0.02, max(x) + 0.02, max(y) + 0.02


def shoot(path, size, samples, pose, view="AgX", only=None):
    """Fotografa o recorte da pose. Com `only`, calcula só a área daqueles objetos (o resto é vazio)."""
    if os.environ.get("CONTINUA") and Path(f"{path}".removesuffix(".png") + ".png").exists():
        return
    x0, y0, x1, y1 = CROPS[pose]
    a0, b0, a1, b1 = (x0, y0, x1, y1)
    w, h = size
    r = bpy.context.scene.render
    r.resolution_x, r.resolution_y = size  # a conta da área usa a proporção da foto
    bpy.context.view_layer.update()
    if only:
        fx0, fy0, fx1, fy1 = framed(only)
        a0, b0, a1, b1 = max(x0, fx0), max(y0, fy0), min(x1, fx1), min(y1, fy1)
    # Em pixels inteiros, para o pedaço voltar exatamente ao lugar dele.
    left, right, low, high = round(a0 * w), round(a1 * w), round(b0 * h), round(b1 * h)
    r.use_border = r.use_crop_to_border = True
    r.border_min_x, r.border_min_y, r.border_max_x, r.border_max_y = left / w, low / h, right / w, high / h
    render(str(path), *size, samples, 0.42 if pose != "pe" else 0.25, view=view)
    if only:
        whole = Image.new("RGBA", (round(x1 * w) - round(x0 * w), round(y1 * h) - round(y0 * h)))
        whole.paste(Image.open(path).convert("RGBA"), (left - round(x0 * w), round(y1 * h) - high))
        whole.save(path)


FACE_SLOTS = ("barba", "cabelo", "chapeu", "olhos", "sobrancelha", "boca", "marca", "oculos", "mascara", "brinco")


def poses(out, samples, chosen, skins=None, pieces=None):
    global RAISED
    for shown in chosen:
        RAISED = shown == "vitoria"
        pose = "pe" if RAISED else shown
        reset()
        LAYERS.clear()
        TINTS.clear()
        if pieces is not None:
            pieces_doll(pose, pieces)
        elif skins:
            skins_doll(pose, skins)
        else:
            doll(pose)
        if pose == "pe":
            size = (720, 900)
            area((-3.4, -4.6, 5.2), (0, 0, 1.6), 3.2, 520, "#fff1dc")
            area((4.2, -3.2, 2.4), (0, 0, 1.4), 3.5, 260, "#c9d6ff")
            area((2.6, 3.4, 4.2), (0, 0, 2.0), 1.6, 760, "#ffb04a")
            area((-3.2, 3.0, 2.6), (0, 0, 1.5), 1.6, 520, "#ffd9a0")
            camera((0.0, -13.2, 2.75), (0.0, 0, 1.66), 118)
        else:
            size = SEAT_VIEW
            amizade.lights(2)
            camera((0.3, -13.5, 3.1), (0.3, 0, 1.86), 39)
        head_objs, every = LAYERS["pele"], [o for objs in LAYERS.values() for o in objs]
        for name, objs in list(LAYERS.items()):
            if not objs or name == "descarte" or ((skins or pieces is not None) and name == "pele") or (RAISED and name.split("-")[0] not in ARM_SLOTS):
                continue
            for o in every:
                o.hide_render, o.is_holdout, o.visible_camera = True, False, True
            for o in objs:
                o.hide_render = False
            kind = name.split("-")[0]
            if kind in FACE_SLOTS and not name.endswith("-tras"):
                for o in head_objs:  # a cabeça esconde o que passa por trás dela
                    o.hide_render, o.is_holdout = False, True
            elif kind == "fase2":  # vai por cima de tudo: o próprio corpo esconde o que passa por trás
                own = name.removeprefix("fase2-")
                for o in head_objs + [o for part in ("roupa", "frente", "chapeu") for o in LAYERS.get(f"{part}-{own}", [])]:
                    o.hide_render, o.is_holdout = False, True
            elif kind in ("roupa", "capa", "fecho", "corpo", "colar", "pulso", "costas", "alca"):
                for o in head_objs:  # só a sombra do queixo
                    o.hide_render, o.visible_camera = False, False
            shoot(out / f"{shown}-{name}.png", size, samples, pose, only=objs)
            dyed = [o for o in objs if any(m and m.get("tinge") for m in o.data.materials)]
            TINTS[name] = "tudo" if len(dyed) == len(objs) else "parte" if dyed else "nada"
            if TINTS[name] == "parte":
                for o in objs:
                    o.is_holdout = o not in dyed
                shoot(out / f"{shown}-{name}.m.png", size, 12, pose, only=objs)
            if any(o.get("luz") for o in objs) and not os.environ.get("SEM_LUZ"):
                own = objs + (gloves_of(name) if skins else [])
                for o in every:
                    o.hide_render, o.is_holdout, o.visible_camera = o not in own + head_objs, True, True
                passadas(out / f"{shown}-luz-{name}", lambda p: shoot(p, size, 8, pose, "Standard", only=objs), objs, 0.8)
        (out / f"{shown}.json").write_text(json.dumps(TINTS, indent=1))


def rooms(out, samples, levels):
    for level in levels:
        reset()
        friend, plain = amizade.friend, {}

        def ghost(*args, **kwargs):  # os amigos ficam fora da foto, mas a sombra deles fica
            kwargs.update(cape_color=None, crown=False)
            start = set(bpy.data.objects)
            friend(*args, **kwargs)
            plain[len(plain)] = [o for o in bpy.data.objects if o not in start]

        amizade.friend = ghost
        amizade.room(level)
        amizade.friend = friend
        people = {o for objs in plain.values() for o in objs}
        for o in people:
            o.visible_camera = False
        amizade.lights(level)
        camera((0.3, -13.5, 3.1), (0.3, 0, 1.86), 39)
        bpy.context.view_layer.update()  # sem isto as posições ainda estão zeradas
        # Mesa e lanche ficam na frente dos pés; os riscos do soquinho, atrás dos dois.
        front = [o for o in bpy.data.objects if o not in people and o.type in ("MESH", "CURVE") and o.matrix_world.translation.y < -1.6]
        for o in front:
            o.visible_camera = False
        render(str(out / f"sala-{level}.png"), *SEAT_VIEW, samples, 0.42, transparent=False)
        if front:
            for o in bpy.data.objects:
                if o.type in ("MESH", "CURVE"):
                    o.visible_camera = o in front
            render(str(out / f"sala-{level}-frente.png"), *SEAT_VIEW, samples, 0.42)


def party(out, samples):
    """Medalhões da cabra pendurados na sala durante o Ano Novo Chinês, numa camada por cima do quarto."""
    from skins import goat_medal

    reset()
    cord = mat("#2a1512", 0.6)
    for x0, x1, top, drop, n in ((-6.6, -0.6, 4.5, 0.42, 5), (0.6, 6.9, 4.5, 0.42, 5)):
        points = [(x0 + (x1 - x0) * i / 24, 1.4, top - drop * math.sin(math.pi * i / 24)) for i in range(25)]
        tube(points, 0.018, cord, bezier=False)
        for i in range(n):
            t = (i + 0.5) / n
            x, z = x0 + (x1 - x0) * t, top - drop * math.sin(math.pi * t)
            size = 0.31 if i % 2 else 0.24
            tube([(x, 1.4, z), (x, 1.4, z - 0.12)], 0.01, cord, bezier=False)
            goat_medal((x, 1.4, z - 0.12 - size), size, "#c8231c" if i % 2 else "#1f7a6a")
    amizade.lights(3)
    area((0, -6, 4), (0, 1.4, 4), 6, 260, "#ffdfae")
    camera((0.3, -13.5, 3.1), (0.3, 0, 1.86), 39)
    render(str(out / "sala-cabra.png"), *SEAT_VIEW, samples, 0.42)


if __name__ == "__main__":
    out = Path(sys.argv[1])
    samples = int(sys.argv[2]) if len(sys.argv) > 2 else 64
    rest = sys.argv[3:]
    if rest[:1] == ["sala"]:
        rooms(out, samples, [int(v) for v in rest[1:]] or [1, 2, 3, 4, 5])
    elif rest[:1] == ["festa"]:
        party(out, samples)
    elif rest[:1] == ["skins"]:
        from skins import SKINS

        where = [v for v in rest[1:] if v in CROPS] or list(CROPS)
        poses(out, samples, where, [v for v in rest[1:] if v not in CROPS] or list(SKINS))
    elif rest[:1] == ["pecas"]:
        where = [v for v in rest[1:] if v in CROPS] or list(CROPS)
        poses(out, samples, where, pieces=[v for v in rest[1:] if v not in CROPS])
    else:
        poses(out, samples, rest or ["esq", "dir", "pe"])
