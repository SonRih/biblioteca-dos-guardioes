"""Envelope das cartas novas (ADR-102), em três camadas que o app empilha.

Uso: python scripts/arte/envelope.py <pasta> [amostras] [fechado] [tras] [frente]
`tras` é o fundo com a aba aberta; a carta sobe entre ele e `frente`.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from base import *  # noqa: E402,F403

W, H = 1.5, 1.05  # metades
GOLD = "#e0a83c"


def paper(tone):
    return mat(tone, 0.62, coat=0.25)


def edge(points, y, r=0.022):
    tube([(x, y, z) for x, z in points], r, mat(GOLD, 0.22, 1), bezier=False)


def back():
    plate([(-W, -H), (W, -H), (W, H), (-W, H)], 0.04, paper("#4a2358"), (0, 0.12, 0), bevel=0.02)


def pocket():
    plate([(-W, -H), (-W, H * 0.92), (-0.08, -0.02)], 0.05, paper("#6b2f7c"), (0, 0, 0), bevel=0.02)
    plate([(W, -H), (0.08, -0.02), (W, H * 0.92)], 0.05, paper("#6b2f7c"), (0, 0, 0), bevel=0.02)
    plate([(-W, -H), (W, -H), (0.16, 0.12), (-0.16, 0.12)], 0.05, paper("#7d378f"), (0, -0.05, 0), bevel=0.02)
    edge([(-W, -H), (-0.16, 0.12), (0.16, 0.12), (W, -H)], -0.085)


def seal(x, y, z):
    wax = mat("#e2322a", 0.28, coat=1)
    pts = []
    for i in range(48):
        a = i / 48 * 2 * math.pi
        r = 0.34 + 0.018 * math.sin(a * 5) + 0.012 * math.sin(a * 9 + 1)
        pts.append((r * math.cos(a), r * math.sin(a)))
    plate(pts, 0.09, wax, (x, y, z), bevel=0.035)
    gold = mat("#f2b83c", 0.35, 0.2, coat=0.8)
    shield = [(-0.17, 0.17), (0, 0.22), (0.17, 0.17), (0.16, -0.05), (0, -0.21), (-0.16, -0.05)]
    plate(shield, 0.05, gold, (x, y - 0.06, z), bevel=0.02)
    dark = mat("#5a1410", 0.4)
    box((x - 0.06, y - 0.095, z + 0.02), (0.1, 0.02, 0.03), dark, bevel=0.005)
    box((x - 0.06, y - 0.095, z + 0.02), (0.03, 0.02, 0.1), dark, bevel=0.005)
    ball((x + 0.05, y - 0.095, z + 0.0), 0.022, dark)
    ball((x + 0.095, y - 0.095, z + 0.045), 0.022, dark)


def scene(name):
    if name in ("fechado", "tras"):
        back()
    if name in ("fechado", "frente"):
        pocket()
    if name == "fechado":
        plate([(-W, H), (-0.12, -0.2), (0.12, -0.2), (W, H)], 0.05, paper("#8f42a3"), (0, -0.12, 0), bevel=0.02)
        edge([(-W, H), (-0.12, -0.2), (0.12, -0.2), (W, H)], -0.155)
        seal(0, -0.19, -0.12)
    if name == "tras":
        plate([(-W, H), (W, H), (0.12, H + 1.24), (-0.12, H + 1.24)], 0.04, paper("#3b1c48"), (0, 0.14, 0), bevel=0.02)
        edge([(-W, H), (-0.12, H + 1.24), (0.12, H + 1.24), (W, H)], 0.11)
    area((-3, -5, 5), (0, 0, 0), 3, 360, "#fff1dc")
    area((4, -4, 1), (0, 0, 0), 2.5, 150, "#c9b6ff")
    camera((0, -9, 0.62), (0, 0, 0.62), 90)


if __name__ == "__main__":
    folder = Path(sys.argv[1])
    quality = int(sys.argv[2]) if len(sys.argv) > 2 else 48
    for name in sys.argv[3:] or ("fechado", "tras", "frente"):
        reset()
        scene(name)
        render(str(folder / f"envelope-{name}.png"), 900, 900, quality, 0.4)
