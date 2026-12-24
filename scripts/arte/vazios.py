"""Objetos 3D das telas vazias: estante, caixa de jogos, desejo, controles e troféu.

Uso: python scripts/arte/vazios.py <pasta> [largura] [amostras] [nomes…]
Arte própria, com as mesmas peças e luzes do Salão dos Heróis.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from amizade import controller, trophy  # noqa: E402
from base import *  # noqa: E402,F403

GOLD = "#e0a83c"
COLORS = ["#a8321f", "#1d4f6e", "#d98f2b", "#2f6b3c", "#4b2a86", "#d8cfbd", "#0f6b65"]


def case(loc, color, rot=(0, 0, 0), size=(0.62, 0.13, 0.86), mark="disco"):
    """Caixa de jogo genérica: capa lisa com um símbolo geométrico."""
    w, d, h = size
    with Group("caixa") as group:
        box((0, 0, 0), (w, d, h), mat(color, 0.35, coat=0.5), bevel=0.03)
        box((0, 0.01, h * 0.41), (w * 1.005, d * 1.01, h * 0.12), mat("#17171c", 0.4), bevel=0.02)
        front = -d / 2 - 0.012
        light = mat("#ffe2b0", 0.5)
        if mark == "disco":
            lathe([(0.02, -0.01), (0.17, -0.01), (0.17, 0.01), (0.02, 0.01)], light, (0, front, -0.06), (90, 0, 0), subsurf=0)
        elif mark == "monte":
            plate([(-0.22, -0.16), (0, 0.2), (0.22, -0.16)], 0.012, light, (0, front, -0.08), bevel=0.01)
        else:
            plate([(-0.2, 0), (0, 0.24), (0.2, 0), (0, -0.24)], 0.012, light, (0, front, -0.07), bevel=0.01)
    group.root.location = loc
    group.root.rotation_euler = [math.radians(v) for v in rot]
    return group


def spark(x, y, z, size):
    outline = []
    for i in range(8):
        a, r = math.pi / 4 * i, size if i % 2 == 0 else size * 0.28
        outline.append((math.cos(a) * r, math.sin(a) * r))
    plate(outline, 0.02, mat("#ffd27a", 0.4, glow=2.5), (x, y, z), bevel=0.01)


def estante():
    wood, dark = mat("#7a4b29", 0.45, coat=0.3), mat("#4a2c18", 0.6)
    box((0, 0.36, 1.2), (3.0, 0.08, 2.4), dark, bevel=0.02)
    for x in (-1.5, 1.5):
        box((x, 0, 1.2), (0.12, 0.8, 2.5), wood, bevel=0.03)
    for z in (0.06, 1.2, 2.4):
        box((0, 0, z), (3.1, 0.82, 0.12), wood, bevel=0.03)
    for z in (1.12, 2.32):
        box((0, -0.3, z), (2.8, 0.04, 0.03), mat("#ffc46b", 0.4, glow=9), bevel=0.01)
    x = -1.36
    for i, h in enumerate((0.78, 0.86, 0.74, 0.86, 0.8, 0.86)):
        box((x + 0.08, -0.05, 1.27 + h / 2), (0.14, 0.56, h), mat(COLORS[i % 7], 0.35, coat=0.4), bevel=0.02)
        x += 0.165
    box((x + 0.2, -0.05, 1.27 + 0.4), (0.14, 0.56, 0.84), mat("#d98f2b", 0.35, coat=0.4), (0, -20, 0), 0.02)
    trophy(0.95, -0.05, 1.26, 1.15)
    case((-0.95, -0.05, 0.56), "#1d4f6e", (-6, 0, 0), mark="monte")
    x = 0.62
    for i, h in enumerate((0.84, 0.76, 0.86, 0.8)):
        box((x, -0.05, 0.12 + h / 2), (0.14, 0.56, h), mat(COLORS[(i + 3) % 7], 0.35, coat=0.4), bevel=0.02)
        x += 0.165
    controller((-0.1, -0.12, 0.26), "#e9e6df", (30, 0, -12))


def colecao():
    wood, rim = mat("#8a5a34", 0.5, coat=0.2), mat("#5a3820", 0.5)
    for y in (-0.62, 0.62):
        for z in (0.24, 0.66):
            box((0, y, z), (2.5, 0.1, 0.36), wood, bevel=0.03)
    for x in (-1.24, 1.24):
        for z in (0.24, 0.66):
            box((x, 0, z), (0.1, 1.3, 0.36), wood, bevel=0.03)
        for y in (-0.66, 0.66):
            box((x * 0.985, y, 0.46), (0.16, 0.14, 0.92), rim, bevel=0.03)
    box((0, 0, 0.08), (2.4, 1.2, 0.1), rim, bevel=0.02)
    plate([(-0.3, 0.13), (0.3, 0.13), (0.3, -0.13), (-0.3, -0.13)], 0.03, mat(GOLD, 0.25, 1), (0, -0.69, 0.46), bevel=0.02)
    case((-0.78, 0.1, 1.18), "#a8321f", (-10, -9, 6), mark="disco")
    case((-0.1, 0.24, 1.3), "#1d4f6e", (-10, 3, -4), mark="monte")
    case((0.62, 0.12, 1.16), "#2f6b3c", (-10, 11, -8), mark="losango")
    case((0.2, -0.24, 1.02), "#d98f2b", (-12, -4, 5), mark="disco")
    spark(1.35, -0.1, 1.95, 0.17)
    spark(-1.4, 0, 1.75, 0.12)


def desejo():
    case((-0.12, 0.1, 0.98), "#4b2a86", (-6, -7, 14), (1.25, 0.24, 1.75), "monte")
    heart = []
    for i in range(48):
        t = 2 * math.pi * i / 48
        heart.append((0.034 * 16 * math.sin(t) ** 3, 0.034 * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))))
    # Arredonda as duas pontas: em quina viva o chanfro vira um espinho.
    for _ in range(5):
        heart = [tuple((heart[i - 1][k] + 2 * heart[i][k] + heart[(i + 1) % 48][k]) / 4 for k in (0, 1)) for i in range(48)]
    plate(heart, 0.16, mat("#e2552c", 0.25, coat=0.8), (0.72, -0.42, 1.62), (0, 12, 0), 0.07)
    tag = [(-0.42, 0.24), (0.3, 0.24), (0.5, 0), (0.3, -0.24), (-0.42, -0.24)]
    plate(tag, 0.05, mat(GOLD, 0.3, 0.6), (0.62, -0.5, 0.52), (0, -18, 0), 0.025)
    for x, z, r in ((0.52, 0.52, 0), (0.62, 0.5, 0)):
        ball((x - 0.02, -0.56, z), (0.035, 0.02, 0.035), mat("#1a1204", 0.5))
    tube([(0.98, -0.52, 0.63), (0.95, -0.4, 1.0), (0.5, -0.16, 1.02)], 0.016, mat("#efe9dc", 0.7))
    spark(-1.12, 0, 1.72, 0.16)
    spark(1.42, 0, 1.0, 0.11)


def controles():
    for side, color, turn in ((-1, "#e9e6df", -16), (1, "#e08a24", 16)):
        with Group("par") as pair:
            controller((0, 0, 0), color)
        pair.root.scale = (3.3,) * 3
        pair.root.location = (side * 0.86, 0, 1.0 - side * 0.12)
        pair.root.rotation_euler = (math.radians(62), 0, math.radians(-turn))
    cable = [(-0.86, 0.2, 1.4), (-0.75, 0.25, 2.0), (-0.25, 0.3, 2.2), (0, 0.3, 1.78), (0.25, 0.3, 1.5), (0.55, 0.28, 1.8), (0.82, 0.2, 1.2)]
    tube(cable, 0.045, mat("#2b2b33", 0.5))
    ball((0, 0.24, 1.78), 0.11, mat("#ffc46b", 0.3, glow=4))
    spark(-1.6, 0, 2.0, 0.14)
    spark(1.62, 0, 1.95, 0.17)


def trofeu():
    lathe([(0.02, 0), (1.05, 0), (1.05, 0.2), (0.86, 0.24), (0.86, 0.46), (0.02, 0.46)], mat("#241812", 0.35, coat=0.4))
    lathe([(0.87, 0.3), (0.885, 0.3), (0.885, 0.36), (0.87, 0.36)], mat("#ffc46b", 0.4, glow=7), subsurf=0)
    trophy(0, 0, 0.46, 2.75)
    for i in range(12):
        a = 2 * math.pi * i / 12 + 0.2
        ball((math.cos(a) * (1.28 + 0.12 * (i % 3)), math.sin(a) * 0.7, 0.05), 0.05, mat(["#e2552c", "#ffd27a", "#5ad1c0"][i % 3], 0.4, glow=0.6))
    spark(-1.05, 0, 1.95, 0.18)
    spark(1.1, 0, 1.6, 0.13)


SCENES = {"estante": (estante, 1.2), "colecao": (colecao, 1.0), "desejo": (desejo, 1.05), "controles": (controles, 1.2), "trofeu": (trofeu, 1.2)}

if __name__ == "__main__":
    out = Path(sys.argv[1])
    width = int(sys.argv[2]) if len(sys.argv) > 2 else 640
    samples = int(sys.argv[3]) if len(sys.argv) > 3 else 96
    chosen = sys.argv[4:] or list(SCENES)
    for name in chosen:
        draw, middle = SCENES[name]
        reset()
        draw()
        area((-3.4, -4.6, 5.2), (0, 0, 1.0), 3.2, 480, "#fff1dc")
        area((4.2, -3.2, 2.4), (0, 0, 1.0), 3.5, 240, "#c9d6ff")
        area((2.6, 3.4, 4.2), (0, 0, 1.4), 1.6, 640, "#ffb04a")
        area((-3.2, 3.0, 2.6), (0, 0, 1.0), 1.6, 420, "#ffd9a0")
        camera((0.9, -13.0, 4.0), (0.0, 0, middle), 120)
        render(str(out / f"{name}.png"), width, round(width * 0.8), samples)
