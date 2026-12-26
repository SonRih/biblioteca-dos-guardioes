"""Leva os PNG do Blender para o app em WebP (Python com Pillow, fora do Blender).

  python3 scripts/arte/exportar.py personagem <pasta dos PNG> <pose...>
  python3 scripts/arte/exportar.py imagem <arquivo.png> <destino.webp> [largura] [qualidade]

`personagem` junta as peças novas às que já existem em `src/features/characters/arte` e atualiza o
manifesto de cores. As camadas `luz-*` (ADR-095) vão só como imagem: não entram no desenho.
"""

import json
import sys
from pathlib import Path

from PIL import Image

ARTE = Path(__file__).parents[2] / "src/features/characters/arte"


def visivel(image):
    return image.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox() is not None


def personagem(source, poses):
    for pose in poses:
        manifest_file = ARTE / f"{pose}.json"
        manifest = json.loads(manifest_file.read_text())
        tints = json.loads((source / f"{pose}.json").read_text())
        for file in sorted(source.glob(f"{pose}-*.png")):
            name = file.name[len(pose) + 1 : -4]
            if name.endswith(".m"):
                continue
            image = Image.open(file).convert("RGBA")
            if not visivel(image):
                continue
            image.save(ARTE / pose / f"{name}.webp", quality=86, method=6)
            if name.startswith("luz-"):
                continue
            manifest[name] = tints[name]
            if tints[name] == "parte":
                alpha = Image.open(source / f"{pose}-{name}.m.png").convert("RGBA").getchannel("A")
                mask = Image.new("RGBA", alpha.size, (255, 255, 255, 0))
                mask.putalpha(alpha)
                mask.save(ARTE / pose / f"{name}.m.webp", quality=70, method=6)
        manifest_file.write_text(json.dumps(manifest, indent=2) + "\n")


def imagem(source, target, width=None, quality=84):
    image = Image.open(source)
    if width and width < image.width:
        image = image.resize((width, round(image.height * width / image.width)), Image.LANCZOS)
    image.save(target, quality=quality, method=6)


if __name__ == "__main__":
    mode, *args = sys.argv[1:]
    if mode == "personagem":
        personagem(Path(args[0]), args[1:])
    else:
        imagem(args[0], args[1], *(int(value) for value in args[2:]))
