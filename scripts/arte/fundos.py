"""Fundos em tela cheia da Retrospectiva: as cenas dos banners filmadas em 16:10.

Uso: python scripts/arte/fundos.py <pasta> [amostras] [cenas...]
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import banners  # noqa: E402
from base import *  # noqa: E402,F403

NAMES = ("explorador", "especialista", "constelacao", "conquistador", "guardiao", "eclipse", "biblioteca", "companheiro", "tesouro")

if __name__ == "__main__":
    folder = Path(sys.argv[1])
    quality = int(sys.argv[2]) if len(sys.argv) > 2 else 28
    for name in sys.argv[3:] or NAMES:
        reset()
        {**banners.SCENES, **banners.YEAR}[name]()
        bpy.context.scene.camera.data.shift_y = 0.035  # tira da tela o fim do chão
        render(str(folder / f"fundo-{name}.png"), 2000, 1250, quality, 0.24, False, "#5a5668")
