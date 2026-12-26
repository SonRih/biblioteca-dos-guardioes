"""A peça de cada entrada das skins de festa (ADR-107): cobre o personagem, abre e mostra quem estava dentro.

Uso: python scripts/arte/entradas.py <pasta> [amostras] [nomes…]
Quadro de 640 × 800, o mesmo da entrada no app: 4 de largura por 5 de altura, com o chão em -2,1.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from base import *  # noqa: E402,F403
from celebracoes import GIZ, leaf, pumpkin, wind  # noqa: E402
from colecoes import V, star  # noqa: E402

GOLD = "#e0a83c"


def ventos():
    """O redemoinho da mata, cheio de folhas."""
    for turns, r1, tone, w, ph in ((3.6, 1.55, "#8fe0d2", 0.12, 0), (3.0, 1.7, "#e9fffa", 0.06, 2.2), (4.2, 1.3, "#f0b24a", 0.045, 4.0)):
        wind((0, 0, 0), turns, 0.22, r1, -2.1, 2.1, mat(tone, 0.2, coat=1, glow=0.35), w, ph, 0.7, 150)
    for i in range(46):
        a, t = i * 2.4, i / 46
        r = 0.35 + 1.3 * t + 0.16 * math.sin(i * 3)
        leaf(V(math.sin(a) * r, -math.cos(a) * r * 0.7, -2.0 + 4.0 * t), 0.36 + 0.1 * math.sin(i), mat(("#86b84a", "#3f7a45", "#e8a23a", "#c4372c")[i % 4], 0.6), (i * 47, i * 71, i * 29))


def papelao():
    """A caixa de mudança, riscada de giz."""
    card, dark, tape = mat("#c99658", 0.9), mat("#a87440", 0.95), mat("#efe2b8", 0.4, coat=0.5)
    box((0, 0, -0.85), (3.0, 1.6, 2.5), card, bevel=0.04)
    for side in (-1, 1):
        box((side * 0.99, -0.5, 0.52), (1.04, 0.9, 0.05), dark, (0, -side * 30, 0), 0.01)
    box((0, -0.82, -0.85), (0.34, 0.02, 2.5), tape, bevel=0.005)
    y = -0.83
    for x, z, s, k in ((-0.92, -0.1, 0.3, 1), (1.05, -1.5, 0.24, 4), (-1.05, -1.65, 0.18, 0)):
        plate(star(s, 0.45, 5), 0.03, mat(GIZ[k], 0.75), (x, y, z), (0, x * 12, 0), 0.006)
    for k in range(4):
        tube([(0.92 + math.sin(math.radians(a)) * (0.22 + k * 0.08), y, -0.35 + math.cos(math.radians(a)) * (0.22 + k * 0.08)) for a in range(-90, 91, 15)], 0.03, mat(GIZ[3 - k], 0.8), bezier=False)
    for x in (-0.9, -0.62):  # este lado para cima
        tube([(x, y, -1.2), (x, y, -0.76)], 0.026, dark, bezier=False)
        plate([(-0.1, 0), (0.1, 0), (0, 0.16)][::-1], 0.03, dark, (x, y, -0.8), bevel=0.003)


def lanterna():
    pumpkin((0, 0, -0.45), 1.62, True, 3.4)


def cabra():
    """O portão redondo de laca, com tachas de ouro."""
    from bau import torus

    lacquer, gold = mat("#a81d22", 0.25, coat=1), mat(GOLD, 0.25, 1)
    for side in (-1, 1):
        half = [(math.sin(math.radians(a)) * 1.66 * side, math.cos(math.radians(a)) * 1.66) for a in range(0, 181, 6)]
        plate(half if side > 0 else half[::-1], 0.14, lacquer, (side * 0.012, 0, 0), bevel=0.02)
        for row in range(-3, 4):
            for col in range(1, 5):
                x, z = side * (0.02 + col * 0.36), row * 0.42
                if math.hypot(x, z) < 1.42:
                    ball((x, -0.1, z), (0.075, 0.06, 0.075), gold)
    torus(1.78, 0.15, gold)
    for i in range(24):
        a = i * math.pi / 12
        ball((math.sin(a) * 1.78, -0.15, math.cos(a) * 1.78), 0.055, lacquer)
    ball((0, -0.1, 0), (0.46, 0.09, 0.46), gold)
    ball((0, -0.16, 0), (0.37, 0.07, 0.37), lacquer)
    for side in (-1, 1):  # os chifres no medalhão
        tube([(side * 0.05, -0.25, -0.08), (side * 0.2, -0.27, 0.12), (side * 0.29, -0.26, 0.0), (side * 0.2, -0.25, -0.12)], [0.055, 0.05, 0.035, 0.01], gold)
    plate([(-0.1, 0.06), (0.1, 0.06), (0, -0.22)][::-1], 0.05, gold, (0, -0.26, -0.02), bevel=0.01)


def natal():
    """Um enfeite do pinheiro do tamanho da pessoa."""
    red, gold, white = mat("#b3161c", 0.12, 0.35, coat=1), mat(GOLD, 0.2, 1), mat("#f7fbff", 0.35, coat=0.8)
    ball((0, 0, -0.35), 1.72, red)
    lathe([(0.004, 0), (0.34, 0), (0.36, 0.3), (0.3, 0.36), (0.004, 0.36)], gold, (0, 0, 1.3))
    tube([(math.sin(t) * 0.17, 0, 1.8 + math.cos(t) * 0.2) for t in [i * math.pi / 8 for i in range(17)]], 0.035, gold, bezier=False)
    for z, r in ((0.32, 1.58), (-1.02, 1.6)):
        lathe([(r, z - 0.05), (r + 0.035, z), (r, z + 0.05), (r - 0.06, z)], gold, ring=True, subsurf=0)
    for i in range(6):  # floco
        a = i * math.pi / 3
        d = V(math.sin(a), 0, math.cos(a))
        c = V(0, -1.74, -0.35)
        tube([c, c + d * 0.62 + V(0, 0.1, 0)], 0.045, white, bezier=False)
        for turn in (-0.6, 0.6):
            e = V(math.sin(a + turn), 0, math.cos(a + turn))
            tube([c + d * 0.34 + V(0, 0.03, 0), c + d * 0.34 + e * 0.22 + V(0, 0.06, 0)], 0.035, white, bezier=False)
    for i in range(16):
        a = i * math.pi / 8
        ball((math.sin(a) * 1.6, -math.cos(a) * 1.6, 0.32 + 0.0), 0.06, white)


def frevo():
    """A sombrinha aberta, vista de frente."""
    tones = ["#ffcf24", "#e8283c", "#1f7fe0", "#1fa85a"]
    for i in range(8):
        a, b = math.radians(i * 45), math.radians(i * 45 + 45)
        rim = [a + (b - a) * k / 8 for k in range(9)]
        outline = [(0, 0)] + [(math.sin(t) * (1.86 - 0.16 * math.sin(math.pi * k / 8)), math.cos(t) * (1.86 - 0.16 * math.sin(math.pi * k / 8))) for k, t in enumerate(rim)]
        plate(outline, 0.05, mat(tones[i % 4], 0.35, coat=0.8), (0, 0, 0), bevel=0.012)
        ring = [(math.sin(t) * r, math.cos(t) * r) for r, seq in ((1.32, rim), (1.12, rim[::-1])) for t in seq]
        plate(ring, 0.03, mat("#fff8ea", 0.5), (0, -0.05, 0), bevel=0.004)
        tube([(0, -0.09, 0), (math.sin(a) * 1.86, -0.05, math.cos(a) * 1.86)], 0.025, mat("#fff8ea", 0.4), bezier=False)
        ball((math.sin(a) * 1.88, -0.03, math.cos(a) * 1.88), 0.07, mat(GOLD, 0.25, 1))
    ball((0, -0.1, 0), 0.17, mat(GOLD, 0.25, 1))


def toca():
    """Ovo de Páscoa do tamanho da pessoa; no app ele racha no meio."""

    def radius(t):  # 0 embaixo, 1 na ponta
        u = 2 * t - 1
        return 1.52 * math.sqrt(max(0, 1 - u * u)) * (1 - 0.13 * u)

    def height(t):
        return -2.1 + 4.2 * t

    def belt(low, high, paint, out=1.012):
        slices = [low + (high - low) * i / 8 for i in range(9)]
        lathe([(radius(t) * out, height(t)) for t in slices] + [(radius(t) * 0.95, height(t)) for t in slices[::-1]], paint, segments=72, subsurf=0, ring=True)

    lathe([(max(0.004, radius((1 - math.cos(math.pi * i / 28)) / 2)), height((1 - math.cos(math.pi * i / 28)) / 2)) for i in range(29)], mat("#7fd0c2", 0.25, coat=1), segments=72)
    pink, gold, white = mat("#ff7fa8", 0.3, coat=0.8), mat("#ffcf4a", 0.3, coat=0.8), mat("#fff8ea", 0.35, coat=0.6)
    belt(0.36, 0.58, pink)
    for t in (0.33, 0.6):
        belt(t, t + 0.022, gold, 1.02)
    for i in range(14):
        a = i / 14 * 2 * math.pi
        r = radius(0.47) * 1.0
        plate(star(0.2, 0.5, 5), 0.08, gold, (math.sin(a) * r, -math.cos(a) * r, height(0.47)), (0, 0, math.degrees(a)), 0.012)
    for t, n, size in ((0.72, 9, 0.12), (0.84, 6, 0.09), (0.22, 9, 0.12), (0.11, 6, 0.09)):
        for i in range(n):
            a = (i + 0.5) / n * 2 * math.pi
            ball((math.sin(a) * radius(t), -math.cos(a) * radius(t), height(t)), (size, size, size), white if n == 9 else gold)


def arraial():
    """A fogueira alta, com as línguas em degradê."""
    from horizonte import fade

    bark, cut = mat("#6a452a", 0.85), mat("#e0b070", 0.8)
    for k in range(4):
        for side in (-1, 1):
            z = -1.98 + 0.27 * k
            ends = [(-1.25, side * 0.6, z), (1.25, side * 0.6, z)] if k % 2 else [(side * 0.82, -1.0, z), (side * 0.82, 1.0, z)]
            tube(ends, 0.15, bark, bezier=False)
            for end in ends:
                ball(end, (0.05 if k % 2 else 0.12, 0.12 if k % 2 else 0.05, 0.12), cut)
    layers = (("#ff8a10", "#d81e05", 11, 1.15, 3.9, 0.36, 0.0), ("#ffc02a", "#ff5a08", 9, 0.8, 2.9, 0.3, -0.5), ("#fff0a0", "#ffb01a", 6, 0.45, 1.9, 0.26, -0.9))
    for low, high, n, wide, tall, thick, y in layers:
        flame = fade(low, high, -1.6, -1.6 + tall * 0.9)
        for i in range(n):
            u = (i / (n - 1)) * 2 - 1
            h = tall * (1 - 0.62 * abs(u) ** 1.4) * (0.82 + 0.18 * math.sin(i * 2.7))
            x = u * wide
            sway = 0.2 * math.sin(i * 2.1)
            tube([(x * 0.45, y, -1.65), (x * 1.05 + sway * 0.4, y, -1.65 + h * 0.3), (x * 0.75 - sway * 0.5, y, -1.65 + h * 0.65), (x * 0.45 + sway, y, -1.65 + h)], [thick * 0.3, thick * 0.8, thick * 0.5, 0.004], flame)


PIECES = {"ventos": ventos, "papelao": papelao, "lanterna": lanterna, "cabra": cabra, "natal": natal, "frevo": frevo, "toca": toca, "arraial": arraial}

if __name__ == "__main__":
    for name in sys.argv[3:] or PIECES:
        reset()
        PIECES[name]()
        area((-4, -8, 6), (0, 0, 0), 4, 900, "#fff1dc")
        area((5, -6, 2), (0, 0, 0), 4, 480, "#d5e2ff")
        area((0, 6, 6), (0, 0, 1), 3, 700, "#ffe0b0")
        camera((0, -30, 1.4 if name in ("papelao", "lanterna") else 0), (0, 0, 0), 214)
        render(str(Path(sys.argv[1]) / f"entrada-{name}.png"), 640, 800, int(sys.argv[2]) if len(sys.argv) > 2 else 40)
        print("PRONTO", name, flush=True)
