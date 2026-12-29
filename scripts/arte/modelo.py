"""As peças do personagem como modelos 3D (ADR-104), para o app girar o boneco de verdade.

Uso: python scripts/arte/modelo.py <pasta> [pecas|skins|base] [nomes…]
Sai um `.glb` por camada, com os mesmos nomes das imagens de `pe`, sem textura: só malha e cor. O que
muda de cor leva `tinge` no material. A malha é a mesma da foto, com menos divisões (`LEVE`).
"""

import json
import struct
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import base  # noqa: E402

base.LIGHT = True
import figura  # noqa: E402
import personagem as P  # noqa: E402
from base import *  # noqa: E402,F403


TOM = 1.6  # o maior tom dos degradês do rosto: o glTF só guarda de 0 a 1


def linear(node, name):
    return [round(float(v), 4) for v in node.inputs[name].default_value]


def describe(material):
    """O material do Blender na língua do glTF."""
    node = next(n for n in material.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    out = {
        "pbrMetallicRoughness": {
            "baseColorFactor": linear(node, "Base Color"),
            "metallicFactor": round(node.inputs["Metallic"].default_value, 3),
            "roughnessFactor": round(node.inputs["Roughness"].default_value, 3),
        },
        "extras": {},
        "doubleSided": True,
    }
    alpha = node.inputs["Alpha"].default_value
    if alpha < 0.99:
        out["pbrMetallicRoughness"]["baseColorFactor"][3] = round(alpha, 3)
        out["alphaMode"] = "BLEND"
    extensions = {}
    coat = node.inputs["Coat Weight"].default_value
    if coat:
        extensions["KHR_materials_clearcoat"] = {"clearcoatFactor": round(coat, 3), "clearcoatRoughnessFactor": 0.05}
    glow = node.inputs["Emission Strength"].default_value
    if glow:
        color = linear(node, "Emission Color")[:3]
        out["emissiveFactor"] = color
        extensions["KHR_materials_emissive_strength"] = {"emissiveStrength": round(glow, 2)}
    if extensions:
        out["extensions"] = extensions
    if material.get("tinge"):
        out["extras"]["tinge"] = 1
    if material.name.startswith("xadrez"):
        out["extras"]["xadrez"] = 1
        out["pbrMetallicRoughness"]["baseColorFactor"] = [0.81, 0.81, 0.81, 1]
    return out


def corners(obj, graph):
    """Triângulos já com os modificadores: posição e normal de cada canto, por material."""
    ready = obj.evaluated_get(graph)
    mesh = ready.to_mesh()
    if not mesh or not mesh.polygons:
        ready.to_mesh_clear()
        return
    mesh.calc_loop_triangles()
    count = len(mesh.loop_triangles)
    loops = np.empty(count * 3, np.int64)
    mesh.loop_triangles.foreach_get("loops", loops)
    slots = np.empty(count, np.int64)
    mesh.loop_triangles.foreach_get("material_index", slots)
    verts = np.empty(len(mesh.loops), np.int64)
    mesh.loops.foreach_get("vertex_index", verts)
    spots = np.empty(len(mesh.vertices) * 3)
    mesh.vertices.foreach_get("co", spots)
    normals = np.empty(len(mesh.loops) * 3)
    mesh.corner_normals.foreach_get("vector", normals)
    world = np.array(obj.matrix_world)
    spots = spots.reshape(-1, 3) @ world[:3, :3].T + world[:3, 3]
    turn = np.linalg.inv(world[:3, :3])  # normais giram com a inversa transposta
    normals = normals.reshape(-1, 3) @ turn
    normals /= np.maximum(np.linalg.norm(normals, axis=1, keepdims=True), 1e-9)
    tones = np.ones((len(mesh.vertices), 4), np.float32)
    layer = mesh.color_attributes.get("cor")
    if layer:
        flat = np.empty(len(mesh.vertices) * 4, np.float32)
        layer.data.foreach_get("color", flat)
        tones = flat.reshape(-1, 4)
    flip = np.linalg.det(world[:3, :3]) < 0
    tri = loops.reshape(-1, 3)
    if flip:
        tri = tri[:, ::-1]
    materials = [m for m in mesh.materials] or [None]
    for slot in np.unique(slots):
        pick = tri[slots == slot].reshape(-1)
        yield materials[min(slot, len(materials) - 1)], spots[verts[pick]], normals[pick], tones[verts[pick]][:, :3]
    ready.to_mesh_clear()


def write(path, objs):
    graph = bpy.context.evaluated_depsgraph_get()
    groups = {}
    for obj in objs:
        for material, spots, normals, tones in corners(obj, graph):
            if material:
                pair = groups.setdefault(material.name, (material, [], [], []))
                pair[1].append(spots)
                pair[2].append(normals)
                pair[3].append(tones)
    if not groups:
        return 0
    every = np.concatenate([p for _, spots, _, _ in groups.values() for p in spots])
    # Do Blender (z para cima) para o glTF (y para cima).
    to_y = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1)  # noqa: E731
    low, high = to_y(every).min(0), to_y(every).max(0)
    center, scale = (low + high) / 2, float(max((high - low).max() / 2, 1e-6))
    blob, views, accessors, primitives, materials = b"", [], [], [], []

    def view(data, target, stride=None):
        nonlocal blob
        blob += b"\0" * (-len(blob) % 4)
        entry = {"buffer": 0, "byteOffset": len(blob), "byteLength": len(data), "target": target}
        if stride:
            entry["byteStride"] = stride
        views.append(entry)
        blob += data
        return len(views) - 1

    triangles = 0
    for material, spots, normals, tones in groups.values():
        p = np.round((to_y(np.concatenate(spots)) - center) / scale * 32767).astype(np.int16)
        n = np.round(to_y(np.concatenate(normals)) * 127).astype(np.int8)
        c = np.round(np.clip(np.concatenate(tones) / TOM, 0, 1) * 255).astype(np.int16)  # degradês do rosto
        joined = np.concatenate([p, n.astype(np.int16), c], 1)
        unique, index = np.unique(joined, axis=0, return_inverse=True)
        index = index.reshape(-1, 3)
        same = (index[:, 0] == index[:, 1]) | (index[:, 1] == index[:, 2]) | (index[:, 0] == index[:, 2])
        index = index[~same]
        if not len(index):
            continue
        triangles += len(index)
        size = len(unique)
        spots4 = np.zeros((size, 4), np.int16)
        spots4[:, :3] = unique[:, :3]
        normals4 = np.zeros((size, 4), np.int8)
        normals4[:, :3] = unique[:, 3:6]
        small = size < 65536
        kind, code = (np.uint16, 5123) if small else (np.uint32, 5125)
        first = len(accessors)
        accessors += [
            {"bufferView": view(spots4.tobytes(), 34962, 8), "componentType": 5122, "normalized": True, "count": size, "type": "VEC3", "min": unique[:, :3].min(0).tolist(), "max": unique[:, :3].max(0).tolist()},
            {"bufferView": view(normals4.tobytes(), 34962, 4), "componentType": 5120, "normalized": True, "count": size, "type": "VEC3"},
            {"bufferView": view(index.astype(kind).tobytes(), 34963), "componentType": code, "count": index.size, "type": "SCALAR"},
        ]
        materials.append(describe(material))
        attributes = {"POSITION": first, "NORMAL": first + 1}
        if material.get("tons"):
            tones4 = np.full((size, 4), 255, np.uint8)
            tones4[:, :3] = unique[:, 6:9]
            attributes["COLOR_0"] = len(accessors)
            accessors.append({"bufferView": view(tones4.tobytes(), 34962, 4), "componentType": 5121, "normalized": True, "count": size, "type": "VEC4"})
            factor = materials[-1]["pbrMetallicRoughness"]["baseColorFactor"]
            materials[-1]["pbrMetallicRoughness"]["baseColorFactor"] = [round(v * TOM, 4) for v in factor[:3]] + [1]
        primitives.append({"attributes": attributes, "indices": first + 2, "material": len(materials) - 1})
    used = sorted({"KHR_mesh_quantization", *(k for m in materials for k in m.get("extensions", {}))})
    blob += b"\0" * (-len(blob) % 4)
    gltf = {
        "asset": {"version": "2.0"},
        "extensionsUsed": used,
        "extensionsRequired": ["KHR_mesh_quantization"],
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": [{"mesh": 0, "translation": [round(float(v), 5) for v in center], "scale": [round(scale, 6)] * 3}],
        "meshes": [{"primitives": primitives}],
        "materials": materials,
        "accessors": accessors,
        "bufferViews": views,
        "buffers": [{"byteLength": len(blob)}],
    }
    text = json.dumps(gltf, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    path.write_bytes(
        struct.pack("<4sII", b"glTF", 2, 28 + len(text) + len(blob))
        + struct.pack("<I4s", len(text), b"JSON") + text
        + struct.pack("<I4s", len(blob), b"BIN\0") + blob
    )
    return triangles


def main(out, what, chosen):
    reset()
    P.LAYERS.clear()
    figura.AGORA = "pe"
    P.settle = lambda root, pose: root.place()  # de frente, sem giro: quem gira é o app
    if what == "base":
        P.doll("pe")
    elif what == "skins":
        from skins import SKINS

        P.skins_doll("pe", chosen or list(SKINS))
    else:
        P.pieces_doll("pe", chosen)
    bpy.context.view_layer.update()
    total = 0
    for name, objs in P.LAYERS.items():
        if not objs or name == "descarte" or (what != "base" and name in ("pele", "pescoco")):
            continue
        path = out / f"{name}.glb"
        count = write(path, objs)
        if count:
            total += path.stat().st_size
            print(f"MODELO {name} {count} {path.stat().st_size // 1024}KB", flush=True)
    print(f"TOTAL {what} {total // 1024}KB", flush=True)


if __name__ == "__main__":
    folder = Path(sys.argv[1])
    folder.mkdir(parents=True, exist_ok=True)
    main(folder, sys.argv[2] if len(sys.argv) > 2 else "base", sys.argv[3:])
