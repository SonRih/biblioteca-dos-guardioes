"""Pedestal do Salão e do Criador de Guardiões (ADR-096): pedra escura com o aro aceso.

Uso: python scripts/arte/pedestal.py <pasta> [amostras]
Saem `pedestal.png` (a pedra), `pedestal-2.png` a `pedestal-5.png` (bronze, aço, mármore e cristal,
que chegam com o nível de parceria), um por lendária (ADR-106: `pedestal-corsario.png`…) e `pedestal-aro.png` (só a luz do aro, em branco: o app colore).
"""

import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from base import *  # noqa: E402,F403


LOOKS = {  # corpo, tampo e borda
    1: (("#17181d", 0.62), ("#17181d", 0.62), ("#c08a3a", 0.3, 1)),
    2: (("#4a2c1a", 0.42, 0.7), ("#1f1814", 0.5), ("#d98a4a", 0.25, 1)),
    3: (("#4b5366", 0.35, 0.85), ("#1b1e28", 0.45), ("#dfe6f2", 0.18, 1)),
    4: (("#e9e4da", 0.3, 0, 0.6), ("#f4efe4", 0.25, 0, 0.7), ("#e9b84a", 0.2, 1)),
    5: (("#241a52", 0.12, 0.2, 1), ("#181038", 0.1, 0.2, 1), ("#f3cf6a", 0.15, 1)),
}


def ornaments(level, edge):
    """O que distingue cada pedestal, sempre dentro da mesma silhueta larga."""
    around = lambda i, n, r: (math.sin(i / n * 2 * math.pi) * r, -math.cos(i / n * 2 * math.pi) * r)  # noqa: E731
    parts = []
    if level == 2:  # rebites e faixa
        for i in range(40):
            x, y = around(i, 40, 1.4)
            parts.append(ball((x, y, -0.07), 0.026, edge))
    if level == 3:  # escudos na frente e em volta
        shield = [(-0.13, 0.13), (0.13, 0.13), (0.12, -0.02), (0, -0.14), (-0.12, -0.02)]
        for i in range(12):
            x, y = around(i, 12, 1.72)
            parts.append(plate(shield, 0.05, edge, (x, y, -0.24), (0, 0, math.degrees(i / 12 * 2 * math.pi)), 0.012))
            parts.append(plate([(a * 0.6, b * 0.6) for a, b in shield], 0.05, mat("#2f4f8f", 0.2, 0.3, coat=1), (x * 1.012, y * 1.012, -0.24), (0, 0, math.degrees(i / 12 * 2 * math.pi)), 0.008))
    if level == 4:  # louros dourados
        for i in range(36):
            x, y = around(i + 0.5, 36, 1.7)
            turn = math.degrees((i + 0.5) / 36 * 2 * math.pi)
            for lift in (-24, 24):
                parts.append(ball((x, y, -0.245 + lift / 900), (0.1, 0.03, 0.035), edge, (0, lift, turn)))
        parts.append(lathe([(1.37, -0.06), (1.42, -0.045), (1.42, -0.02), (1.37, 0.0)], edge, segments=96, ring=True))
    if level == 5:  # cristais acesos crescendo da base
        glowing = mat("#8f7bff", 0.08, coat=1, glow=0.9)
        rnd = random.Random(12)
        for i in range(26):
            angle = i / 26 * 2 * math.pi + rnd.uniform(-0.08, 0.08)
            x, y = math.sin(angle) * 1.74, -math.cos(angle) * 1.74
            tall = rnd.uniform(0.1, 0.24)
            parts.append(lathe([(0.004, 0), (0.05, 0.02), (0.055, tall * 0.7), (0.004, tall)], glowing, (x, y, -0.34), (math.degrees(-math.cos(angle)) * 0.3, math.degrees(math.sin(angle)) * 0.3, 0), segments=6, subsurf=0))
        parts.append(lathe([(1.37, -0.06), (1.42, -0.045), (1.42, -0.02), (1.37, 0.0)], edge, segments=96, ring=True))
    return parts


LEGENDS = {
    "corsario": (("#2c3a40", 0.35, 0, 0.8), ("#1b2a30", 0.2, 0, 1), ("#dfeaf0", 0.15, 0.3)),
    "ceifador": (("#0b0a10", 0.5), ("#08070c", 0.25, 0, 0.8), ("#ffd58a", 0.2, 1)),
    "monge": (("#e6d3ae", 0.6), ("#f3e6cb", 0.5), ("#e9a72e", 0.25, 1)),
    "estelar": (("#5b6274", 0.35, 0.85), ("#3a4152", 0.4, 0.7), ("#d9a23a", 0.2, 1)),
    "tempestade": (("#3b4252", 0.7), ("#4a5468", 0.8), ("#c8733c", 0.25, 1)),
    "trovao": (("#4a3f38", 0.85), ("#5a4d44", 0.8), ("#b5803c", 0.3, 1)),
}


def legend_ornaments(kind):
    from colecoes import crack, puff, star, zigzag
    from lendas import glow, spike

    rnd = random.Random(7)
    parts = []
    before = set(bpy.data.objects)
    around = lambda a, r: Vector((math.sin(a) * r, -math.cos(a) * r, 0))  # noqa: E731
    if kind == "corsario":  # rocha molhada com espuma
        for i in range(30):
            a = i / 30 * 2 * math.pi
            size = rnd.uniform(0.14, 0.24)
            ball(around(a, 1.66) + Vector((0, 0, -0.24)), (size, size, size * 0.7), mat("#33444b" if i % 2 else "#25343a", 0.25, coat=1))
        for i in range(70):
            a = i / 70 * 2 * math.pi
            ball(around(a, 1.86 + 0.05 * math.sin(i * 2.1)) + Vector((0, 0, -0.33)), rnd.uniform(0.05, 0.1), mat("#eafffc", 0.7))
        for i in range(9):
            ball(around(i * 0.7, 1.72) + Vector((0, 0, -0.1)), 0.04, glow("#4fe6d8", 4))
    elif kind == "ceifador":  # disco negro com anel de luz na borda
        lathe([(1.7, -0.27), (1.78, -0.24), (1.7, -0.21), (1.66, -0.24)], glow("#ffd58a", 5), segments=128, ring=True)
        for i in range(48):
            a = i * math.pi / 24
            spike(around(a, 1.78) + Vector((0, 0, -0.24)), around(a, 1.9 + 0.07 * abs(math.sin(i * 1.9))) + Vector((0, 0, -0.24)), 0.03, glow("#ffb85a", 4))
    elif kind == "monge":  # raios entalhados na pedra clara
        for i in range(24):
            a = i * math.pi / 12
            tone = glow("#ffc24a", 3) if i % 2 else mat("#e9a72e", 0.25, 1)
            box(around(a, 1.69) + Vector((0, 0, -0.245)), (0.09, 0.06, 0.13), tone, (0, 0, math.degrees(a)), 0.02)
        for i in range(12):
            a = i * math.pi / 6
            tube([around(a, 1.02) + Vector((0, 0, 0.004)), around(a, 1.33) + Vector((0, 0, 0.004))], 0.018, mat("#e9a72e", 0.25, 1), bezier=False)
    elif kind == "estelar":  # metal de nave amassado, com luz por baixo
        lathe([(1.5, -0.38), (1.72, -0.375), (1.72, -0.35), (1.5, -0.35)], glow("#6fb8ff", 5), segments=128, ring=True)
        for i in range(20):
            a = i / 20 * 2 * math.pi + rnd.uniform(-0.05, 0.05)
            box(around(a, 1.68 + rnd.uniform(-0.02, 0.04)) + Vector((0, 0, -0.24)), (0.42, 0.07, 0.15), mat(("#7a8398", "#5b6274", "#e6e9f0")[i % 3], 0.35, 0.7), (rnd.uniform(-8, 8), rnd.uniform(-5, 5), math.degrees(a)), 0.03)
        for a in (-0.5, 0.25, 0.8, 2.4, 3.6):
            crack([around(a, 1.79) + Vector((0, 0, -0.16)), around(a + 0.05, 1.8) + Vector((0, 0, -0.23)), around(a - 0.02, 1.8) + Vector((0, 0, -0.27)), around(a + 0.06, 1.79) + Vector((0, 0, -0.33))], mat("#d9a23a", 0.2, 1), 0.016)
    elif kind == "tempestade":  # nuvem baixa com raios por dentro
        for i in range(26):
            a = i / 26 * 2 * math.pi
            puff(around(a, 1.72) + Vector((0, 0, -0.27 + 0.03 * math.sin(i * 2.3))), 0.15 + 0.03 * math.sin(i * 1.7), mat("#aeb9cc" if i % 3 else "#cfd8e6", 0.95), i)
        for a in (-0.7, -0.15, 0.45, 0.95):
            p = around(a, 1.97)
            tube(zigzag(p + Vector((0, 0, -0.12)), p + Vector((0.06, 0, -0.4)), 0.05, 4), 0.02, glow("#9fd8ff", 5), bezier=False)
    elif kind == "trovao":  # pedra rachada com galhos de luz
        for i in range(22):
            a = i / 22 * 2 * math.pi + rnd.uniform(-0.06, 0.06)
            box(around(a, 1.66) + Vector((0, 0, -0.245)), (rnd.uniform(0.32, 0.46), 0.18, rnd.uniform(0.16, 0.24)), mat("#5a4d44" if i % 2 else "#463b34", 0.9), (rnd.uniform(-6, 6), rnd.uniform(-6, 6), math.degrees(a)), 0.04)
        for a in (-0.9, -0.4, 0.05, 0.5, 1.0, 2.2, 3.1, 4.2):
            line = [around(a + 0.045 * (-1) ** k, 1.785 if k > 1 else 1.4 + k * 0.2) + Vector((0, 0, (0.0, -0.1, -0.2, -0.27, -0.33)[k])) for k in range(5)]
            tube(line, [0.024, 0.022, 0.02, 0.015, 0.005], glow("#9fd8ff", 5), bezier=False)
    parts += [o for o in bpy.data.objects if o not in before]
    return parts


def stand(lit, level=1):
    body, top, rim = LEGENDS[level] if level in LEGENDS else LOOKS[level]
    stone, slab, edge = mat(*body), mat(*top), mat(*rim)
    aro = mat("#ffffff", 0.3, glow=7) if lit else mat("#ffcf7a", 0.3, glow=2.4)
    parts = [
        lathe([(0.02, -0.34), (1.62, -0.34), (1.7, -0.29), (1.7, -0.2), (1.62, -0.15), (0.02, -0.15)], stone, segments=96),
        lathe([(0.02, -0.15), (1.36, -0.15), (1.4, -0.11), (1.4, -0.03), (1.34, 0.0), (0.02, 0.0)], slab, segments=96),
        lathe([(1.655, -0.345), (1.71, -0.32), (1.71, -0.29), (1.655, -0.27)], edge, segments=96, ring=True),
    ]
    for i in range(8 if level in (1, 2) else 0):
        a = math.radians(22.5 + i * 45)
        parts.append(box((math.sin(a) * 1.69, -math.cos(a) * 1.69, -0.245), (0.3, 0.05, 0.075), edge, (0, 0, math.degrees(a)), 0.02))
    ring = lathe([(1.44, -0.135), (1.5, -0.11), (1.44, -0.085), (1.4, -0.11)], aro, segments=128, ring=True)
    return parts + (legend_ornaments(level) if level in LEGENDS else ornaments(level, edge)), ring


if __name__ == "__main__":
    out, samples = Path(sys.argv[1]), int(sys.argv[2]) if len(sys.argv) > 2 else 96
    chosen = sys.argv[3:]
    for lit, level in (*((False, k) for k in (1, 2, 3, 4, 5, *LEGENDS)), (True, 1)):
        if chosen and str(level) not in chosen:
            continue
        reset()
        parts, ring = stand(lit, level)
        if lit:
            for o in parts:
                o.is_holdout = True
        else:
            area((-3.4, -4.6, 5.2), (0, 0, 0), 3.2, 420, "#fff1dc")
            area((4.2, -3.2, 2.4), (0, 0, 0), 3.5, 160, "#c9d6ff")
            area((0, -2.4, 6.0), (0, 0, 0), 1.6, 160, "#ffe2b8")
        camera((0.0, -13.2, 2.75), (0.0, 0, 1.66), 118)
        r = bpy.context.scene.render
        r.use_border = r.use_crop_to_border = True
        r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = 0, 1, 0, 0.34
        # A mesma câmera do personagem em pé, com a imagem mais larga: os pés caem no centro da pedra.
        bpy.context.scene.camera.data.sensor_fit = "VERTICAL"
        bpy.context.scene.camera.data.sensor_height = 36 * 900 / 600
        render(str(out / f"pedestal{'-aro' if lit else '' if level == 1 else f'-{level}'}.png"), 1000, 900, samples if not lit else 24, 0.25, view="Standard" if lit else "AgX")
