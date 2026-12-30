"""python prototipos/quatro/leve.py <entrada.glb> <saída.glb> [lado] — a mesma malha com texturas menores, para celular."""

import io
import json
import struct
import sys

from PIL import Image

raw = open(sys.argv[1], "rb").read()
side = int(sys.argv[3]) if len(sys.argv) > 3 else 1024
size = struct.unpack("<I", raw[12:16])[0]
doc, blob = json.loads(raw[20 : 20 + size]), raw[28 + size :]
troca = {}
for im in doc["images"]:
    v = doc["bufferViews"][im["bufferView"]]
    pic = Image.open(io.BytesIO(blob[v.get("byteOffset", 0) : v.get("byteOffset", 0) + v["byteLength"]]))
    out = io.BytesIO()
    pic.resize((side, side), Image.LANCZOS).save(out, "WEBP", quality=84, method=5)
    im["mimeType"] = "image/webp"
    troca[im["bufferView"]] = out.getvalue()
novo = b""
for i, v in enumerate(doc["bufferViews"]):
    part = troca.get(i, blob[v.get("byteOffset", 0) : v.get("byteOffset", 0) + v["byteLength"]])
    novo += b"\0" * (-len(novo) % 4)
    v["byteOffset"], v["byteLength"] = len(novo), len(part)
    novo += part
novo += b"\0" * (-len(novo) % 4)
doc["buffers"][0]["byteLength"] = len(novo)
text = json.dumps(doc, separators=(",", ":")).encode()
text += b" " * (-len(text) % 4)
open(sys.argv[2], "wb").write(struct.pack("<III", 0x46546C67, 2, 28 + len(text) + len(novo)) + struct.pack("<II", len(text), 0x4E4F534A) + text + struct.pack("<II", len(novo), 0x004E4942) + novo)
