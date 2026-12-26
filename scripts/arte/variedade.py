"""Mais variedade no Criador (ADR-096): traços, cabelos, barbas, joias, chapéus e roupas.

Usado por `personagem.py pecas`, junto com `pecas.py` e `trajes.py`, nos mesmos encaixes. Arte própria:
tipos e épocas, nunca personagem conhecido, marca ou símbolo de franquia.
"""

import math
import random

from base import *  # noqa: F403
from herois import GOLD, STEEL
from pecas import INK, LENS_Y, LENS_Z, dot, frame, glint, lens, line, rounded, see_through, shine, spike
from trajes import band, drape, lapels, shoes, short_sleeves, shorts, tie_plate


def star(radius, inner=0.45, points=5):
    out = []
    for i in range(points * 2):
        a, r = math.pi / 2 + i * math.pi / points, radius if i % 2 == 0 else radius * inner
        out.append((math.cos(a) * r, math.sin(a) * r))
    return out


def ring_points(center, rx, ry, n=32, wave=0.0):
    return [Vector(center) + Vector((math.cos(a) * rx, math.sin(a) * ry, wave * math.sin(a * 2))) for a in [i / n * 2 * math.pi for i in range(n + 1)]]


# ---------------------------------------------------------------------------
# Rosto
# ---------------------------------------------------------------------------


def eyes(P, kind):
    ink, iris, white = mat(INK, 0.08, coat=1), P.tint(0.15, coat=1), mat("#fbfaf7", 0.25, coat=0.6)
    for side in (-1, 1):
        if kind == "puxados":
            dot(side, 0.01, 0, -0.016, (0.135, 0.042, 0.078), white)
            dot(side, 0, 0, 0.008, (0.075, 0.034, 0.074), iris)
            dot(side, 0, 0, 0.03, (0.04, 0.018, 0.042), ink)
            line(side, ((-0.135, -0.03), (-0.04, 0.07), (0.07, 0.085), (0.19, 0.085)), [0.012, 0.026, 0.03, 0.005], ink, 0.028)
        elif kind == "bravos":
            dot(side, 0.005, -0.03, -0.018, (0.12, 0.044, 0.1), white)
            dot(side, -0.018, -0.035, 0.008, (0.078, 0.036, 0.082), iris)
            dot(side, -0.018, -0.03, 0.03, (0.038, 0.02, 0.046), ink)
            line(side, ((-0.14, 0.0), (-0.02, 0.045), (0.14, 0.105)), [0.02, 0.036, 0.014], ink, 0.03)
        else:  # estrela e duplo: olhos grandes
            tone = mat("#e8a92c", 0.15, coat=1) if kind == "duplo" and side == 1 else iris
            dot(side, 0.005, 0, -0.018, (0.124, 0.045, 0.146), white)
            dot(side, -0.012, -0.004, 0.008, (0.092, 0.036, 0.126), tone)
            line(side, ((-0.128, 0.05), (-0.055, 0.132), (0.055, 0.142), (0.142, 0.062), (0.178, 0.088)), [0.014, 0.026, 0.032, 0.022, 0.006], ink, 0.028)
            if kind == "estrela":
                spot, turn = on_face(side * 0.243, -0.03, 0.046)
                plate(star(0.075, 0.48), 0.012, mat("#fff3b0", 0.3, glow=1.4), spot, [math.degrees(v) for v in turn], 0.004)
            else:
                dot(side, -0.012, 0.006, 0.03, (0.05, 0.02, 0.073), ink)
        if kind == "duplo":
            shine(side)
        elif kind != "estrela":
            dot(side, 0.03 * side, 0.03 if kind == "puxados" else 0.005, 0.044, (0.026, 0.012, 0.03), mat("#ffffff", 0.3, glow=1.1))


def brows(P, kind):
    hair = P.tint(0.6)
    for side in (-1, 1):
        if kind == "arqueada":
            tube([on_face(side * x, z, 0.018)[0] for x, z in ((0.12, 0.165), (0.29, 0.255), (0.42, 0.17))], [0.024, 0.03, 0.008], hair)
        else:  # unida
            tube([on_face(side * x, z, 0.018)[0] for x, z in ((0.0, 0.165), (0.12, 0.185), (0.27, 0.225), (0.4, 0.185))], [0.022, 0.032, 0.04, 0.018], hair)


def mouth(P, kind):
    lip, inside, white = mat("#6b2a20", 0.5), mat("#5c1a17", 0.5), mat("#ffffff", 0.3)

    def curve(points, radii, material=lip, out=0.004):
        tube([on_face(x, z, out)[0] for x, z in points], radii, material)

    def oval(x, z, out, size, material):
        spot, turn = on_face(x, z, out)
        ball(spot, size, material, turn)

    if kind == "gatinho":
        for side in (-1, 1):
            curve([(0, -0.255), (side * 0.03, -0.295), (side * 0.075, -0.3), (side * 0.12, -0.262)], [0.014, 0.017, 0.017, 0.01])
    elif kind == "beijo":
        pink = mat("#d8526a", 0.25, coat=0.8)
        for z, w in ((-0.268, 0.068), (-0.32, 0.074)):
            oval(0, z, 0.012, (w, 0.042, 0.034), pink)
    elif kind == "chiclete":
        curve([(-0.06, -0.285), (0, -0.28), (0.06, -0.285)], [0.012, 0.02, 0.012])
        spot, _ = on_face(0, -0.3, 0.13)
        ball(spot, 0.15, mat("#ff8fbd", 0.12, coat=1))
        ball(spot + Vector((-0.055, -0.12, 0.06)), (0.03, 0.014, 0.022), mat("#ffffff", 0.2, glow=0.8))
    else:  # janelinha e ouro: sorriso aberto
        oval(0, -0.29, -0.018, (0.15, 0.035, 0.08), inside)
        for i, x in enumerate((-0.087, -0.031, 0.031, 0.087)):
            tooth = mat(GOLD, 0.2, 1) if kind == "ouro" and i == 2 else white
            gap = 0.014 if kind == "janelinha" and i in (1, 2) else 0
            oval(x + math.copysign(gap, x), -0.258, 0.006, (0.024 if gap else 0.03, 0.018, 0.034), tooth)


def mark(P, kind):
    def oval(x, z, size, material, out=0.0):
        spot, turn = on_face(x, z, out)
        ball(spot, size, material, turn)

    if kind not in ("vitiligo", "olheiras"):
        for side in (-1, 1):
            oval(side * 0.42, -0.2, (0.1, 0.022, 0.06), mat("#e8765e", 0.6), -0.012)
    if kind == "vitiligo":
        pale = mat("#e2ac86", 0.5)
        for x, z, w, h in ((-0.36, 0.06, 0.13, 0.17), (-0.46, -0.1, 0.09, 0.12), (-0.28, 0.2, 0.09, 0.07), (0.12, -0.3, 0.13, 0.09), (0.24, -0.38, 0.1, 0.07), (0.44, 0.24, 0.08, 0.07), (0.02, 0.36, 0.09, 0.05)):
            oval(x, z, (w, 0.02, h), pale, -0.017)
    elif kind == "covinhas":
        shade = mat("#a4553c", 0.6)
        for side in (-1, 1):
            tube([on_face(side * x, z, 0.0)[0] for x, z in ((0.2, -0.22), (0.225, -0.265), (0.205, -0.315))], [0.004, 0.013, 0.004], shade)
    elif kind == "olheiras":
        shade = mat("#6d4a68", 0.7)
        for side in (-1, 1):
            tube([on_face(side * x, z, -0.004)[0] for x, z in ((0.14, -0.165), (0.26, -0.2), (0.38, -0.165))], [0.008, 0.026, 0.008], shade)
    elif kind == "tatuagem":
        ink = P.tint(0.6)
        for path in (((0.34, 0.3), (0.5, 0.2), (0.56, 0.0), (0.46, -0.16)), ((0.47, 0.3), (0.62, 0.12), (0.63, -0.06)), ((0.44, 0.05), (0.5, -0.03), (0.4, -0.1))):
            tube([on_face(x, z, 0.0)[0] for x, z in path], [0.004, *[0.022] * (len(path) - 2), 0.004], ink)
    elif kind == "estrelinhas":
        for side in (-1, 1):
            for x, z, r in ((0.36, -0.17, 0.052), (0.49, -0.1, 0.034), (0.47, -0.25, 0.028)):
                spot, turn = on_face(side * x, z, 0.008)
                plate(star(r), 0.012, P.tint(0.35, coat=0.6), spot, [math.degrees(v) for v in turn], 0.003)


# ---------------------------------------------------------------------------
# Cabelo e barba
# ---------------------------------------------------------------------------


def over_head(x, start, end, steps=9, lift=0.0):
    """Uma linha da testa à nuca, na distância `x` do meio da cabeça."""
    points = []
    for j in range(steps):
        a = math.radians(start + (end - start) * j / (steps - 1))
        r = math.sqrt(max(0.02, 1 - (x / 0.76) ** 2))
        points.append(HEAD + Vector((x, math.sin(a) * (0.72 + lift) * r, math.cos(a) * (0.73 + lift) * r)))
    return points


def hair(P, kind):
    h, name, layer = P.tint(0.42), f"cabelo-{kind}", P.layer
    with layer(f"{name}-tras"):
        if kind == "trancinhas":
            for row in range(2):
                for i in range(13):
                    a = math.pi * (-0.05 + 1.1 * i / 12)
                    x, y = math.cos(a) * (0.7 - row * 0.12), 0.06 + math.sin(a) * (0.44 - row * 0.1)
                    low = 0.92 + 0.07 * math.sin(i * 2.1 + row)
                    path = [Vector((x, y, 2.2)).lerp(Vector((x * 1.1, y + 0.05, low)), t / 13) for t in range(14)]
                    for j, spot in enumerate(path):
                        ball(spot, (0.058, 0.058, 0.062), h, (0, 24 if j % 2 else -24, 0))
                    if i % 3 == 0:
                        ball(path[-2], 0.064, mat(GOLD, 0.25, 1))
        elif kind == "jogado":
            for i in range(8):
                t = i / 7
                x = 0.74 - 0.42 * t
                tube([(x * 0.8, 0.1 + 0.3 * t, 2.25), (x * 1.1 + 0.06, 0.04 + 0.26 * t, 1.7), (x * 1.06, -0.04 + 0.2 * t, 1.02 + 0.06 * math.sin(i * 2))], [0.19, 0.2, 0.03], h)
        elif kind == "cortina":
            for i in range(9):
                a = math.pi * (0.04 + 0.92 * i / 8)
                x, y = math.cos(a) * 0.66, 0.08 + math.sin(a) * 0.42
                tube([(x, y, 2.1), (x * 1.08, y + 0.05, 1.86), (x * 1.0, y + 0.02, 1.68)], [0.18, 0.17, 0.05], h)
        elif kind == "boxeadora":
            for side in (-1, 1):
                for i in range(8):
                    t = i / 7
                    ball((side * (0.44 + 0.05 * math.sin(t * 5)), 0.4 - 0.62 * t**0.6, 1.72 - t * 0.74), (0.11 - 0.035 * t, 0.1 - 0.03 * t, 0.085), h, (0, side * (20 if i % 2 else -20), 0))
                ball((side * 0.46, -0.24, 0.94), 0.06, mat("#d23b2c", 0.5))
    with layer(f"{name}-base"):
        thin = {"boxeadora": 0.03, "quadrado": 0.025, "trancinhas": 0.03}.get(kind, 0.06)
        front = {"boxeadora": 0.44, "quadrado": 0.42, "trancinhas": 0.42, "cortina": 0.42}.get(kind, 0.36)
        P.scalp(h, front, {"trancinhas": -0.7, "jogado": -0.7, "cortina": -0.62, "boxeadora": -0.62, "pixie": -0.55}.get(kind, -0.45), thick=thin)
        if kind == "trancinhas":
            for side in (-1, 1):
                for x in (0.7, 0.62):
                    for j in range(13):
                        t = j / 12
                        ball((side * (x + 0.08 * math.sin(math.pi * t)), -0.24 - (0.7 - x), 2.12 - t * 1.0), (0.052, 0.052, 0.058), h, (0, 24 if j % 2 else -24, 0))
        elif kind == "jogado":
            tube([(0.6, -0.36, 2.2), (0.8, -0.34, 1.75), (0.7, -0.38, 1.12)], [0.15, 0.17, 0.02], h)
        elif kind == "pixie":
            for side in (-1, 1):
                P.strands(h, [([(side * 0.56, 0.2, 0.03), (side * 0.63, 0.0, 0.05), (side * 0.56, -0.2, 0.04)], 0.085)])
    with layer(f"{name}-mechas"):
        if kind == "cortina":
            for side in (-1, 1):
                P.strands(h, [([(side * 0.01, 0.6, 0.05), (side * 0.16, 0.46, 0.11), (side * 0.4, 0.22, 0.11), (side * 0.58, -0.06, 0.09), (side * 0.64, -0.24, 0.05)], 0.15), ([(side * 0.04, 0.62, 0.05), (side * 0.3, 0.5, 0.1), (side * 0.56, 0.2, 0.09)], 0.13)])
        elif kind == "pixie":
            for x0, x1, z1 in ((-0.34, -0.56, 0.08), (-0.22, -0.4, 0.16), (-0.1, -0.2, 0.2), (0.04, 0.02, 0.21), (0.18, 0.24, 0.2), (0.3, 0.44, 0.13)):
                P.strands(h, [([(x0 * 0.6 + 0.12, 0.6, 0.04), ((x0 + x1) / 2, 0.44, 0.1), (x1, z1, 0.05)], 0.11)])
        elif kind == "jogado":
            P.strands(h, [([(-0.36, 0.5, 0.05), (-0.05, 0.54, 0.13), (0.34, 0.36, 0.13), (0.58, 0.0, 0.09), (0.62, -0.26, 0.05)], 0.17), ([(-0.38, 0.46, 0.03), (-0.5, 0.26, 0.05), (-0.58, 0.02, 0.03)], 0.09)])
        elif kind == "boxeadora":
            for side in (-1, 1):
                for x in (0.17, 0.46):
                    path = over_head(side * x, -52, 96, 13, 0.03)
                    for j, spot in enumerate(path):
                        ball(spot, (0.105, 0.085, 0.075), h, (0, 0, 22 if j % 2 else -22))
        elif kind == "trancinhas":
            for i in range(9):
                path = over_head(-0.56 + i * 0.14, -50, 60, 10, 0.02)
                for spot in path:
                    ball(spot, (0.056, 0.066, 0.05), h)
        elif kind == "quadrado":
            for i in range(9):
                spot = on_face(-0.48 + i * 0.12, 0.4, 0.05)[0]
                tube([spot, spot + Vector((0, 0.02, 0.2))], 0.085, h)
    with layer(f"{name}-volume"):
        if kind == "quadrado":
            rnd = random.Random(8)
            lathe([(0.02, 0.3), (0.66, 0.28), (0.72, 0.6), (0.75, 0.98), (0.68, 1.05), (0.02, 1.07)], h, HEAD + Vector((0, 0.05, 0)), squash=0.92)
            for i in range(110):
                a, z = rnd.uniform(0, 2 * math.pi), rnd.uniform(0.4, 1.0)
                r = 0.66 + 0.09 * z
                ball(HEAD + Vector((math.cos(a) * r, 0.05 + math.sin(a) * r * 0.92, z)), 0.085, h)
        elif kind in ("cortina", "jogado"):
            ball(HEAD + Vector((0, 0.18, 0.14)), (0.81, 0.73, 0.71), h)
        elif kind == "pixie":
            for i in range(8):
                x = -0.42 + i * 0.12
                spike(P, h, HEAD + Vector((x, 0.0, 0.62 - abs(x) * 0.3)), HEAD + Vector((x * 1.2 - 0.08, -0.25, 0.88 - abs(x) * 0.4)), 0.17)
            ball(HEAD + Vector((0, 0.18, 0.12)), (0.79, 0.71, 0.69), h)


def beard(P, kind):
    hair_mat = P.tint(0.5)

    def both(path, radii):
        for side in (-1, 1):
            tube([on_face(side * x, z, o)[0] for x, z, o in path], radii, hair_mat)

    if kind == "fino":
        both(((0.02, -0.2, 0.02), (0.1, -0.205, 0.024), (0.19, -0.235, 0.018)), [0.014, 0.018, 0.005])
    elif kind == "mosca":
        tube([on_face(0, z, o)[0] for z, o in ((-0.37, 0.02), (-0.43, 0.04), (-0.49, 0.03))], [0.03, 0.045, 0.01], hair_mat)
    elif kind == "ancora":
        both(((0.02, -0.2, 0.03), (0.11, -0.21, 0.035), (0.2, -0.245, 0.02)), [0.024, 0.03, 0.006])
        both(((0.0, -0.45, 0.04), (0.1, -0.46, 0.045), (0.21, -0.4, 0.03)), [0.055, 0.045, 0.006])
        tube([on_face(0, z, o)[0] for z, o in ((-0.37, 0.02), (-0.46, 0.05))], [0.022, 0.045], hair_mat)
        tube([on_face(0, -0.45, 0.04)[0], Vector((0, -0.62, 1.46))], [0.075, 0.01], hair_mat)
    elif kind == "suicas":  # costeletas que se juntam ao bigode; o queixo fica livre
        both(((0.02, -0.185, 0.03), (0.17, -0.2, 0.04), (0.34, -0.3, 0.05), (0.5, -0.33, 0.06), (0.62, -0.14, 0.05), (0.66, 0.06, 0.02)), [0.03, 0.04, 0.075, 0.115, 0.1, 0.05])
    elif kind == "lenhador":
        def keep(x, y, z):
            around = min(-0.33 + 0.75 * max(0.0, abs(x) - 0.28) - z, 0.36 - y)
            lips = math.hypot(x * 3.6, (z + 0.4) * 5) - 1
            return min(around, lips) if y < -0.2 else around

        shell(HEAD, 0.72, keep, hair_mat, 0.1, (1.04, 0.98, 0.99))
        for i in range(9):
            x = -0.4 + i * 0.1
            tube([Vector((x, -0.55, 1.6)), Vector((x * 1.02, -0.66, 1.42)), Vector((x * 0.86, -0.6, 1.16 + abs(x) * 0.25))], [0.13, 0.14, 0.05], hair_mat)
        both(((0.015, -0.175, 0.05), (0.17, -0.2, 0.09), (0.33, -0.22, 0.11), (0.46, -0.12, 0.13)), [0.04, 0.055, 0.045, 0.008])


# ---------------------------------------------------------------------------
# Óculos, máscaras e brincos
# ---------------------------------------------------------------------------


def glasses(P, kind):
    rim = P.tint(0.25, coat=0.9)
    if kind == "leitura":
        shape = [(x, min(z, 0.01) - 0.05) for x, z in rounded(0.255, 0.16, 0.13, 2.4)]
        frame(shape, rim, 0.02)
        lens(shape, see_through("#dff1ff", 0.16))
        tube([(-0.1, LENS_Y - 0.03, LENS_Z - 0.05), (0, LENS_Y - 0.05, LENS_Z - 0.02), (0.1, LENS_Y - 0.03, LENS_Z - 0.05)], 0.018, rim)
    elif kind == "esportivo":
        shell(HEAD, 0.775, lambda x, y, z: min(0.13 - z + 0.1 * abs(x), z + 0.19 - 0.16 * abs(x) - (0.12 if abs(x) < 0.1 else 0), -0.22 - y), P.tint(0.05, coat=1), 0.03, (1.02, 0.99, 1.0))
        frame_dark = mat("#15161d", 0.35, coat=0.6)
        tube([HEAD + Vector((x, -0.79 * math.sqrt(max(0.0, 1 - (x / 0.8) ** 2)), 0.095 + 0.08 * abs(x))) for x in (-0.74, -0.5, -0.25, 0, 0.25, 0.5, 0.74)], 0.026, frame_dark)
        for side in (-1, 1):
            tube([HEAD + Vector((side * 0.74, -0.3, 0.18)), HEAD + Vector((side * 0.79, 0.0, 0.06))], 0.03, frame_dark)
        glint(0.03, 0.07)
    elif kind == "coracao":
        shape = []
        for i in range(36):
            a = i / 36 * 2 * math.pi
            shape.append((0.265 + 0.0122 * 16 * math.sin(a) ** 3, 0.0118 * (13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a)) + 0.01))
        shape = shape[::-1]
        frame(shape, rim, 0.028)
        lens(shape, see_through("#ff5c86", 0.62, 0.03))
        glint(0.04, 0.06)
        tube([(-0.07, LENS_Y - 0.03, LENS_Z + 0.05), (0.07, LENS_Y - 0.03, LENS_Z + 0.05)], 0.026, rim)


def mask(P, kind):
    cloth = P.tint(0.8)
    shell(HEAD, 0.75, lambda x, y, z: min(-0.14 - z - 0.3 * max(0, abs(x) - 0.2), -0.25 - y), cloth, 0.03, (1.0, 1.02, 0.98))
    for z in (-0.22, -0.32, -0.42):
        tube([on_face(x, z - 0.03 * (1 - (x / 0.36) ** 2), 0.085)[0] for x in (-0.36, -0.18, 0, 0.18, 0.36)], [0.004, 0.012, 0.013, 0.012, 0.004], cloth)
    for side in (-1, 1):
        for z in (-0.2, -0.38):
            tube([on_face(side * 0.5, z, 0.05)[0], HEAD + Vector((side * 0.8, -0.04, -0.06 if z > -0.3 else -0.16))], 0.012, mat("#f4f1ea", 0.7))


def ears(P, kind):
    gold, steel = mat(GOLD, 0.2, 1), mat(STEEL, 0.15, 1)
    for side in (-1, 1):
        lobe = HEAD + Vector((side * 0.8, -0.08, -0.2))
        if kind == "perola":
            ball(lobe, 0.026, gold)
            ball(lobe + Vector((side * 0.01, -0.02, -0.085)), 0.068, mat("#fbf3e6", 0.12, coat=1))
        elif kind == "alargador":
            out = [math.degrees(v) for v in Vector((side, -0.9, 0)).to_track_quat("Z", "Y").to_euler()]
            lathe([(0.045, -0.03), (0.095, -0.03), (0.095, 0.03), (0.045, 0.03)], P.tint(0.25, coat=0.8), lobe + Vector((0, -0.05, 0)), out, subsurf=0, ring=True)
            ball(lobe + Vector((0, -0.04, 0)), 0.04, mat("#0f0f14", 0.4))
        elif kind == "gota":
            ball(lobe, 0.028, gold)
            tube([lobe, lobe + Vector((side * 0.02, -0.02, -0.12))], 0.008, gold)
            lathe([(0.003, 0.13), (0.03, 0.06), (0.066, -0.02), (0.05, -0.07), (0.003, -0.085)], P.tint(0.05, coat=1), lobe + Vector((side * 0.02, -0.02, -0.24)))
        elif kind == "correntinha" and side == 1:
            top = HEAD + Vector((0.83, -0.06, 0.06))
            for z in (0.0, -0.05):
                lathe([(0.028, -0.014), (0.05, -0.014), (0.05, 0.014), (0.028, 0.014)], steel, top + Vector((0, -0.03, z)), (0, 90, 0), subsurf=0, ring=True)
            ball(lobe, 0.03, steel)
            for i in range(13):
                t = i / 12
                ball(top.lerp(lobe, t) + Vector((0.05 * math.sin(math.pi * t), -0.05, -0.22 * math.sin(math.pi * t))), 0.024 if i % 2 else 0.016, steel)
        elif kind == "correntinha":
            ball(lobe, 0.03, steel)


# ---------------------------------------------------------------------------
# Pescoço e pulso
# ---------------------------------------------------------------------------


def neckwear(P, kind):
    gold, steel = mat(GOLD, 0.18, 1), mat(STEEL, 0.2, 1)
    if kind == "elos":
        for i, spot in enumerate(drape(0.27, 0.32, -0.43, n=19)):
            ball(spot, (0.052, 0.026, 0.04) if i % 2 else (0.034, 0.04, 0.046), gold)
    elif kind == "dupla":
        for drop, r in ((0.2, 0.017), (0.42, 0.021)):
            for spot in drape(drop, 0.27, -0.42, n=29):
                ball(spot, r, steel)
        lathe([(0.004, 0), (0.07, 0), (0.07, 0.025), (0.004, 0.025)], steel, (0, -0.43, 0.96), (90, 0, 0), subsurf=0)
        plate(star(0.046), 0.012, P.tint(0.1, coat=1), (0, -0.462, 0.96), bevel=0.003)
    elif kind == "perolas":
        for spot in drape(0.2, 0.31, -0.41, n=17):
            ball(spot, 0.04, mat("#fbf3e6", 0.12, coat=1))
    elif kind == "gargantilha":
        tube(ring_points((0, -0.05, 1.47), 0.34, 0.33), 0.034, P.tint(0.6), caps=False, bezier=False)
        ball((0, -0.42, 1.45), 0.05, mat("#d8f4ff", 0.03, 0.1, coat=1, glow=0.5))
        lathe([(0.04, -0.012), (0.066, -0.012), (0.066, 0.012), (0.04, 0.012)], gold, (0, -0.42, 1.45), (90, 0, 0), subsurf=0, ring=True)
    elif kind == "cracha":
        ribbon = P.tint(0.6)
        for side in (-1, 1):
            tube([(side * 0.24, -0.28, 1.45), (side * 0.14, -0.41, 1.24), (side * 0.01, -0.44, 0.98)], 0.022, ribbon)
        box((0, -0.45, 0.95), (0.06, 0.03, 0.05), steel, bevel=0.01)
        box((0, -0.455, 0.8), (0.21, 0.022, 0.27), mat("#fbf8f0", 0.35, coat=0.6), bevel=0.008)
        box((0, -0.47, 0.905), (0.21, 0.012, 0.055), ribbon, bevel=0.004)
        ball((0, -0.468, 0.83), (0.038, 0.01, 0.038), mat("#8f96a8", 0.6))
        for z, w in ((0.76, 0.13), (0.725, 0.09)):
            box((0, -0.47, z), (w, 0.008, 0.016), mat("#4a4f66", 0.6), bevel=0.002)
    elif kind == "lenco":
        silk = P.tint(0.4, coat=0.3)
        tube(ring_points((0, -0.04, 1.46), 0.36, 0.34, wave=0.02), 0.075, silk, caps=False, bezier=False)
        ball((0.2, -0.41, 1.42), 0.075, silk)
        for tip in ((0.36, -0.46, 1.18), (0.16, -0.48, 1.14)):
            tube([(0.2, -0.42, 1.41), Vector((0.2, -0.45, 1.41)).lerp(Vector(tip), 0.6), tip], [0.045, 0.075, 0.012], silk)
        for x, z in ((0.3, 1.27), (0.19, 1.28), (0.27, 1.2)):
            ball((x, -0.53, z), (0.016, 0.008, 0.016), mat("#fff6e6", 0.6))


def wristwear(P, kind, pose):
    side = -1 if pose == "esq" else 1
    elbow, hand = (Vector(v) for v in P.hands(pose)[side])
    spot, along = hand.lerp(elbow, 0.42), (elbow - hand).normalized()
    turn = [math.degrees(v) for v in along.to_track_quat("Z", "Y").to_euler()]
    front = (Vector((0, -1, 0.25)) - along * along.dot(Vector((0, -1, 0.25)))).normalized()
    out = [math.degrees(v) for v in front.to_track_quat("Z", "Y").to_euler()]

    def cuff(radius, half, material, at=spot):
        lathe([(radius - 0.03, -half), (radius, -half), (radius, half), (radius - 0.03, half)], material, at, turn, subsurf=0, ring=True)

    if kind == "cronografo":
        steel = mat(STEEL, 0.18, 1)
        for i in (-1, 0, 1):
            cuff(0.18 if i else 0.186, 0.018, steel, spot + along * (i * 0.04))
        lathe([(0.004, 0), (0.115, 0), (0.12, 0.03), (0.1, 0.05), (0.004, 0.05)], steel, spot + front * 0.16, out, subsurf=0)
        lathe([(0.004, 0.045), (0.09, 0.045), (0.09, 0.06), (0.004, 0.06)], P.tint(0.2, coat=1), spot + front * 0.16, out, subsurf=0)
        for tip in ((0.03, 0, 0.05), (-0.05, 0, 0.01)):
            tube([spot + front * 0.23, spot + front * 0.23 + Vector(tip)], 0.008, mat("#ffffff", 0.3, glow=0.5))
    elif kind == "couro":
        cuff(0.18, 0.085, P.tint(0.6))
        for z in (-0.06, 0.06):
            cuff(0.186, 0.01, mat("#f2dfb8", 0.7), spot + along * z)
        for dz in (-0.03, 0.03):
            ball(spot + front * 0.185 + along * dz, 0.024, mat(GOLD, 0.25, 1))
    elif kind == "elos":
        gold = mat(GOLD, 0.18, 1)
        for j in range(20):
            a = j / 20 * 2 * math.pi
            offset = Vector((math.cos(a) * 0.172, math.sin(a) * 0.172, 0))
            offset.rotate(along.to_track_quat("Z", "Y"))
            ball(spot + offset, 0.034 if j % 2 else 0.026, gold)


# ---------------------------------------------------------------------------
# Chapéus
# ---------------------------------------------------------------------------


def headwear(P, kind):
    c, gold = P.tint(0.75), mat(GOLD, 0.22, 1)
    if kind == "boina":
        shell(HEAD, 0.785, lambda _x, y, z: 0.1 - abs(z - 0.42 + 0.32 * (y + 1) / 2), c, 0.04, (1.02, 0.97, 0.99))
        lathe([(0.02, 0.0), (0.68, 0.0), (0.9, 0.1), (0.88, 0.24), (0.55, 0.36), (0.02, 0.4)], c, HEAD + Vector((0.07, 0.08, 0.44)), (9, 14, 0))
        ball(HEAD + Vector((0.17, 0.02, 0.86)), (0.045, 0.045, 0.06), c)
    elif kind == "pescador":
        lathe([(0.02, 0.42), (0.55, 0.42), (0.66, 0.36), (0.74, 0.06), (0.8, 0.0), (1.02, -0.17), (1.0, -0.21), (0.76, -0.06), (0.02, -0.03)], c, HEAD + Vector((0, 0.03, 0.38)), (7, 0, 0))
        for r, z in ((0.88, -0.055), (0.96, -0.12)):
            lathe([(r - 0.012, z), (r, z + 0.014), (r + 0.012, z), (r, z - 0.014)], mat("#f4f1ea", 0.8), HEAD + Vector((0, 0.03, 0.385)), (7, 0, 0), ring=True, subsurf=0)
    elif kind == "panama":
        cream = mat("#f1e6cc", 0.8)
        tilt = (8, 0, 0)
        lathe([(0.02, -0.02), (0.9, -0.05), (1.04, 0.02), (1.0, 0.05), (0.72, 0.03), (0.02, 0.05)], cream, (0, 0.04, 2.5), tilt)
        lathe([(0.02, 0), (0.69, 0), (0.64, 0.3), (0.52, 0.45), (0.02, 0.4)], cream, (0, 0.04, 2.5), tilt)
        lathe([(0.6, 0), (0.712, 0), (0.695, 0.14), (0.6, 0.14)], c, (0, 0.04, 2.53), tilt)
    elif kind == "flores":
        leaf = mat("#4f8f4a", 0.6)
        rnd = random.Random(6)
        for i in range(11):
            x = -0.6 + i * 0.12
            spot, turn = on_face(x, 0.38 + 0.1 * (1 - (x / 0.6) ** 2), 0.07)
            ball(spot + Vector((0.05, 0.02, 0.03)), (0.09, 0.04, 0.045), leaf, (0, rnd.uniform(-40, 40), 0))
            if i % 2 == 0:
                r = 0.062 if i % 4 else 0.078
                petal = c if i % 4 == 0 else mat("#fff3e0", 0.7)
                for k in range(5):
                    a = k / 5 * 2 * math.pi + i
                    ball(spot + Vector((math.cos(a) * r, -0.035, math.sin(a) * r)), (r * 0.8, 0.03, r * 0.8), petal)
                ball(spot + Vector((0, -0.06, 0)), 0.034, mat("#ffd23a", 0.6))
    elif kind == "laco":
        silk = P.tint(0.4, coat=0.3)
        for side in (-1, 1):
            tube([(0.3 + side * 0.04, -0.3, 2.62), (0.3 + side * 0.24, -0.32, 2.76), (0.3 + side * 0.4, -0.26, 2.72 if side == 1 else 2.86)], [0.05, 0.15, 0.13], silk)
            tube([(0.3, -0.32, 2.62), (0.3 + side * 0.12, -0.42, 2.5), (0.3 + side * 0.2, -0.46, 2.36)], [0.04, 0.07, 0.014], silk)
        ball((0.3, -0.34, 2.64), (0.075, 0.07, 0.085), silk)
    elif kind == "testeira":
        towel = P.tint(0.95)
        shell(HEAD, 0.78, lambda _x, y, z: 0.085 - abs(z - 0.3 + 0.24 * (y + 1) / 2), towel, 0.05, (1.02, 0.97, 0.99))
        shell(HEAD, 0.795, lambda _x, y, z: 0.02 - abs(z - 0.3 + 0.24 * (y + 1) / 2), mat("#f4f1ea", 0.9), 0.05, (1.02, 0.97, 0.99))
    elif kind == "antenas":
        dark = mat("#1b1c26", 0.4, 0.5, coat=0.6)
        arc = [HEAD + Vector((math.cos(a) * 0.8, 0.0, math.sin(a) * 0.76)) for a in [math.pi * i / 14 for i in range(15)]]
        tube(arc, 0.045, dark)
        for side in (-1, 1):
            lathe([(0.02, 0), (0.17, 0), (0.18, 0.05), (0.13, 0.11), (0.02, 0.11)], P.tint(0.3, coat=0.8), HEAD + Vector((side * 0.78, 0, 0)), (0, side * 90, 0))
            tube([HEAD + Vector((side * 0.84, 0, 0.1)), HEAD + Vector((side * 0.9, 0, 0.55)), HEAD + Vector((side * 0.98, 0.02, 0.92))], [0.03, 0.02, 0.014], dark)
            ball(HEAD + Vector((side * 0.98, 0.02, 0.95)), 0.058, mat("#6fe6ff", 0.2, glow=2.4))


# ---------------------------------------------------------------------------
# Roupas
# ---------------------------------------------------------------------------


def plaid(P):
    """Flanela xadrez: faixas que escurecem a cor escolhida, na vertical e na horizontal."""
    material = bpy.data.materials.new("xadrez")
    material.use_nodes = True
    material["tinge"] = 1
    nodes, links = material.node_tree.nodes, material.node_tree.links
    skin_node = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    skin_node.inputs["Roughness"].default_value = 0.85
    where, axes = nodes.new("ShaderNodeTexCoord"), nodes.new("ShaderNodeSeparateXYZ")
    links.new(where.outputs["Object"], axes.inputs[0])
    shades = []
    for axis, size in (("X", 0.15), ("Z", 0.15)):
        wrap, step, shade = nodes.new("ShaderNodeMath"), nodes.new("ShaderNodeMath"), nodes.new("ShaderNodeMath")
        wrap.operation, wrap.inputs[1].default_value = "PINGPONG", size / 2
        step.operation, step.inputs[1].default_value = "GREATER_THAN", size * 0.29
        shade.operation, shade.inputs[1].default_value, shade.inputs[2].default_value = "MULTIPLY_ADD", -0.62, 0.9
        links.new(axes.outputs[axis], wrap.inputs[0])
        links.new(wrap.outputs[0], step.inputs[0])
        links.new(step.outputs[0], shade.inputs[0])
        shades.append(shade)
    both = nodes.new("ShaderNodeMath")
    both.operation = "MULTIPLY"
    links.new(shades[0].outputs[0], both.inputs[0])
    links.new(shades[1].outputs[0], both.inputs[1])
    links.new(both.outputs[0], skin_node.inputs["Base Color"])
    return material


def outfit(P, kind, pose):
    c, gold, steel = P.tint(0.7), mat(GOLD, 0.25, 1), mat(STEEL, 0.28, 1)
    white, dark, jeans = mat("#f1eee6", 0.65), mat("#1b1c24", 0.55), mat("#3a4f7e", 0.8)
    polished = mat("#14110f", 0.15, coat=1)
    arms = P.hands(pose).items()
    gloves = None

    def at_arm(t, size, material):
        for _, (elbow, hand) in arms:
            ball(Vector(hand).lerp(Vector(elbow), t), size, material)

    def stripe_arms(material, dy=-0.13):
        for side, (elbow, hand) in arms:
            tube([(side * 0.42, dy, 1.34), Vector(elbow) + Vector((side * 0.03, dy, 0.03)), Vector(hand).lerp(Vector(elbow), 0.3) + Vector((0, dy, 0.02))], 0.022, material)

    if kind == "trespassado":
        cloth, edge = P.tint(0.55), P.tint(0.35)
        P.torso(cloth, cloth, polished, pose, 0.03)
        lapels(edge, low=1.06)
        tie_plate(mat("#2b3350", 0.4, coat=0.3), length=0.3)
        for z in (1.0, 0.86, 0.72):
            for x in (-0.13, 0.13):
                ball((x, -0.392, z), 0.03, gold)
        tube([(0.02, -0.39, 1.06), (0.2, -0.385, 0.96), (0.2, -0.375, 0.56)], 0.014, edge)
        plate([(-0.07, 0), (0.07, 0), (0.05, 0.06), (0.015, 0.03), (-0.02, 0.075), (-0.05, 0.03)], 0.03, mat("#d23b2c", 0.5), (0.27, -0.375, 1.2), (0, 0, 14), 0.008)
        P.sleeves(cloth, pose, 0.148)
        at_arm(0.3, 0.139, white)
    elif kind == "colete":
        P.torso(white, mat("#2a2f3d", 0.7), polished, pose, 0.0)
        for side in (-1, 1):
            tube([(side * 0.27, -0.24, 1.44), (side * 0.25, -0.33, 1.1), (side * 0.27, -0.31, 0.7)], [0.1, 0.15, 0.15], c)
            plate([(side * 0.005, 1.0), (side * 0.2, 1.36), (side * 0.32, 1.3), (side * 0.34, 0.68), (side * 0.12, 0.52), (side * 0.005, 0.62)][:: -1 if side == 1 else 1], 0.05, c, (0, -0.385, 0), bevel=0.018)
        band(0.58, 0.436, 0.62, c)
        for z in (0.94, 0.82, 0.7):
            ball((0, -0.43, z), 0.024, gold)
        tube([(0.02, -0.44, 0.84), (0.14, -0.45, 0.74), (0.25, -0.43, 0.82)], 0.011, gold)
        tie_plate(mat("#8c1f28", 0.4, coat=0.3), 1.38, -0.4, 0.36)
        P.sleeves(white, pose, 0.145)
        at_arm(0.75, 0.152, white)
    elif kind == "tailleur":
        cloth, edge = P.tint(0.55), P.tint(0.35)
        lathe([(0.02, 0.5), (0.41, 0.5), (0.43, 0.62), (0.36, 0.88), (0.41, 1.16), (0.37, 1.38), (0.24, 1.48), (0.02, 1.5)], cloth, squash=0.8)
        lapels(edge, low=0.98)
        if pose == "pe":
            lathe([(0.02, 0.4), (0.4, 0.4), (0.42, 0.5), (0.42, 0.62), (0.02, 0.66)], cloth, squash=0.84)
        else:
            for side in (-1, 1):
                tube([(side * 0.18, -0.1, 0.62), (side * 0.22, -0.56, 0.67)], [0.24, 0.225], cloth)
        for z in (0.9, 0.78):
            ball((0.0, -0.36, z), 0.028, gold)
        ball((0.25, -0.36, 1.24), (0.045, 0.03, 0.045), mat("#d8f4ff", 0.03, 0.1, coat=1, glow=0.6))
        P.sleeves(cloth, pose, 0.138)
        shoes(pose, edge, "#14110f")
    elif kind == "agasalho":
        fabric = P.tint(0.45, coat=0.25)
        P.torso(fabric, fabric, fabric, pose, 0.03)
        lathe([(0.2, 1.38), (0.32, 1.4), (0.34, 1.52), (0.28, 1.56)], fabric, squash=0.9)
        tube([(0, -0.35, 1.52), (0, -0.39, 1.2), (0, -0.385, 0.58)], 0.013, steel)
        band(0.52, 0.468, 0.08, dark)
        for side in (-1, 1):
            tube([(side * 0.36, -0.2, 1.36), (side * 0.18, -0.385, 1.2), (side * 0.03, -0.41, 1.1)], 0.026, white)
            if pose == "pe":
                tube([(side * 0.34, -0.06, 0.62), (side * 0.41, -0.05, 0.4), (side * 0.42, -0.05, 0.26)], 0.024, white)
            else:
                tube([(side * 0.38, -0.2, 0.68), (side * 0.45, -0.7, 0.72), (side * 0.44, -0.86, 0.3)], 0.024, white)
        P.sleeves(fabric, pose, 0.155)
        stripe_arms(white)
        at_arm(0.24, 0.138, dark)
        shoes(pose, "#f4f1ea", "#e2552c", sock=fabric)
    elif kind == "regata":
        lathe([(0.02, 0.5), (0.4, 0.5), (0.43, 0.66), (0.42, 0.95), (0.42, 1.16), (0.34, 1.32), (0.2, 1.4), (0.02, 1.41)], c, squash=0.8)
        for side in (-1, 1):
            tube([(side * 0.22, -0.3, 1.28), (side * 0.23, -0.12, 1.46), (side * 0.22, 0.14, 1.36)], 0.055, c)
        for x in (-0.12, 0.12):
            plate([(x - 0.05, 0.92), (x + 0.05, 0.92), (x + 0.05, 1.18), (x - 0.05, 1.18)], 0.02, white, (0, -0.37, 0), bevel=0.012)
        shorts(P, dark, pose)
        for side in (-1, 1):
            if pose == "pe":
                tube([(side * 0.4, -0.04, 0.7), (side * 0.455, -0.04, 0.46)], 0.025, c)
        shoes(pose, c, sock=white)
    elif kind == "piloto":
        suit = P.tint(0.4, coat=0.4)
        P.torso(suit, suit, white, pose, 0.02)
        lathe([(0.2, 1.38), (0.32, 1.4), (0.34, 1.54), (0.27, 1.56)], dark, squash=0.9)
        for side in (-1, 1):
            tube([(side * 0.31, -0.22, 1.42), (side * 0.24, -0.35, 1.12), (side * 0.26, -0.34, 0.6)], 0.045, white)
            tube([(side * 0.37, -0.17, 1.4), (side * 0.31, -0.32, 1.12), (side * 0.33, -0.3, 0.6)], 0.02, dark)
            ball((side * 0.46, 0, 1.33), (0.18, 0.2, 0.12), dark)
        band(0.74, 0.457, 0.09, dark)
        box((0, -0.375, 0.785), (0.15, 0.05, 0.1), steel, bevel=0.02)
        for i in range(3):
            for j in range(2):
                box((-0.045 + i * 0.045, -0.392, 1.14 + j * 0.045), (0.045, 0.02, 0.045), white if (i + j) % 2 else dark, bevel=0.002)
        P.sleeves(suit, pose, 0.15)
        stripe_arms(white)
        gloves = mat("#1b1c24", 0.5)
    elif kind == "macacao":
        denim = P.tint(0.8)
        P.torso(mat("#f4efe4", 0.8), denim, mat("#8a5a34", 0.5), pose, 0.0)
        lathe([(0.02, 0.48), (0.4, 0.48), (0.455, 0.64), (0.45, 0.84), (0.02, 0.86)], denim, squash=0.82)
        plate([(-0.24, 0.8), (0.24, 0.8), (0.2, 1.18), (-0.2, 1.18)], 0.05, denim, (0, -0.375, 0), bevel=0.02)
        plate([(-0.11, 0.9), (0.11, 0.9), (0.11, 1.06), (-0.11, 1.06)], 0.03, denim, (0, -0.415, 0), bevel=0.012)
        tube([(-0.1, -0.44, 1.045), (0.1, -0.44, 1.045)], 0.009, mat("#f0c35a", 0.6))
        for side in (-1, 1):
            tube([(side * 0.17, -0.4, 1.14), (side * 0.24, -0.28, 1.42), (side * 0.22, 0.16, 1.44)], 0.045, denim)
            ball((side * 0.17, -0.425, 1.14), 0.035, gold)
        P.sleeves(mat("#f4efe4", 0.8), pose, 0.14)
        at_arm(0.7, 0.15, mat("#f4efe4", 0.8))
    elif kind == "xadrez":
        flannel = plaid(P)
        P.torso(white, jeans, mat("#8a5a34", 0.5), pose, 0.0)
        for side in (-1, 1):
            tube([(side * 0.3, -0.2, 1.42), (side * 0.3, -0.3, 1.05), (side * 0.33, -0.27, 0.6)], [0.12, 0.145, 0.15], flannel)
            tube([(side * 0.24, 0.14, 1.36), (side * 0.3, 0.2, 0.9), (side * 0.32, 0.18, 0.6)], 0.16, flannel)
            ball((side * 0.45, 0, 1.33), (0.18, 0.2, 0.12), flannel)
            plate([(side * 0.1, 1.48), (side * 0.29, 1.46), (side * 0.2, 1.28)][:: 1 if side == -1 else -1], 0.04, flannel, (0, -0.37, 0), (-6, 0, 0), 0.014)
        P.sleeves(flannel, pose, 0.155)
    elif kind == "druida":
        moss, bark, leaf = P.tint(0.9), mat("#6b4a2f", 0.8), mat("#5f9a4a", 0.6)
        if pose == "pe":
            lathe([(0.02, 0.06), (0.56, 0.06), (0.57, 0.12), (0.48, 0.5), (0.41, 0.8), (0.42, 1.15), (0.37, 1.37), (0.24, 1.48), (0.02, 1.5)], moss, squash=0.84)
        else:
            P.torso(moss, moss, bark, pose, 0.01)
        rnd = random.Random(9)
        for row, (radius, z) in enumerate(((0.5, 1.3), (0.44, 1.41))):
            for i in range(18):
                a = (i + row * 0.5) / 18 * 2 * math.pi
                ball((math.cos(a) * radius, math.sin(a) * radius * 0.82, z + rnd.uniform(-0.02, 0.02)), (0.1, 0.05, 0.12), leaf if (i + row) % 3 else mat("#8cbf5a", 0.6), (18, 0, math.degrees(a) + 90))
        tube(ring_points((0, 0, 0.8), 0.45, 0.385, wave=0.015), 0.034, bark, caps=False, bezier=False)
        tube([(0.1, -0.4, 0.8), (0.14, -0.47, 0.62), (0.1, -0.47, 0.42)], [0.03, 0.03, 0.012], bark)
        ball((0, -0.43, 1.18), 0.07, mat("#7fe0a8", 0.05, coat=1, glow=0.7))
        P.sleeves(moss, pose, 0.16)
        for _, (elbow, hand) in arms:
            tube([Vector(hand).lerp(Vector(elbow), 0.28), Vector(hand).lerp(Vector(elbow), 0.6)], 0.15, bark)
    elif kind == "exo":
        under, plating = mat("#1a1c26", 0.55), P.tint(0.25, coat=0.9)
        light = mat("#6fe6ff", 0.2, glow=2.2)
        P.torso(under, under, plating, pose, 0.0)
        for side in (-1, 1):
            plate([(side * 0.02, 1.36), (side * 0.3, 1.4), (side * 0.36, 1.12), (side * 0.2, 0.98), (side * 0.02, 1.02)][:: 1 if side == -1 else -1], 0.1, plating, (0, -0.36, 0), bevel=0.03)
            for z in (0.88, 0.77, 0.66):
                plate([(side * 0.03, z), (side * 0.25, z + 0.02), (side * 0.25, z + 0.08), (side * 0.03, z + 0.07)][:: 1 if side == -1 else -1], 0.06, plating, (0, -0.36, 0), bevel=0.012)
            ball((side * 0.52, 0, 1.36), (0.25, 0.25, 0.18), plating)
            lathe([(0.02, 0), (0.09, 0), (0.09, 0.04), (0.02, 0.04)], light, (side * 0.6, -0.17, 1.4), (70, 0, side * 38), subsurf=0)
            if pose == "pe":
                tube([(side * 0.21, -0.06, 0.62), (side * 0.245, -0.07, 0.44)], [0.18, 0.165], plating)
            else:
                tube([(side * 0.22, -0.2, 0.68), (side * 0.26, -0.6, 0.71)], [0.19, 0.18], plating)
        for side in (-1, 1):  # dois filetes acesos, do ombro à cintura
            tube([(side * 0.27, -0.425, 1.34), (side * 0.13, -0.445, 1.2), (side * 0.13, -0.445, 1.08)], 0.016, light, bezier=False)
        P.sleeves(under, pose, 0.125)
        for _, (elbow, hand) in arms:
            tube([Vector(hand).lerp(Vector(elbow), 0.25), Vector(hand).lerp(Vector(elbow), 0.85)], [0.155, 0.17], plating)
        gloves = mat("#2a2d3b", 0.4, 0.5)
    return gloves


EYES = ("puxados", "bravos", "estrela", "duplo")
BROWS = ("arqueada", "unida")
MOUTHS = ("gatinho", "beijo", "chiclete", "janelinha", "ouro")
MARKS = ("covinhas", "vitiligo", "olheiras", "tatuagem", "estrelinhas")
HAIRS = ("cortina", "pixie", "jogado", "quadrado", "boxeadora", "trancinhas")
BEARDS = ("fino", "mosca", "ancora", "suicas", "lenhador")
GLASSES = ("leitura", "esportivo", "coracao")
MASKS = ("tecido",)
EARS = ("perola", "gota", "alargador", "correntinha")
NECK = ("elos", "dupla", "perolas", "gargantilha", "lenco", "cracha")
WRIST = ("cronografo", "couro", "elos")
HATS = ("boina", "pescador", "panama", "testeira", "laco", "flores", "antenas")
OUTFITS = ("trespassado", "colete", "tailleur", "agasalho", "regata", "piloto", "macacao", "xadrez", "druida", "exo")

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
