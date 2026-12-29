"""Os cabelos do estilo figura de anime (ADR-117): mechas em camadas, com os mesmos nomes de antes.

Cada corte sai em quatro camadas: `tras` (o comprimento), `base` (cabe em qualquer chapéu), `mechas` (a franja,
que aparece nos chapéus abertos) e `volume` (some em todos os fechados).
"""

import math

import numpy as np

from base import *  # noqa: F403
from figura import around, at_head, cap, fine, lock, mesh, nova

TOP = np.array([0.04, 0.02, 1.04])


def fibre(P):
    """Cor do cabelo escolhida pela pessoa, com os fios marcados."""
    name = "fios"
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    material = P.tint(0.46).copy()
    material.name, material["tinge"] = name, 1
    if base_light():
        return material
    tree = material.node_tree
    node = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    uv, scale, noise_, ramp, bump = (tree.nodes.new(f"ShaderNode{k}") for k in ("UVMap", "Mapping", "TexNoise", "ValToRGB", "Bump"))
    scale.inputs["Scale"].default_value = (26, 1.6, 1)
    bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.4, 0.004
    low, high = ramp.color_ramp.elements
    low.position, high.position = 0.3, 0.7
    low.color, high.color = (0.5, 0.5, 0.5, 1), (0.9, 0.9, 0.9, 1)
    for a, b in ((uv.outputs[0], scale.inputs[0]), (scale.outputs[0], noise_.inputs["Vector"]), (noise_.outputs[0], ramp.inputs[0]), (noise_.outputs[0], bump.inputs["Height"]), (ramp.outputs[0], node.inputs["Base Color"]), (bump.outputs[0], node.inputs["Normal"])):
        tree.links.new(a, b)
    return material


def base_light():
    import base

    return base.LIGHT


def dome(az, r, up=0.0):
    a = math.radians(az)
    return TOP + np.array([math.sin(a) * r, -math.cos(a) * r, up])


class Cut:
    """O pincel de um corte: guarda o material e o sorteio, para a mesma peça sair sempre igual."""

    def __init__(self, P, kind):
        self.m, self.r = fibre(P), np.random.default_rng(sum(map(ord, kind)))

    def lock(self, points, width, **extra):
        return lock(points, width, self.m, seed=float(self.r.uniform(0, 6)), **extra)

    def j(self, reach):
        return float(self.r.uniform(-reach, reach))

    # --- camadas -------------------------------------------------------

    def sides(self, low=0.2, back=0.06, out=0.05, ear=0.3, count=20):
        """Lados e nuca, a partir de baixo da linha do chapéu."""
        for i in range(fine(count, count * 2 // 3)):
            az = 66 + 228 * i / (fine(count, count * 2 // 3) - 1) + self.j(3)
            off = abs((az + 180) % 360 - 180)
            end = ear if off < 104 else low if off < 130 else back
            self.lock([around(az, 0.80, 0.03), around(az, 0.62, out), around(az + self.j(4), (0.62 + end) / 2, out + 0.012), around(az + self.j(6), end + self.j(0.03), out - 0.02)], 0.075, thick=0.3)

    def crown(self, low=0.3, out=0.085, count=24, layers=2, start=60, flick=0.0, width=0.085):
        """Do redemoinho até os lados."""
        for layer in range(layers):
            n = fine(count - 3 * layer, (count - 3 * layer) * 2 // 3)
            o = out + 0.03 * layer
            for i in range(n):
                az = start + (360 - 2 * start) * (i + 0.5 * layer) / (n - 0.5) + self.j(3)
                e = low + 0.12 * layer + self.j(0.04)
                self.lock([dome(az, 0.01), dome(az, 0.17, 0.012 + 0.014 * layer), around(az, 0.86, o + 0.01), around(az, 0.66, o + 0.012), around(az + self.j(5), (0.66 + e) / 2, o + 0.004 + flick * 0.3), around(az + self.j(7), e, o - 0.03 + flick)], width * (1 - 0.25 * layer) * self.r.uniform(0.88, 1.12), thick=0.34)

    def fringe(self, style="lado", low=0.43):
        """A franja. Pontas acima ou entre os olhos."""
        tables = {
            "lado": ((34, -80, -0.22, 0.088), (26, -60, -0.12, 0.086), (18, -41, -0.035, 0.080), (10, -24, 0.0, 0.074), (2, -7, -0.02, 0.066), (-6, 10, 0.02, 0.060), (-14, 27, 0.0, 0.066), (-26, 45, -0.07, 0.076), (-38, 63, -0.18, 0.084), (-46, 80, -0.27, 0.080)),
            "reta": tuple((-a * 0.5, a, -0.0 - 0.16 * (abs(a) / 78) ** 3, 0.074) for a in range(-78, 79, 13)),
            "meio": tuple((s * 4, s * a, e, w) for s in (-1, 1) for a, e, w in ((22, 0.13, 0.060), (36, 0.03, 0.078), (50, -0.08, 0.086), (64, -0.20, 0.088), (78, -0.28, 0.080))),
            "garras": ((30, -66, -0.16, 0.070), (22, -46, -0.05, 0.078), (12, -27, 0.03, 0.072), (4, -8, -0.03, 0.066), (-8, 14, 0.05, 0.060), (-18, 34, -0.01, 0.076), (-30, 56, -0.12, 0.074)),
            "caida": ((34, -72, -0.24, 0.080), (28, -52, -0.10, 0.084), (22, -33, -0.12, 0.084), (15, -15, -0.10, 0.078), (6, 2, -0.02, 0.066), (-8, 22, 0.05, 0.062), (-22, 44, -0.03, 0.074), (-34, 64, -0.16, 0.078)),
            "curta": tuple((-a * 0.4, a, 0.11 - 0.12 * (abs(a) / 74) ** 2, 0.064) for a in range(-72, 73, 12)),
        }
        for a, b, e, w in tables[style]:
            end = low + e + self.j(0.012)
            away = 0.075 + 0.02 * math.cos(math.radians(b))
            self.lock([dome(a + b * 0.3, 0.03, 0.004), dome(a * 0.4 + b * 0.6, 0.21, 0.012), around(a * 0.2 + b * 0.8, 0.82, away + 0.03), around(a * 0.05 + b * 0.95, 0.66, away + 0.02), around(b, (end + 0.66) / 2, away + 0.002), around(b + (4 if b < 0 else -4), end, away - 0.032)], w, thick=0.3, tip=1.9)
        for b in (-50, -32, -14, 3, 20, 38):
            end = low + 0.03 + self.j(0.04) + (0.08 if style == "curta" else 0)
            if style == "meio" and abs(b) < 24:
                continue
            self.lock([dome(b * 0.7, 0.12, 0.02), around(b * 0.9, 0.82, 0.118), around(b * 0.97, 0.66, 0.108), around(b, end + 0.09, 0.08), around(b + 3, end, 0.055)], 0.026, thick=0.5, ridges=1)

    def swept(self, lift=0.0, side=0, width=0.075, end=0.55, count=15):
        """Penteado para trás (ou para um lado), saindo da testa."""
        n = fine(count, count * 2 // 3)
        cap(self.m, 0.045 + lift * 0.42, front=0.76, side=0.66, back=0.58)
        for i in range(n):
            x = -1 + 2 * i / (n - 1)
            az = x * 66
            p = around(az, 0.735, 0.02)
            q = np.array([x * 0.30 + side * 0.07, -0.30 + 0.16 * abs(x), 0.95 + lift * (1 - 0.5 * abs(x)) - 0.10 * abs(x) ** 2])
            s = np.array([x * 0.34 + side * 0.11, 0.05, 1.075 + lift * 0.55 - 0.16 * abs(x) ** 2])
            t = np.array([x * 0.40 + side * 0.06, 0.34, 0.90 - 0.12 * abs(x)])
            self.lock([p, p * 0.4 + q * 0.6 + [0, -0.045, 0.02 + lift * 0.3], q + [0, -0.02 - lift * 0.3, 0], s, t, around(180 - x * 74, end, 0.05)], width * self.r.uniform(0.88, 1.1), thick=0.4, root=0.35)

    def spikes(self, long=0.30, rows=((0.42, 15), (0.62, 13), (0.80, 11), (0.95, 7)), droop=0.12, start=66):
        for r, (t, count) in enumerate(rows):
            n = fine(count, max(5, count * 3 // 4))
            for i in range(n):
                az = (start if t < 0.75 else 24) + (360 - 2 * (start if t < 0.75 else 24)) * (i + 0.5 * (r % 2)) / (n - 0.5)
                b = around(az, t, 0.02)
                way = b - np.array([0, 0.03, 0.42 if t > 0.7 else 0.62])
                way /= np.linalg.norm(way)
                size = long * self.r.uniform(0.82, 1.2)
                drift = np.array([self.j(0.07), 0.07, -droop * size * 2])
                self.lock([b - way * 0.04, b + way * size * 0.38 + drift * 0.1, b + way * size * 0.72 + drift * 0.45, b + way * size + drift], 0.105, thick=0.62, root=0.85, tip=0.95)

    def wild(self, long=0.36, rows=((0.44, 13), (0.62, 13), (0.78, 11), (0.92, 8)), rise=0.30, lean=(0.0, 0.10), start=70, hook=0.10, width=0.092):
        """Mechas grandes e pontudas que saem do couro e viram na ponta, como labaredas."""
        for r, (t, count) in enumerate(rows):
            n, edge = fine(count, max(6, count * 3 // 4)), start if t < 0.72 else 58
            for i in range(n):
                az = edge + (360 - 2 * edge) * (i + 0.5 * (r % 2)) / (n - 0.5) + self.j(5)
                a, b = math.radians(az), around(az, t, 0.0)
                up = rise + 0.9 * max(0, t - 0.55) / 0.45
                back = 0.85 * max(0, t - 0.60) / 0.35  # as do topo vão para trás: em pé, viram chifre
                d = np.array([math.sin(a) + lean[0], -math.cos(a) * (1 - 0.5 * min(back, 1)) + lean[1] + back, up])
                d /= np.linalg.norm(d)
                size = long * self.r.uniform(0.80, 1.18) * (0.82 if t < 0.5 else 1.0)
                turn = hook * (1 if self.r.random() < 0.72 else -0.7) * np.array([0.25 * math.sin(a), 0.1, 1.0])
                side = np.array([math.cos(a), math.sin(a), 0]) * self.j(0.05)
                self.lock([b - d * 0.07, b + d * size * 0.30, b + d * size * 0.62 + side + turn * 0.18, b + d * size * 0.86 + side * 1.6 + turn * 0.62, b + d * size + side * 1.8 + turn * 1.15], width * self.r.uniform(0.9, 1.12), thick=0.5, root=0.9, tip=1.15, ridges=2)

    def length(self, end=-1.7, wave=0.06, width=0.09, layers=3, start=96, spread=0.3, count=17):
        """O comprimento nas costas, em planos que abrem para baixo."""
        for layer in range(layers):
            n = fine(count - 2 * layer, (count - 2 * layer) * 3 // 5)
            o, full = 0.045 + 0.04 * layer, end * (1 - 0.13 * layer)
            for i in range(n):
                az = start + (360 - 2 * start) * i / (n - 1) + self.j(4)
                a, ph = math.radians(az), self.j(1)
                d, s = np.array([math.sin(a), -math.cos(a) * 0.7, 0]), np.array([math.cos(a), math.sin(a) * 0.6, 0])
                size = full * self.r.uniform(0.88, 1.06) - 0.26
                b = around(az, 0.28, o)
                g = spread * (0.35 + 0.2 * layer)
                path = [around(az, 0.88, 0.03), around(az, 0.60, o + 0.02), b]
                for t, w in ((0.25, 1), (0.5, -1.2), (0.76, 1.3), (1.0, -0.8)):
                    path.append(b + d * (0.05 + g * t) + s * wave * w * ph + [0, 0, size * t])
                self.lock(path, width * (1 - 0.16 * layer), thick=0.42, twist=ph * wave * 14, ridges=3)

    def front_locks(self, end=-0.5, wave=0.05, width=0.058, az=76):
        """Mechas na frente das orelhas, por cima do peito."""
        for s in (-1, 1):
            for k, f in enumerate((1.0, 0.62)):
                z = around(s * (az + 7 * k), 0.0, 0.10)
                size = end * f
                self.lock([around(s * (az + 7 * k), 0.86, 0.05), around(s * (az + 7 * k), 0.6, 0.075), around(s * (az + 7 * k), 0.32, 0.08), z + [s * 0.03, -0.02, 0], z + [s * (0.05 + wave), -0.06, size * 0.45], z + [s * (0.05 - wave * 0.6), -0.13, size * 0.8], z + [s * (0.06 + wave), -0.15, size]], width, thick=0.4, twist=s * wave * 4)

    def tail(self, root, way, size, width=0.10, count=9, wave=0.08, fall=1.0):
        """Rabo: um feixe que sai de um ponto e cai."""
        root, way = np.array(root, float), np.array(way, float)
        n = fine(count, max(4, count * 2 // 3))
        for i in range(n):
            a = 2 * math.pi * i / n
            fan = np.array([math.cos(a), math.sin(a) * 0.7, 0]) * 0.05
            ph = self.j(1)
            f = size * self.r.uniform(0.82, 1.05)
            sway = np.array([wave * ph, 0, 0])
            self.lock([root + fan * 0.3, root + way * 0.16 + fan, root + way * 0.26 + fan * 1.7 + [0, 0, -f * 0.18 * fall], root + way * 0.28 + fan * 2.2 + sway + [0, 0, -f * 0.5], root + way * 0.34 + fan * 1.8 - sway + [0, 0, -f * 0.8], root + way * 0.42 + fan * 0.9 + sway + [0, 0, -f]], width, thick=0.5, twist=ph)

    def tie(self, at, r, turn=(0, 0, 0), color="#23222b"):
        lathe_ = lathe([(r * 0.6, -0.02), (r, -0.012), (r, 0.012), (r * 0.6, 0.02)], mat(color, 0.5), tuple(at_head(at)), turn, subsurf=0)
        nova(lathe_)

    def braid(self, path, r=0.045, beads=None, tail=True):
        """Trança: três mechas que se cruzam ao longo do caminho."""
        path = [np.array(p, float) for p in path]
        dense = []
        for a, b, c, d in zip([path[0], *path[:-2]], path[:-1], path[1:], [*path[2:], path[-1]]):
            for u in np.linspace(0, 1, 8, endpoint=False):
                dense.append(0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u**3))
        dense.append(path[-1])
        dense = np.array(dense)
        size = np.linalg.norm(np.diff(dense, axis=0), axis=1).sum()
        knots = max(4, int(size / (r * 1.15)))
        at = np.linspace(0, 1, knots)
        run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(dense, axis=0), axis=1))] / size
        centre = np.stack([np.interp(at, run, dense[:, i]) for i in range(3)], 1)
        way = np.gradient(centre, axis=0)
        for i, (c, d) in enumerate(zip(centre, way)):
            d = d / (np.linalg.norm(d) + 1e-9)
            side = np.cross(d, c - np.array([0, 0.03, 0.4]))
            side /= np.linalg.norm(side) + 1e-9
            w = r * (1 - 0.35 * i / knots)
            s = 1 if i % 2 else -1
            lean = Vector(d * 0.8 + side * s * 0.6).to_track_quat("Z", "Y").to_euler()
            obj = ball(tuple(at_head(c + side * s * w * 0.42)), tuple(np.array([w * 0.62, w * 0.62, w * 1.05]) * H_), self.m, lean)
            obj.data.uv_layers.new(name="fio")
            nova(obj)
        if tail:
            end, d = centre[-1], way[-1] / (np.linalg.norm(way[-1]) + 1e-9)
            for k in range(3):
                self.lock([end, end + d * 0.05 + [0.012 * (k - 1), 0, 0], end + d * 0.13 + [0.03 * (k - 1), 0, 0]], 0.03, thick=0.6, ridges=1)

    def curls(self, rows, r=0.055, out=0.05, start=58):
        """Cachos: molinhas curtas pelo volume todo."""
        for t, count in rows:
            n = fine(count, max(4, count * 2 // 3))
            for i in range(n):
                edge = start if t < 0.76 else 0
                az = edge + (360 - 2 * edge) * (i + self.j(0.3)) / n
                b = around(az, min(t, 0.985), out + self.j(0.02)) + [0, 0, 0.05 * max(0, t - 0.8) / 0.2]
                a0, spin = self.j(3), 1 if self.r.random() > 0.5 else -1
                a = math.radians(az)
                s, u = np.array([math.cos(a), math.sin(a), 0]), np.array([math.sin(a) * 0.35, -math.cos(a) * 0.35, 0.9])
                path = [b + (s * math.cos(a0 + spin * q) + u * math.sin(a0 + spin * q)) * r * (1 - 0.11 * q) + np.array([math.sin(a), -math.cos(a), 0]) * 0.02 * q - [0, 0, 0.012 * q] for q in np.linspace(0, 5.6, 8)]
                self.lock(path, r * 0.62, thick=0.75, ridges=2, root=0.4)


H_ = 0.0


def hair(P, kind):
    global H_
    import figura

    H_ = figura.H
    c, name, layer = Cut(P, kind), f"cabelo-{kind}", P.layer
    tight = {"raspado": 0.010, "moicano": 0.010, "undercut": 0.012, "quadrado": 0.014, "nago": 0.012, "boxeadora": 0.014, "trancinhas": 0.016}
    pulled = kind in ("coque", "samurai", "rabo", "maria", "social", "topete")

    with layer(f"{name}-tras"):
        if kind == "longo":
            c.length(-1.75, 0.035)
        elif kind == "ondulado":
            c.length(-1.65, 0.13, 0.088)
        elif kind == "tranca":
            c.length(-0.18, 0.03, 0.08, layers=2, spread=0.12)
        elif kind == "chanel":
            c.length(-0.02, 0.012, 0.085, layers=2, start=82, spread=0.10, count=19)
        elif kind == "cortina":
            c.length(-0.10, 0.03, 0.08, layers=2, spread=0.12)
        elif kind == "selvagem":
            c.length(-0.85, 0.05, 0.085, layers=3, start=100, spread=0.55, count=15)
        elif kind == "corvo":
            c.length(-0.28, 0.03, 0.075, layers=2, start=110, spread=0.30, count=15)
        elif kind == "navalha":
            c.length(0.02, 0.01, 0.085, layers=2, start=84, spread=0.16, count=19)
        elif kind == "mullet":
            c.length(-0.55, 0.05, 0.07, layers=2, start=118, spread=0.34, count=15)
        elif kind == "dread":
            for i in range(fine(24, 15)):
                az = 88 + 184 * i / (fine(24, 15) - 1)
                b, a = around(az, 0.4, 0.07), math.radians(az)
                d = np.array([math.sin(a), -math.cos(a) * 0.6, 0])
                size = -1.15 * c.r.uniform(0.75, 1.1)
                c.lock([around(az, 0.8, 0.03), b, b + d * 0.08 + [c.j(0.03), 0, size * 0.35], b + d * 0.10 + [c.j(0.05), 0, size * 0.7], b + d * 0.16 + [c.j(0.05), 0, size]], 0.036, thick=0.95, ridges=1, tip=6, root=0.8)
        elif kind == "rabo":
            c.tail((0.0, 0.40, 0.86), (0, 0.9, 0.25), 1.75, 0.085, 11)
            c.tie((0, 0.42, 0.86), 0.075, (-70, 0, 0))
        elif kind == "maria":
            for s in (-1, 1):
                c.tail((s * 0.36, 0.14, 0.78), (s * 1.0, 0.25, 0.15), 1.6, 0.078, 9)
                c.tie((s * 0.385, 0.15, 0.78), 0.07, (0, s * 78, 0), "#c8413a")
        elif kind == "nago":
            for i in range(6):
                x = -0.2 + 0.08 * i
                c.braid([(x * 0.9, 0.42, 0.36), (x * 1.1, 0.46, 0.1), (x * 1.3, 0.46, -0.25), (x * 1.3, 0.44, -0.62)], 0.040)
        elif kind == "trancinhas":
            for i in range(fine(22, 14)):
                az = 84 + 192 * i / (fine(22, 14) - 1)
                b, a = around(az, 0.45, 0.06), math.radians(az)
                d = np.array([math.sin(a), -math.cos(a) * 0.6, 0])
                size = -1.4 * c.r.uniform(0.85, 1.05)
                c.braid([around(az, 0.75, 0.04), b, b + d * 0.07 + [0, 0, size * 0.4], b + d * 0.12 + [c.j(0.04), 0, size]], 0.030, tail=False)
        elif kind == "boxeadora":
            for s in (-1, 1):
                c.braid([(s * 0.14, 0.42, 0.30), (s * 0.20, 0.46, 0.05), (s * 0.27, 0.40, -0.35), (s * 0.30, 0.36, -0.8)], 0.062)

    with layer(f"{name}-base"):
        cap(c.m, tight.get(kind, 0.022), front=0.80 if kind in ("cortina", "coque", "samurai") else 0.73, side=0.36, back=0.10)
        if kind == "raspado":
            pass
        elif kind in tight:
            pass
        elif pulled:
            for s in (-1, 1):
                c.lock([around(s * 66, 0.70, 0.03), around(s * 72, 0.5, 0.035), around(s * 74, 0.33, 0.02)], 0.03, thick=0.4)
                for k in range(4):
                    c.lock([around(s * (62 + 9 * k), 0.66 - 0.07 * k, 0.02), around(s * (92 + 7 * k), 0.66 - 0.05 * k, 0.045), around(s * (130 + 6 * k), 0.68, 0.05), around(s * 168, 0.72, 0.045)], 0.075, thick=0.28, root=0.4)
        elif kind in ("cacheado", "black"):
            c.curls(((0.16, 16), (0.28, 20), (0.42, 22), (0.55, 22)), 0.05, 0.03 if kind == "cacheado" else 0.05, start=74)
        else:
            c.sides(ear=0.24 if kind in ("bagunca", "jogado", "cortina", "mullet", "selvagem", "corvo") else 0.3, low=0.16 if kind != "pixie" else 0.28, back=0.02 if kind != "pixie" else 0.16)
        if kind in ("longo", "ondulado"):
            c.front_locks(-0.85, 0.03 if kind == "longo" else 0.08)
        if kind == "navalha":  # um lado bem mais comprido, com a ponta em lâmina
            for s, e in ((-1, -0.34), (1, 0.10)):
                for k in range(4):
                    a = s * (60 + 9 * k)
                    c.lock([around(a, 0.84, 0.04), around(a, 0.58, 0.08), around(a, 0.3, 0.09), around(a - s * 5, 0.12, 0.10), around(a - s * 13, 0.04, 0.08) + [0, 0, min(0, e + 0.07 * k)]], 0.072, thick=0.32, tip=1.1)
        if kind == "chanel":
            for s in (-1, 1):
                for k in range(4):
                    a = s * (64 + 9 * k)
                    c.lock([around(a, 0.84, 0.04), around(a, 0.58, 0.075), around(a, 0.3, 0.085), around(a - s * 4, 0.1, 0.10) * [1, 1, 1], around(a - s * 10, 0.02, 0.09)], 0.072, thick=0.34)
        if kind == "tranca":
            c.braid([(0.33, -0.12, 0.30), (0.36, -0.22, 0.08), (0.34, -0.36, -0.2), (0.28, -0.42, -0.62)], 0.068)
            c.tie((0.285, -0.42, -0.60), 0.024, color="#c8413a")
        if kind == "nago":
            for i in range(8):
                x = -0.30 + 0.0857 * i
                row = []
                for q in np.linspace(0, 1, 9):
                    a = math.pi * (0.10 + 0.86 * q)
                    z = 0.60 + math.sin(a) * 0.43 * math.sqrt(max(0.05, 1 - (x / 0.42) ** 2))
                    row.append((x, -math.cos(a) * 0.45 * math.sqrt(max(0.05, 1 - (x / 0.45) ** 2)) + 0.02, z if q < 0.5 else 0.42 + (z - 0.42)))
                c.braid(row, 0.036, tail=False)
        if kind == "boxeadora":
            for s in (-1, 1):
                row = [(s * (0.12 + 0.05 * math.sin(math.pi * q)), -0.38 + 0.84 * q, 0.76 + 0.29 * math.sin(math.pi * (0.12 + 0.72 * q)) - 0.42 * max(0, q - 0.6)) for q in np.linspace(0, 1, 9)]
                c.braid(row, 0.066, tail=False)

    with layer(f"{name}-mechas"):
        if kind in ("longo", "ondulado", "bagunca", "mullet", "curto"):
            c.fringe("lado", 0.44 if kind != "curto" else 0.50)
        elif kind in ("franja", "chanel"):
            c.fringe("reta", 0.47)
        elif kind == "cortina":
            c.fringe("meio", 0.46)
        elif kind in ("pixie", "jogado"):
            c.fringe("lado", 0.47)
        elif kind in ("espetado", "selvagem"):
            c.fringe("garras", 0.47)
        elif kind == "corvo":
            c.fringe("caida", 0.44)
        elif kind == "navalha":
            c.fringe("lado", 0.45)
        elif kind == "ventania":
            c.fringe("lado", 0.50)
        elif kind in ("tranca", "maria", "rabo", "coque"):
            c.fringe({"tranca": "lado", "maria": "reta", "rabo": "lado", "coque": "meio"}[kind], 0.49)
        elif kind == "samurai":
            for s in (-1, 1):
                c.lock([around(s * 14, 0.78, 0.03), around(s * 24, 0.72, 0.09), around(s * 38, 0.52, 0.09), around(s * 44, 0.34, 0.05)], 0.028, thick=0.5, ridges=1)
        elif kind in ("cacheado", "black"):
            c.curls(((0.72, 22), (0.80, 18)), 0.055, 0.045, start=0)
        elif kind == "undercut":
            for a, b, e in ((30, -50, 0.36), (24, -36, 0.42), (16, -20, 0.50), (30, -62, 0.30)):
                c.lock([dome(a, 0.10, 0.03), around(a * 0.4 + b * 0.6, 0.86, 0.12), around(b, 0.68, 0.11), around(b - 4, (e + 0.6) / 2, 0.08), around(b - 8, e, 0.05)], 0.075, thick=0.34)

    with layer(f"{name}-volume"):
        if kind in ("curto", "franja", "chanel", "longo", "ondulado", "tranca", "pixie"):
            c.crown(low={"longo": 0.1, "ondulado": 0.1, "chanel": 0.12, "tranca": 0.2, "pixie": 0.36}.get(kind, 0.3))
            if kind in ("longo", "curto", "pixie"):
                c.lock([dome(-20, 0.0), dome(-50, 0.06, 0.07), dome(-75, 0.17, 0.10), dome(-85, 0.27, 0.05)], 0.018, thick=0.6, ridges=1)
        elif kind == "cortina":
            c.crown(low=0.14, out=0.08, start=52)
        elif kind == "mullet":
            c.crown(low=0.3, flick=0.03)
            c.spikes(0.16, ((0.88, 9),), 0.2)
        elif kind == "bagunca":
            c.crown(low=0.22, out=0.10, flick=0.05)
            c.spikes(0.20, ((0.55, 11), (0.74, 10), (0.9, 8)), 0.24)
        elif kind == "jogado":
            c.crown(low=0.28, out=0.095, flick=0.03)
            c.swept(0.05, side=1, end=0.6, count=11)
        elif kind == "espetado":
            c.crown(low=0.34, layers=1)
            c.wild(0.36)
        elif kind == "selvagem":
            c.crown(low=0.24, layers=1, out=0.10)
            c.wild(0.34, ((0.30, 11), (0.46, 12), (0.64, 12), (0.80, 10), (0.93, 7)), rise=0.02, hook=-0.10)
        elif kind == "corvo":
            c.crown(low=0.22, out=0.10, flick=0.04)
            c.wild(0.21, ((0.50, 11), (0.68, 11), (0.84, 9), (0.95, 6)), rise=0.10, hook=0.05, width=0.080)
        elif kind == "ventania":
            c.crown(low=0.30, layers=1, out=0.08)
            c.wild(0.36, ((0.46, 12), (0.64, 12), (0.80, 10), (0.93, 8)), rise=0.18, lean=(0.75, 0.55), hook=0.09)
        elif kind == "navalha":
            c.crown(low=0.14, out=0.075)
        elif kind == "social":
            c.swept(0.02, side=0.6, width=0.07, end=0.5)
        elif kind == "topete":
            c.swept(0.17, width=0.08, end=0.52)
        elif kind == "undercut":
            c.swept(0.06, side=-1, width=0.078, end=0.66)
        elif kind in ("coque", "rabo", "maria", "samurai"):
            c.swept(0.0, width=0.074, end=0.70 if kind != "coque" else 0.78)
            if kind == "coque":
                for i in range(7):
                    a = i * 2 * math.pi / 7
                    o = np.array([0, 0.18, 1.16])
                    c.lock([o + np.array([math.cos(a + q), math.sin(a + q) * 0.9, 0.10 * math.sin(q * 1.6)]) * 0.13 * (1 - 0.1 * q) + [0, 0, 0.03 * q - 0.05] for q in np.linspace(0, 3.4, 7)], 0.07, thick=0.6, root=0.5)
                nova(ball(tuple(at_head((0, 0.18, 1.15))), tuple(np.array([0.13, 0.12, 0.11]) * H_), c.m)).data.uv_layers.new(name="fio")
                c.tie((0, 0.17, 1.06), 0.10)
            elif kind == "samurai":
                c.tail((0, 0.30, 1.02), (0, 0.55, 0.6), 0.45, 0.055, 7, 0.03)
                c.tie((0, 0.32, 1.03), 0.055, (-40, 0, 0))
        elif kind == "cacheado":
            c.curls(((0.62, 20), (0.74, 20), (0.85, 17), (0.94, 11), (0.99, 5)), 0.062, 0.075, start=66)
        elif kind == "black":
            for ring, (t, n) in enumerate(((0.30, 18), (0.45, 22), (0.60, 24), (0.74, 24), (0.86, 20), (0.95, 13), (0.99, 6))):
                c.curls(((t, n),), 0.066, 0.17 if t > 0.4 else 0.13, start=70 if t < 0.7 else 0)
            for t, n in ((0.5, 12), (0.7, 12), (0.88, 9)):
                for i in range(n):
                    az = 72 + 216 * i / (n - 1) if t < 0.7 else 360 * i / n
                    nova(ball(tuple(at_head(around(az, t, 0.08))), 0.115 * H_, c.m)).data.uv_layers.new(name="fio")
        elif kind == "moicano":
            for i in range(fine(17, 12)):
                q = i / (fine(17, 12) - 1)
                a = math.pi * (0.13 + 0.80 * q)
                b = np.array([0, -math.cos(a) * 0.44 + 0.02, 0.60 + math.sin(a) * 0.42])
                way = np.array([0, -math.cos(a) * 0.75 + 0.15, math.sin(a) + 0.12])
                size = 0.36 * (0.7 + 0.5 * math.sin(math.pi * min(1, q * 1.15)))
                for s in (-1, 0, 1):
                    c.lock([b + [s * 0.065, 0, -0.02], b + way * size * 0.5 + [s * 0.075, 0, 0], b + way * size + [s * (0.07 + c.j(0.03)), 0.05, 0]], 0.070, thick=0.6, root=0.7)
        elif kind == "quadrado":
            rows = []
            n = fine(40, 20)
            for z, w in ((0.70, 1.0), (0.86, 1.06), (1.02, 1.09), (1.13, 1.06), (1.15, 0.96), (1.15, 0.02)):
                for k in range(n):
                    a = 2 * math.pi * k / n
                    s, q = math.sin(a), math.cos(a)
                    r = (abs(s) ** 4 + abs(q) ** 4) ** -0.25
                    rows.append((s * r * 0.355 * w, 0.01 - q * r * 0.40 * w, z))
            top = mesh(at_head(rows), [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(5) for k in range(n)], c.m, "topo", sub=fine(2, 1))
            top.data.uv_layers.new(name="fio")
        elif kind == "dread":
            for i in range(fine(30, 18)):
                az = 40 + 280 * i / (fine(30, 18) - 1)
                c.lock([dome(az, 0.03), dome(az, 0.2, 0.02), around(az, 0.84, 0.07), around(az, 0.62, 0.075), around(az + c.j(3), 0.42, 0.07)], 0.038, thick=0.95, ridges=1, tip=6, root=0.8)
        elif kind == "trancinhas":
            for i in range(fine(26, 16)):
                az = 38 + 284 * i / (fine(26, 16) - 1)
                c.braid([dome(az, 0.05), dome(az, 0.22, 0.01), around(az, 0.82, 0.055), around(az, 0.52, 0.06)], 0.034, tail=False)
