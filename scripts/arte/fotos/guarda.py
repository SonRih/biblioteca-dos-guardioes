"""python3 scripts/arte/fotos/guarda.py <pasta de rascunho> — leva as fotos tiradas por `fotos.mjs` para o app, em WebP."""

import sys
from pathlib import Path

from PIL import Image

entra = Path(sys.argv[1])
sai = Path(__file__).resolve().parents[3] / "src/features/characters/fotos"
total = 0
for foto in sorted(f for pasta in ("modelos", "skins", "pecas", "mascotes") for f in (entra / pasta).glob("*.png")):
    destino = sai / foto.relative_to(entra).with_suffix(".webp")
    destino.parent.mkdir(parents=True, exist_ok=True)
    solta = destino.parent.name in ("pecas", "mascotes")
    Image.open(foto).convert("RGBA").save(destino, quality=80 if solta else 86, alpha_quality=88, method=6)
    total += destino.stat().st_size
print("fotos", round(total / 1e6, 2), "MB")
