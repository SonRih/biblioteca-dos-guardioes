"""Piloto: as mesmas peças em proporção de RPG (cerca de 4 cabeças), mudadas num lugar só."""
import math
import base
from base import Vector, Euler

ON = False
MODE = "corpo"
HAND = None
_depth = 0
HEAD_SCALE = 0.63
NECK_OLD, NECK_NEW = 1.44, 2.26
KNOTS = [(-1, -1), (0, 0), (0.12, 0.1), (0.38, 0.62), (0.62, 1.3), (0.84, 1.55), (1.0, 1.74), (1.2, 1.98), (1.46, 2.24), (2.6, 3.38)]
WIDTH = [(-1, .66), (0.0, .66), (0.45, .7), (0.62, .8), (0.84, .64), (1.0, .7), (1.2, .84), (1.36, .9), (1.5, .74), (3, .74)]


def lerp(table, z):
    for (a, x), (b, y) in zip(table, table[1:]):
        if z <= b:
            return x + (y - x) * max(0, (z - a)) / (b - a)
    return table[-1][1]


def up(z):
    return lerp(KNOTS, z)


def spot(p):
    p = Vector(p)
    if MODE == "mao":
        h = HAND(p)
        return body(h) + (p - h) * 0.86
    return body(p)


def body(p):
    x, y, z = p
    w = lerp(WIDTH, z)
    # os braços abrem menos que o tronco estreita
    return Vector((x * (w if abs(x) < 0.45 else max(w, 0.86)), y * (0.86 if z > .5 else 0.8), up(z)))


def wrap():
    ball, box, tube, lathe, shell, plate = base.ball, base.box, base.tube, base.lathe, base.shell, base.plate

    def guarded(new, old):
        def run(*a, **k):
            global _depth
            if not ON or MODE == "cabeca" or _depth:
                return old(*a, **k)
            _depth += 1
            try:
                return new(*a, **k)
            finally:
                _depth -= 1
        return run

    def tall(z, h):
        return (up(z + h / 2) - up(z - h / 2)) / h if h > 1e-6 else 1

    def n_ball(loc, size, material, rot=(0, 0, 0)):
        size = (size,) * 3 if isinstance(size, (int, float)) else size
        if MODE == "mao":
            return ball(spot(loc), [s * 0.7 for s in size], material, rot)
        k = 0.72
        t = tall(loc[2], size[2] * 2)
        big = min(1, max(0, (max(size) - .12) / .2))
        return ball(spot(loc), (size[0] * k, size[1] * k, size[2] * (k * (1 - big) + t * .9 * big)), material, rot)

    def n_box(loc, size, material, rot=(0, 0, 0), bevel=0.04):
        if MODE == "mao":
            return box(spot(loc), [s * .86 for s in size], material, rot, bevel)
        return box(spot(loc), (size[0] * lerp(WIDTH, loc[2]), size[1] * .86, size[2] * tall(loc[2], max(size[2], .05))), material, rot, bevel)

    def n_tube(points, radius, material, caps=True, bezier=True):
        k = .8 if MODE == "mao" else .68
        r = [v * k for v in radius] if isinstance(radius, (list, tuple)) else radius * k
        return tube([spot(p) for p in points], r, material, caps, bezier)

    def n_lathe(profile, material, loc=(0, 0, 0), rot=(0, 0, 0), squash=1.0, segments=56, subsurf=1, ring=False):
        loc = Vector(loc)
        turned = any(abs(v) > 30 for v in (rot if not isinstance(rot, Euler) else [math.degrees(v) for v in rot]))
        if MODE == "mao" or turned or max(r for r, _ in profile) < .15:
            return lathe([(r * .82, z * .86) for r, z in profile], material, spot(loc), rot, squash, segments, subsurf, ring)
        base_z = up(loc.z)
        prof = [(r * lerp(WIDTH, z + loc.z), up(z + loc.z) - base_z) for r, z in profile]
        return lathe(prof, material, spot(loc), rot, squash * 1.02, segments, subsurf, ring)

    def n_plate(outline, depth, material, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.02):
        k = .86 if MODE == "mao" else .84
        zs = [z for _, z in outline]
        h = max(zs) - min(zs)
        t = k if MODE == "mao" or h < .35 else tall(loc[2] + (max(zs) + min(zs)) / 2, h)
        return plate([(x * k, z * t) for x, z in outline], depth, material, spot(loc), rot, bevel)

    base.ball, base.box, base.tube = guarded(n_ball, ball), guarded(n_box, box), guarded(n_tube, tube)
    base.lathe, base.plate = guarded(n_lathe, lathe), guarded(n_plate, plate)


JAW = 0.42


def head_point(p, face=True):
    """Rosto: queixo mais fino, bochecha menor; depois a cabeça inteira encolhe até o pescoço."""
    c = p - base.HEAD
    t = max(0.0, min(1.0, (0.02 - c.z) / 0.66))
    if face and c.y < 0.45 and c.length < 1.0:
        front = max(0.0, min(1.0, (0.45 - c.y) / 0.6))
        c.x *= 1 - JAW * t ** 1.25 * front
        c.z *= 1 + 0.05 * t * front
    c.y *= 0.97
    c.x *= 0.94
    return Vector((c.x * HEAD_SCALE, c.y * HEAD_SCALE, c.z * HEAD_SCALE + NECK_NEW + 0.66 * HEAD_SCALE + .035))
