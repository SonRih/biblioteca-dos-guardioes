"""Pedestal do Salão e do Criador de Guardiões (ADR-096): pedra escura com o aro aceso.

Uso: python scripts/arte/pedestal.py <pasta> [amostras]
Saem `pedestal.png` (a pedra), `pedestal-2.png` a `pedestal-5.png` (bronze, aço, mármore e cristal,
que chegam com o nível de parceria) e `pedestal-aro.png` (só a luz do aro, em branco: o app colore).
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


def stand(lit, level=1):
    body, top, rim = LOOKS[level]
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
    return parts + ornaments(level, edge), ring


if __name__ == "__main__":
    out, samples = Path(sys.argv[1]), int(sys.argv[2]) if len(sys.argv) > 2 else 96
    for lit, level in ((False, 1), (False, 2), (False, 3), (False, 4), (False, 5), (True, 1)):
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
