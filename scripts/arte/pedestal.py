"""Pedestal do Salão e do Criador de Guardiões (ADR-096): pedra escura com o aro aceso.

Uso: python scripts/arte/pedestal.py <pasta> [amostras]
Saem `pedestal.png` (a pedra) e `pedestal-aro.png` (só a luz do aro, em branco: o app colore).
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from base import *  # noqa: E402,F403


def stand(lit):
    stone, edge = mat("#17181d", 0.62), mat("#c08a3a", 0.3, 1)
    aro = mat("#ffffff", 0.3, glow=7) if lit else mat("#ffcf7a", 0.3, glow=2.4)
    parts = [
        lathe([(0.02, -0.34), (1.62, -0.34), (1.7, -0.29), (1.7, -0.2), (1.62, -0.15), (0.02, -0.15)], stone, segments=96),
        lathe([(0.02, -0.15), (1.36, -0.15), (1.4, -0.11), (1.4, -0.03), (1.34, 0.0), (0.02, 0.0)], stone, segments=96),
        lathe([(1.655, -0.345), (1.71, -0.32), (1.71, -0.29), (1.655, -0.27)], edge, segments=96, ring=True),
    ]
    for i in range(8):
        a = math.radians(22.5 + i * 45)
        parts.append(box((math.sin(a) * 1.69, -math.cos(a) * 1.69, -0.245), (0.3, 0.05, 0.075), edge, (0, 0, math.degrees(a)), 0.02))
    ring = lathe([(1.44, -0.135), (1.5, -0.11), (1.44, -0.085), (1.4, -0.11)], aro, segments=128, ring=True)
    return parts, ring


if __name__ == "__main__":
    out, samples = Path(sys.argv[1]), int(sys.argv[2]) if len(sys.argv) > 2 else 96
    for lit in (False, True):
        reset()
        parts, ring = stand(lit)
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
        render(str(out / f"pedestal{'-aro' if lit else ''}.png"), 1000, 900, samples if not lit else 24, 0.25, view="Standard" if lit else "AgX")
