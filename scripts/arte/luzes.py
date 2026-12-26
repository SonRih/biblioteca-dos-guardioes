"""Luzes que piscam (ADR-095): cada conjunto de lâmpadas sai numa imagem só de luz.

A arte normal mostra as lâmpadas apagadas. `passadas` renderiza de novo só as acesas de cada conjunto,
escondidas pelo que estiver na frente, e põe o halo em volta. O site empilha as imagens e anima a
opacidade de cada uma: pisca sem vídeo e sem redesenhar nada.
"""

import math

import numpy as np

from base import *  # noqa: F403
from horizonte import flat

FESTA = ("#ff3b30", "#ffc83a", "#35d07f", "#3aa0ff", "#ff6ad5")


def darker(color, amount=0.45):
    value = color.lstrip("#")
    return "#" + "".join(f"{int(int(value[i : i + 2], 16) * amount):02x}" for i in (0, 2, 4))


def tag(obj, color, group, power=1.0):
    obj["luz"], obj["cor"], obj["forca"] = group, color, power
    return obj


def lampada(loc, radius, color, group):
    """Uma lâmpada apagada, que acende na passada do conjunto dela (1 ou 2)."""
    return tag(ball(loc, (radius, radius, radius * 1.25), mat(darker(color, 0.6), 0.12, coat=1, glow=0.25)), color, group)


def star_points(radius, inner=0.45, count=5):
    return [(math.sin(i * math.pi / count) * radius * (1 if i % 2 == 0 else inner), math.cos(i * math.pi / count) * radius * (1 if i % 2 == 0 else inner)) for i in range(count * 2)]


def estrela(loc, radius, group, color="#ffdf7a", rot=(0, 0, 0), depth=0.08):
    return tag(plate(star_points(radius), depth, mat("#f0b83a", 0.22, 0.9, coat=0.5, glow=0.35), loc, rot, radius * 0.06), color, group, 0.24)


def fio(points, material=None):
    """O fio do pisca-pisca."""
    return tube(points, 0.013, material or mat("#123a26", 0.6), bezier=False)


def blur(image, radius):
    """Três médias móveis: quase uma gaussiana, rápida em imagem grande."""
    radius = max(1, int(radius))
    for axis in (0, 1):
        for _ in range(3):
            pad = [(0, 0)] * image.ndim
            pad[axis] = (radius + 1, radius)
            total = np.cumsum(np.pad(image, pad), axis=axis, dtype=np.float64)
            size = 2 * radius + 1
            upper = np.take(total, range(size, total.shape[axis]), axis=axis)
            lower = np.take(total, range(0, total.shape[axis] - size), axis=axis)
            image = (upper - lower) / size
    return image


def bloom(path, reach=1.0):
    """Troca a imagem das lâmpadas pela luz delas: núcleo claro e halo na cor."""
    image = bpy.data.images.load(str(path))
    width, height = image.size
    pixels = np.empty(width * height * 4, dtype=np.float32)
    image.pixels.foreach_get(pixels)
    pixels = pixels.reshape(height, width, 4).astype(np.float64)
    core = pixels[..., :3] * pixels[..., 3:]
    unit = max(width / 480, height / 600) * reach
    light = core * 0.9 + blur(core, 1.6 * unit) * 1.5 + blur(core, 5 * unit) * 2.6 + blur(core, 15 * unit) * 3.2
    light += np.maximum(0, light.max(axis=-1, keepdims=True) - 1) * 0.5  # o miolo estoura para o branco
    alpha = np.clip(light.max(axis=-1, keepdims=True), 0, 1)
    color = np.clip(np.where(alpha > 1e-4, light / np.maximum(alpha, 1e-4), 0), 0, 1)
    result = np.concatenate([color, alpha], axis=-1).astype(np.float32)
    bpy.data.images.remove(image)
    saved = bpy.data.images.new("luz", width, height, alpha=True)
    saved.pixels.foreach_set(result.ravel())
    saved.filepath_raw, saved.file_format = str(path), "PNG"
    saved.save()
    bpy.data.images.remove(saved)


def passadas(path, shoot, only=None, reach=1.0):
    """Renderiza `<path>-1.png` e `<path>-2.png`. `shoot(caminho)` faz a foto com a câmera da cena.

    `only`: só as lâmpadas destes objetos; o resto do que estiver visível continua tapando.
    """
    shown = [o for o in bpy.data.objects if o.type in ("MESH", "CURVE") and not o.hide_render]
    bulbs = [o for o in (only if only is not None else shown) if o.get("luz")]
    if not bulbs:
        return
    state = [(o, o.is_holdout, o.visible_camera, o.hide_render) for o in shown]
    veils = [o for o in shown if any(m and m.name.startswith(("halo", "aurora")) for m in o.data.materials)]
    for group in (1, 2):
        lit = [o for o in bulbs if o["luz"] == group]
        if not lit:
            continue
        for o in shown:
            o.is_holdout = True
        for o in veils:
            o.hide_render = True
        kept = [(o, o.data.materials[0]) for o in lit]
        for o in lit:
            o.is_holdout, o.visible_camera = False, True
            o.data.materials[0] = flat(o["cor"], o["forca"])
        shoot(f"{path}-{group}.png")
        for o, material in kept:
            o.data.materials[0] = material
        for o, holdout, camera_ray, hidden in state:
            o.is_holdout, o.visible_camera, o.hide_render = holdout, camera_ray, hidden
        bloom(f"{path}-{group}.png", reach)
