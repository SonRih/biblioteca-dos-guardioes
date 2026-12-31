"""As cenas com gente dos banners e da Retrospectiva (ADR-117, ADR-122): o cenário sai do Blender, e as pessoas são as fotos do
motor do app, coladas no lugar delas com a luz da cena.

Uso: node scripts/arte/fotos/fotos.mjs <rascunho> cenas && python scripts/arte/cenas.py <rascunho> [companheiro|guardiao]
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import numpy as np  # noqa: E402
from PIL import Image, ImageFilter  # noqa: E402

from base import *  # noqa: E402,F403  (o bpy vem primeiro)
import banners  # noqa: E402
import herois  # noqa: E402
from bpy_extras.object_utils import world_to_camera_view  # noqa: E402

NOMES = {herois.cavaleiro: "cavaleiro", herois.arqueira: "arqueira", herois.mago: "mago", herois.samurai: "samurai"}
# Altura da pessoa na cena, a luz do ar, e a luz quente: cor, força, e quanto dela vem do lado de dentro.
CENAS = {
    "companheiro": dict(alto=2.45, ar=(0.66, 0.68, 0.92), quente=(1.36, 0.80, 0.38), forca=1.15),
    "guardiao": dict(alto=1.98, ar=(0.98, 0.90, 1.06), quente=(1.20, 0.80, 0.42), forca=0.36, foto="skins/alvorada-pe"),
}


def recorta(foto):
    im = Image.open(foto).convert("RGBA")
    return im.crop(im.getbbox())


def ilumina(im, lado, ar, quente, forca):
    """A luz do ar em tudo; a da fogueira só do lado de dentro, mais forte embaixo."""
    a = np.asarray(im).astype(float) / 255
    h, w = a.shape[:2]
    x, y = np.meshgrid(np.linspace(-1, 1, w), np.linspace(0, 1, h))
    dentro = np.clip(0.5 + 0.75 * x * lado, 0, 1) if lado else 1 - 0.55 * np.abs(x)
    luz = np.array(ar) * 0.72 + np.array(quente) * (forca * dentro * (0.62 + 0.38 * y))[..., None]
    a[..., :3] *= luz
    # o fio de luz na borda que olha para o fogo
    for vai in [lado] if lado else [1, -1]:
        anda = round(-vai * h * 0.009)
        borda = np.clip(a[..., 3] - np.roll(a[..., 3], anda, 1), 0, 1)
        a[..., :3] += borda[..., None] * np.array(quente) * forca * 0.42
    a[..., :3] = np.clip(a[..., :3], 0, 1)
    return Image.fromarray((a * 255).astype(np.uint8), "RGBA")


def cena(nome, arquivo, w, h, amostras, fundo):
    reset()
    lugares = []
    banners.gather = lambda quem, onde, giro, _: lugares.append((NOMES[quem], onde))
    {"companheiro": banners.companheiro, "guardiao": banners.guardiao}[nome]()
    s = bpy.context.scene
    if fundo:
        s.camera.data.shift_y = 0.035
    rascunho = PASTA / f"{arquivo}-vazio.png"
    if not rascunho.exists():  # o cenário pronto é reaproveitado
        render(str(rascunho), w, h, amostras, 0.24, False, "#5a5668")
    tela = Image.open(rascunho).convert("RGBA")
    if fundo:  # o chão escurece até a borda
        a = np.asarray(tela).astype(float)
        some = np.clip((np.linspace(0, 1, h) - 0.80) / 0.12, 0, 1)[:, None, None]
        a[..., :3] = a[..., :3] * (1 - some) + np.array([5, 6, 10]) * some
        tela = Image.fromarray(a.astype(np.uint8), "RGBA")
    k = CENAS[nome]
    s.render.resolution_x, s.render.resolution_y = w, h
    bpy.context.view_layer.update()

    def ponto(x, y, z):
        p = world_to_camera_view(s, s.camera, Vector((x, y, z)))
        return p.x * w, (1 - p.y) * h

    for quem, (x, y, z) in sorted(lugares, key=lambda item: -item[1][1]):
        im = recorta(PASTA / f"{k.get('foto', 'cenas/' + quem)}.png")
        pe, topo = ponto(x, y, z + 0.05), ponto(x, y, z + 0.05 + k["alto"])
        alto = round(pe[1] - topo[1])
        pe = (pe[0], min(pe[1], h * 0.985))  # de pé inteiro, mesmo na faixa do banner
        im = im.resize((round(im.width * alto / im.height), alto), Image.LANCZOS)
        im = ilumina(im, np.sign(round(banners.FOCUS - x, 3)), k["ar"], k["quente"], k["forca"])
        sombra = Image.new("RGBA", (round(alto * 0.62), round(alto * 0.13)), (0, 0, 0, 0))
        mancha = Image.new("L", sombra.size, 0)
        mancha.paste(170, (round(sombra.width * 0.2), round(sombra.height * 0.3), round(sombra.width * 0.8), round(sombra.height * 0.7)))
        sombra.putalpha(mancha.filter(ImageFilter.GaussianBlur(alto * 0.028)))
        tela.alpha_composite(sombra, (round(pe[0] - sombra.width / 2), round(pe[1] - sombra.height * 0.58)))
        tela.alpha_composite(im, (round(pe[0] - im.width / 2), round(pe[1] - im.height)))
    tela.convert("RGB").save(PASTA / f"{arquivo}.webp", quality=82, method=6)


if __name__ == "__main__":
    PASTA = Path(sys.argv[1]).resolve()
    for nome in sys.argv[2:] or CENAS:
        cena(nome, f"banner-{nome}", 2400, 600, 48, False)
        cena(nome, f"fundo-{nome}", 2000, 1250, 40, True)
