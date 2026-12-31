"""Peças pequenas que as cenas de festa, os pedestais e as salas dividem: folha, abóbora, vela, fantasminha, avião de papel, cubo,
cata-vento, nuvem, estrela, chifre e fita de vento. Arte própria; tradição popular com respeito.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from base import *  # noqa: E402,F403

GIZ = ("#ef4a3c", "#ffb52e", "#37b36a", "#2f8fe8", "#a45fd6", "#ff7ab0")


def V(*p):
    return Vector(p)


def mirrored(outline, depth, material, side, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.015):
    points = [(side * a, b) for a, b in outline]
    return plate(points if side == -1 else points[::-1], depth, material, loc, rot, bevel)


def star(radius, inner=0.42, count=4):
    return [(math.sin(i * math.pi / count) * radius * (1 if i % 2 == 0 else inner), math.cos(i * math.pi / count) * radius * (1 if i % 2 == 0 else inner)) for i in range(count * 2)]


def crack(points, material, width=0.014):
    tube(points, width, material, bezier=False)


def zigzag(a, b, sway, steps=6):
    a, b = Vector(a), Vector(b)
    side = V(-(b - a).z, 0, (b - a).x).normalized()
    return [a.lerp(b, i / steps) + side * (0 if i in (0, steps) else sway * (1 if i % 2 else -1)) for i in range(steps + 1)]


def puff(center, size, material, seed=0):
    """Nuvem gordinha."""
    for i in range(6):
        a = i * 1.05 + seed
        ball(Vector(center) + V(math.cos(a) * size * 1.05, math.sin(a) * size * 0.45, math.sin(a * 1.7) * size * 0.32), size * (0.62 + 0.16 * math.sin(i * 2.1 + seed)), material)
    ball(center, (size, size * 0.8, size * 0.8), material)


def glow(color, power=4):
    return mat(color, 0.35, glow=power * 0.32)  # mais que isso estoura para o branco


def spike(base, tip, width, material):
    base, tip = Vector(base), Vector(tip)
    tube([base, base.lerp(tip, 0.55), tip], [width, width * 0.8, 0.004], material, bezier=False)


def goat_horn(base, side, size, material, y=0.0):
    """Chifre de cabra em curva, com os anéis; `base` é onde ele nasce."""
    base = Vector(base)
    points, radii = [], []
    for i in range(19):
        t = i / 18
        a, r = math.radians(168 - 262 * t), size * (0.62 - 0.26 * t)
        points.append(base + Vector((side * (size * 0.6 + math.cos(a) * r), y * t, math.sin(a) * r)))
        radii.append(size * (0.25 * (1 - t) ** 0.8 + 0.02))
    tube(points, radii, material, bezier=False)
    for i in range(2, 13, 2):
        ahead = points[i + 1] - points[i - 1]
        turn = (0, math.degrees(math.atan2(ahead.x, ahead.z)), 0)
        lathe([(0.02, -size * 0.045), (radii[i] * 1.16, -size * 0.045), (radii[i] * 1.16, size * 0.045), (0.02, size * 0.045)], material, points[i], turn, subsurf=0)


def leaf(at, size, material, turn=(0, 0, 0), fold=0.35):
    """Folha com nervura: duas metades dobradas."""
    outline = [(0, -0.5), (0.2, -0.28), (0.29, 0.02), (0.18, 0.34), (0, 0.6), (-0.18, 0.34), (-0.29, 0.02), (-0.2, -0.28)]
    plate([(a * size, b * size) for a, b in outline], size * 0.05, material, at, turn, size * 0.02)


def around(a, rx, ry=None, z=0.0):
    a = math.radians(a)
    return V(math.sin(a) * rx, -math.cos(a) * (ry or rx), z)


def pumpkin(at, size, face=True, light=2.6, skin_="#ee7a1a", turn=0.0, stem=True, mouth=True):
    """Abóbora de gomos, com a cara recortada e a luz dentro. `at` é o centro."""
    with Group("abobora") as group:
        peel, green = mat(skin_, 0.42, coat=0.5), mat("#4c6b2a", 0.7)
        for i in range(11):
            a = i / 11 * 2 * math.pi
            ball((math.sin(a) * size * 0.52, -math.cos(a) * size * 0.52, 0), (size * 0.5, size * 0.5, size * 0.78), peel)
        if stem:
            tube([(0, 0, size * 0.68), (size * 0.05, 0, size * 0.95), (size * 0.24, -size * 0.05, size * 1.12)], [size * 0.13, size * 0.1, size * 0.07], green)
            leaf(V(-size * 0.3, -size * 0.25, size * 0.8), size * 0.6, green, (60, 0, 50))
        if face:
            carve(size, light, mouth)
    group.root.location, group.root.rotation_euler = at, (0, 0, math.radians(turn))
    if Group.current:
        group.root.parent = Group.current.root
    return group


def carve(size, light=2.6, mouth=True, reach=1.0):
    """Olhos e sorriso acesos, na frente da casca."""
    fire = mat("#ffb327", 0.4, glow=light)
    y = -size * 0.985 * reach
    for side in (-1, 1):
        mirrored([(a * size, b * size) for a, b in ((0.12, 0.08), (0.46, 0.2), (0.4, 0.42), (0.2, 0.34))], size * 0.09, fire, side, (0, y + size * 0.06, 0), bevel=size * 0.012)
    if mouth:
        teeth = [(-0.56, -0.02), (-0.4, -0.18), (-0.27, -0.1), (-0.13, -0.24), (0, -0.14), (0.13, -0.24), (0.27, -0.1), (0.4, -0.18), (0.56, -0.02), (0.38, -0.4), (0.2, -0.36), (0.06, -0.5), (-0.1, -0.38), (-0.36, -0.42)]
        plate([(a * size, b * size) for a, b in teeth][::-1], size * 0.09, fire, (0, y + size * 0.04, 0), bevel=size * 0.01)


def candle(at, size, tone="#f4ead2"):
    """Vela com a cera escorrida."""
    at = Vector(at)
    wax = mat(tone, 0.4, coat=0.5)
    lathe([(0.004, 0), (size * 0.2, 0), (size * 0.2, size * 0.8), (0.004, size * 0.78)], wax, at)
    for i in range(5):
        p = at + around(i * 72 + 20, size * 0.19, None, size * (0.62 - 0.09 * (i % 3)))
        ball(p, (size * 0.06, size * 0.06, size * 0.2), wax)
    tube([at + V(0, 0, size * 0.84), at + V(size * 0.03, 0, size * 1.02), at + V(0, 0, size * 1.36)], [size * 0.09, size * 0.13, 0.002], mat("#ffb327", 0.4, glow=2.4))


def ghost(at, size, look=1, tone="#eef2ff"):
    """Fantasminha simpático de lençol."""
    at, sheet = Vector(at), mat(tone, 0.6, glow=0.35)
    lathe([(0.004, size * 0.62), (size * 0.26, size * 0.55), (size * 0.38, size * 0.3), (size * 0.37, 0), (size * 0.42, -size * 0.34), (size * 0.3, -size * 0.3), (0.004, -size * 0.2)], sheet, at)
    for i in range(7):
        ball(at + around(i * 51.4, size * 0.34, None, -size * 0.36 - size * 0.06 * (i % 2)), (size * 0.12, size * 0.12, size * 0.14), sheet)
    for side in (-1, 1):
        ball(at + V(side * size * 0.13 + look * size * 0.04, -size * 0.35, size * 0.3), (size * 0.05, size * 0.03, size * 0.08), mat("#1a1626", 0.2, coat=1))
        ball(at + V(side * size * 0.4, -size * 0.12, size * 0.12), (size * 0.12, size * 0.1, size * 0.09), sheet)
        ball(at + V(side * size * 0.23, -size * 0.335, size * 0.18), (size * 0.05, size * 0.02, size * 0.03), mat("#ff9fc0", 0.6))
    ball(at + V(look * size * 0.04, -size * 0.37, size * 0.14), (size * 0.05, size * 0.025, size * 0.055), mat("#1a1626", 0.3))


def paper_plane(at, size, material, turn=(0, 0, 0)):
    with Group("aviao") as group:
        plate([(0, 0.6), (-0.42, -0.4), (-0.06, -0.3)], 0.012 / size, material, (0, 0, 0.06), (90, 0, 0), 0.002)
        plate([(0, 0.6), (0.06, -0.3), (0.42, -0.4)], 0.012 / size, material, (0, 0, 0.06), (90, 0, 0), 0.002)
        plate([(0.6, 0), (-0.3, 0.06), (-0.3, -0.16)], 0.02 / size, material, (0, 0, 0.0), (0, 0, 90), 0.002)
    group.root.location = at
    group.root.rotation_euler = [math.radians(v) for v in turn]
    group.root.scale = (size,) * 3
    if Group.current:
        group.root.parent = Group.current.root


def block(at, size, color, turn=(0, 0, 0), sign="+"):
    """Cubo de brinquedo com os sinais do controle em relevo."""
    with Group("cubo") as group:
        box((0, 0, 0), (1, 1, 1), mat(color, 0.35, coat=0.7), bevel=0.1)
        white = mat("#fff8ea", 0.4, coat=0.5)
        for rot, loc in (((0, 0, 0), (0, -0.51, 0)), ((0, 0, 90), (0.51, 0, 0)), ((90, 0, 0), (0, 0, 0.51))):
            flat_ = rot[0] == 90
            if sign == "+":
                box(loc, (0.56, 0.05, 0.18) if not flat_ and not rot[2] else (0.05, 0.56, 0.18) if rot[2] else (0.56, 0.18, 0.05), white, bevel=0.02)
                box(loc, (0.18, 0.05, 0.56) if not flat_ and not rot[2] else (0.05, 0.18, 0.56) if rot[2] else (0.18, 0.56, 0.05), white, bevel=0.02)
            elif sign == "o":
                ball(loc, (0.26, 0.05, 0.26) if not flat_ and not rot[2] else (0.05, 0.26, 0.26) if rot[2] else (0.26, 0.26, 0.05), white)
            else:
                for a in (45, -45):
                    turn_ = (0, a, 0) if not flat_ and not rot[2] else (a, 0, 0) if rot[2] else (0, 0, a)
                    box(loc, (0.62, 0.05, 0.17) if not flat_ and not rot[2] else (0.05, 0.62, 0.17) if rot[2] else (0.62, 0.17, 0.05), white, turn_, 0.02)
    group.root.location, group.root.scale = at, (size,) * 3
    group.root.rotation_euler = [math.radians(v) for v in turn]
    if Group.current:
        group.root.parent = Group.current.root


def pinwheel(at, size, colors=GIZ, stick=True, turn=0.0):
    at = Vector(at)
    for i in range(4):
        a = math.radians(i * 90 + turn)
        u, v = V(math.sin(a), 0, math.cos(a)), V(math.cos(a), 0, -math.sin(a))
        blade_ = [(0, 0), (0.02, 0.52), (0.34, 0.5), (0.3, 0.2)]
        plate([((u.x * b + v.x * k) * size, (u.z * b + v.z * k) * size) for k, b in blade_], size * 0.03, mat(colors[i % len(colors)], 0.5, coat=0.4), at, bevel=size * 0.01)
    ball(at + V(0, -size * 0.04, 0), size * 0.08, mat("#fff8ea", 0.3, coat=1))
    if stick:
        tube([at + V(0, 0.02, 0), at + V(0, 0.02, -size * 1.5)], size * 0.035, mat("#e9d2a4", 0.6))


def wind(center, turns, r0, r1, z0, z1, material, width=0.05, phase=0.0, squash=0.8, steps=54):
    """Fita de vento que sobe em espiral."""
    points, radii = [], []
    for i in range(steps + 1):
        t = i / steps
        a = phase + t * turns * 2 * math.pi
        r = r0 + (r1 - r0) * t
        points.append(Vector(center) + V(math.sin(a) * r, -math.cos(a) * r * squash, z0 + (z1 - z0) * t))
        radii.append(0.003 + width * math.sin(math.pi * t) ** 0.6)
    tube(points, radii, material, bezier=False)
    return points


def bat(at, size, material):
    outline = [(0, 0.12), (0.12, 0.2), (0.3, 0.42), (0.62, 0.4), (1, 0.1), (0.72, 0.08), (0.55, -0.12), (0.34, 0.02), (0.16, -0.24), (0, -0.12)]
    for side in (-1, 1):
        mirrored([(u * size, v * size) for u, v in outline], 0.02, material, side, at, (0, 0, side * 18), 0.004)
        ball(Vector(at) + V(side * size * 0.07, -0.05, size * 0.1), size * 0.05, mat("#ffb327", 0.3, glow=2.4))
    ball(at, (size * 0.17, 0.05, size * 0.2), material)
