"""Cenas com personagens montados (ADR-117): a sala da página inicial e a fogueira do banner Companheiro.

Uso: python scripts/arte/cenas.py <pasta> sala|banner|fundo
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import figura as F  # noqa: E402
import personagem as P  # noqa: E402
import amizade  # noqa: E402
import banners  # noqa: E402
import herois  # noqa: E402
import rosto  # noqa: E402
from base import *  # noqa: E402,F403

COR = dict(pele="#e8b896", pescoco="#e8b896", corpo="#e8b896", olhos="#2f8f9a", sobrancelha="#4a2a1c", barba="#4a2a1c", cabelo="#6b3a22")


def pinta(name, color):
    q = rgb(P.NEUTRAL)
    d = rgb(color)
    done = {}
    for o in P.LAYERS.get(name, []):
        for i, m in enumerate(o.data.materials):
            if m and m.get("tinge"):
                if m.name not in done:
                    k = m.copy()
                    done[m.name] = k
                    t = k.node_tree
                    n = next(n for n in t.nodes if n.type == "BSDF_PRINCIPLED")
                    s = n.inputs["Base Color"]
                    if s.is_linked:
                        mx = t.nodes.new("ShaderNodeMix")
                        mx.data_type = "RGBA"
                        mx.blend_type = "MULTIPLY"
                        mx.clamp_result = False
                        I = [x for x in mx.inputs if x.type == "RGBA"]
                        mx.inputs[0].default_value = 1
                        src = s.links[0].from_socket
                        t.links.new(src, I[0])
                        I[1].default_value = (*[d[j] / q[j] for j in range(3)], 1)
                        t.links.new(next(x for x in mx.outputs if x.type == "RGBA"), s)
                    else:
                        b = s.default_value
                        s.default_value = (*[b[j] / q[j] * d[j] for j in range(3)], 1)
                    e = n.inputs["Emission Color"]
                    b = e.default_value
                    e.default_value = (*[min(1, b[j] / q[j] * d[j]) for j in range(3)], 1)
                o.data.materials[i] = done[m.name]


def boneco(pose, vest, hair, cores, eyes="anime", mouth="aberta", hat=None, arma=None, barba=None, place=None):
    P.LAYERS.clear()
    F.AGORA = pose
    F._POSES.clear()
    with Group("b") as root:
        P.neck()
        with P.layer("pele"):
            P.head()
            P.fists(P.tint(0.5), pose)
        with P.layer("olhos"):
            rosto.eyes(P, eyes)
        with P.layer("sobrancelha"):
            rosto.brows(P, "arco")
        with P.layer("boca"):
            rosto.mouth(P, mouth)
        P.hair(hair)
        if barba:
            with P.layer("barba"):
                P.beard(barba)
        if hat:
            for n in [n for n in P.LAYERS if n.endswith("-volume") or (hat in ("elmo", "mago") and n.endswith("-mechas"))]:
                for o in P.LAYERS.pop(n):
                    bpy.data.objects.remove(o)
            with P.layer("chapeu"):
                P.headwear(hat, pose)
        with P.layer("roupa"):
            g = vest(pose)
        if g:
            with P.layer("luva"):
                P.fists(g, pose, 1.12)
        if arma:
            with P.layer("frente"):
                P.weapon(arma)
        if pose in ("esq", "dir"):
            o = -1 if pose == "esq" else 1
            with P.layer("controle"):
                P.controller(Vector(P.hands(pose)[o][1]) + Vector((-o * 0.14, -0.12, 0.05)), cores.get("controle", "#e9e6df"), (28, o * 10, 0))
    if place:
        root.place(*place)
    else:
        P.settle(root, pose)
    for n in P.LAYERS:
        s = n.split("-")[0]
        c = cores.get(s) or COR.get(s)
        if c:
            pinta(n, c)


def sala():
    P.reset()
    f = amizade.friend
    amizade.friend = lambda *a, **k: None
    amizade.room(4)
    amizade.lights(4)
    amizade.friend = f
    boneco("esq", lambda p: P.outfit("moletom", p), "curto", dict(roupa="#e08a24", cabelo="#3a2418", olhos="#7a4a24"), hat="fone")
    boneco(
        "dir",
        lambda p: P.outfit("moletom", p),
        "longo",
        dict(roupa="#1f8a6a", pele="#f3cdb4", pescoco="#f3cdb4", cabelo="#b4552a", olhos="#3f9a5a", controle="#2b2b33"),
        eyes="cilios",
        mouth="sorriso",
    )
    camera((0.3, -13.5, 3.1), (0.3, 0, 1.86), 39)
    render(str(OUT / "parceria.png"), 1600, 608, 64, 0.42, transparent=False)


K = dict(
    cavaleiro=("cavaleiro", "bagunca", dict(roupa="#a8321f", chapeu="#a8321f", pele="#b87a50", pescoco="#b87a50", frente="#a8321f"), "elmo", None),
    arqueira=("arqueiro", "tranca", dict(roupa="#3f7a34", chapeu="#3f7a34", cabelo="#c4602a", olhos="#3f9a5a"), "capuz", None),
    mago=("mago", "longo", dict(roupa="#6a3a9a", chapeu="#6a3a9a", cabelo="#e6e2da", barba="#e6e2da", sobrancelha="#cfcac0"), "mago", "longa"),
    samurai=("samurai", "samurai", dict(roupa="#a8281f", chapeu="#a8281f", cabelo="#1d1a22"), "kabuto", None),
)


def fogo(fundo):
    P.reset()

    def g(make, loc, turn, size):
        k, h, c, hat, b = K[{herois.cavaleiro: "cavaleiro", herois.arqueira: "arqueira", herois.mago: "mago", herois.samurai: "samurai"}[make]]
        boneco("pe", lambda p: P.outfit(k, p), h, c, hat=hat, arma=k, barba=b, mouth="sorriso", place=(loc, turn, size * 1.02))

    banners.gather = g
    banners.companheiro()
    if fundo:
        bpy.context.scene.camera.data.shift_y = 0.035
        render(str(OUT / "fundo-companheiro.png"), 2000, 1250, 40, 0.24, False, "#5a5668")
    else:
        render(str(OUT / "banner-companheiro.png"), 2400, 600, 48, 0.24, False, "#5a5668")


if __name__ == "__main__":
    OUT = Path(sys.argv[1])
    {"sala": sala, "banner": lambda: fogo(False), "fundo": lambda: fogo(True)}[sys.argv[2]]()
