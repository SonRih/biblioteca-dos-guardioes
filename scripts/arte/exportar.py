"""Leva a arte para o app (Python com Pillow, fora do Blender).

  python3 scripts/arte/exportar.py personagem <pasta das fotos de fotos.mjs> <pe|pe-f|vitoria|…>
  python3 scripts/arte/exportar.py figuras <pasta das fotos de figuras.mjs>
  python3 scripts/arte/exportar.py modelos <pasta dos GLB de esqueleto.py>
  python3 scripts/arte/exportar.py imagem <arquivo.png> <destino.webp> [largura] [qualidade]

`personagem` junta as peças novas às que já existem em `src/features/characters/arte` e atualiza o
manifesto de cores. As camadas `luz-*` (ADR-095) vão só como imagem: não entram no desenho. `figuras` acrescenta os
personagens de acabamento alto (ADR-121). `modelos` compacta as peças em 3D (ADR-104), que o app abre com o descompressor do
próprio navegador.
"""

import gzip
import json
import shutil
import struct
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ARTE = Path(__file__).parents[2] / "src/features/characters/arte"
MODELOS = ARTE.parent / "modelos"


def visivel(image):
    return image.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox() is not None


def personagem(source, folders):
    """Refaz a pasta inteira: a peça que não veio nas fotos sai. Os personagens inteiros (`figuras`) ficam."""
    for folder in folders:
        target = ARTE / folder
        target.mkdir(exist_ok=True)
        tints, manifest, kept = json.loads((source / f"{folder}.json").read_text()), {}, set()
        for file in sorted(source.glob(f"{folder}@*.png")):
            name = file.name[len(folder) + 1 : -4]
            if name.endswith(".m"):
                continue
            image = Image.open(file).convert("RGBA")
            if not visivel(image):
                continue
            size = (image.width // 2, image.height // 2)  # a foto sai no dobro
            image.resize(size, Image.LANCZOS).save(target / f"{name}.webp", quality=80, method=5)
            kept.add(f"{name}.webp")
            if name.startswith("luz-"):
                continue
            manifest[name] = tints[name]
            if tints[name] == "parte":
                alpha = Image.open(source / f"{folder}@{name}.m.png").convert("RGBA").getchannel("A").resize(size, Image.LANCZOS)
                mask = Image.new("RGBA", size, (255, 255, 255, 0))
                mask.putalpha(alpha)
                mask.save(target / f"{name}.m.webp", quality=70, method=4)
                kept.add(f"{name}.m.webp")
        for file in target.glob("*.webp"):
            if file.name not in kept and not file.name.startswith("figura-"):
                file.unlink()
        old = json.loads((ARTE / f"{folder}.json").read_text())
        manifest |= {name: tint for name, tint in old.items() if name.startswith("figura-")}
        (ARTE / f"{folder}.json").write_text(json.dumps(dict(sorted(manifest.items())), indent=2) + "\n")


def figuras(source):
    """Cada personagem é uma imagem só. No Guardião, uma máscara por cor: quanto daquele ponto muda quando a cor muda."""
    for file in sorted(source.glob("*@*.png")):
        pose, name, *part = file.stem.split("@")
        if part:
            continue
        base, _, body = name.partition("-")
        folder = pose + ("-f" if body == "f" else "")
        image = Image.open(file).convert("RGBA")
        size = (image.width // 2, image.height // 2)  # a foto sai no dobro
        image.resize(size, Image.LANCZOS).save(ARTE / folder / f"figura-{base}.webp", quality=88, method=6)
        light = np.asarray(image, np.float32)
        dyes = sorted(source.glob(f"{pose}@{name}@*.png"))
        for dye in dyes:
            dark = np.asarray(Image.open(dye).convert("RGBA"), np.float32)
            # 0 = a cor não entra; 1 = entra inteira. Brilho e contorno não mudam, e ficam de fora sozinhos.
            share = 1 - (dark[..., :3].sum(2) + 1) / (light[..., :3].sum(2) + 1)
            alpha = Image.fromarray((np.clip(share, 0, 1) * light[..., 3]).astype(np.uint8)).resize(size, Image.LANCZOS)
            mask = Image.new("RGBA", size, (255, 255, 255, 0))
            mask.putalpha(alpha)
            mask.save(ARTE / folder / f"figura-{base}.{dye.stem.split('@')[2]}.webp", quality=70, method=6)
        manifest = json.loads((ARTE / f"{folder}.json").read_text())
        manifest[f"figura-{base}"] = "partes" if dyes else "nada"
        (ARTE / f"{folder}.json").write_text(json.dumps(dict(sorted(manifest.items())), indent=2) + "\n")


PASSO = {"POSITION": 8, "NORMAL": 8, "_FEM": 48, "_NFEM": 8, "COLOR_0": 4, "_ACABAMENTO": 12, "WEIGHTS_0": 17}


def aparar(data):
    """Tira a precisão que não se vê e põe os pontos na ordem de uso: o arquivo comprimido cai à metade."""
    size = struct.unpack_from("<I", data, 12)[0]
    gltf, start = json.loads(data[20 : 20 + size]), 28 + size
    blob = bytearray(data[start:])

    def array(index):
        a = gltf["accessors"][index]
        view = gltf["bufferViews"][a["bufferView"]]
        kind = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32}[a["componentType"]]
        return np.frombuffer(blob, kind, view["byteLength"] // np.dtype(kind).itemsize, view["byteOffset"]).reshape(a["count"], -1), view["byteOffset"]

    for primitive in gltf["meshes"][0]["primitives"]:
        faces, at = array(primitive["indices"])
        order, first = np.unique(faces, return_index=True)
        rank = order[np.argsort(first)]
        back = np.empty(rank.max() + 1, np.int64)
        back[rank] = np.arange(len(rank))
        new = back[faces[:, 0]].astype(faces.dtype).tobytes()
        blob[at : at + len(new)] = new
        for name, index in primitive["attributes"].items():
            values, at = array(index)
            out = values.astype(np.int32)
            step = PASSO.get(name)
            if step:
                top = np.iinfo(values.dtype).max
                out = np.clip(np.round(out / step) * step, -top if values.dtype.kind == "i" else 0, top)
                if name == "WEIGHTS_0":
                    out[:, 0] += 255 - out.sum(1)  # os quatro somam sempre um inteiro
            rows = out.astype(values.dtype)
            ordered = np.concatenate([rows[rank], rows[np.setdiff1d(np.arange(len(rows)), rank)]]).tobytes()
            blob[at : at + len(ordered)] = ordered
    return data[:start] + bytes(blob)


def modelos(source):
    shutil.copy(source / "esqueleto.json", MODELOS / "esqueleto.json")
    for file in sorted(source.glob("*.glb")):
        (MODELOS / f"{file.stem}.bin").write_bytes(gzip.compress(aparar(file.read_bytes()), 9, mtime=0))


def imagem(source, target, width=None, quality=84):
    image = Image.open(source)
    if width and width < image.width:
        image = image.resize((width, round(image.height * width / image.width)), Image.LANCZOS)
    image.save(target, quality=quality, method=6)


if __name__ == "__main__":
    mode, *args = sys.argv[1:]
    if mode == "personagem":
        personagem(Path(args[0]), args[1:])
    elif mode == "figuras":
        figuras(Path(args[0]))
    elif mode == "modelos":
        modelos(Path(args[0]))
    else:
        imagem(args[0], args[1], *(int(value) for value in args[2:]))
