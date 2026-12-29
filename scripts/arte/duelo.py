"""Heróis e Vilões (ADR-120): seis personagens originais, de visual fechado, feitos para o esqueleto da ADR-118.

Mesma divisão de `skins.py`: roupa, o que vai nas mãos e a cabeça. Rosto, cabelo e corpo de cada um ficam no app
(`CLOSED_SKINS`). Nenhum lembra personagem conhecido: o que há de comum com o anime é o traço.
"""

import math

import numpy as np

import figura as F
import moldes as M
from armadura import armadura, chapa, cano, marca, raio_do_corpo, tintas, tronco_em
from base import *  # noqa: F403
from figura import nova
from herois import GOLD, STEEL

HEROIS = ("mareante", "relampago", "alvorada")
VILOES = ("carmesim", "veu", "vazio")
KINDS = (*HEROIS, *VILOES)


def faixa(points, wide, material, osso=None, thick=0.012, turn=None):
    """Tira de pano solta: um caminho com largura."""
    p = [np.array(v, float) for v in points]
    verts = []
    for i, at in enumerate(p):
        way = p[min(i + 1, len(p) - 1)] - p[max(i - 1, 0)]
        side = np.cross(way, turn if turn is not None else (0, 1, 0))
        side /= np.linalg.norm(side) + 1e-9
        w = wide * (1 - 0.35 * i / (len(p) - 1)) / 2
        verts += [at - side * w, at + side * w]
    faces = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(p) - 1)]
    return marca(F.mesh(verts, faces, material, "faixa", sub=1, thick=thick), "", osso)


def gola_alta(cloth, trim, high=0.17, flare=0.075, open_=42, osso="spine01"):
    b = F.pose()
    top, meio = b.j["neck01"][2], float((b.j["neck01"][1] + b.j["neck03"][1]) / 2)

    def ponto(u, v):
        a = math.radians(open_ + (360 - 2 * open_) * u)
        r = 0.135 + flare * v**1.4
        up = high * (0.72 + 0.28 * abs(math.cos(a / 2)))
        return np.array([math.sin(a) * r, meio - math.cos(a) * r, top - 0.055 + up * v]), np.array([math.sin(a), -math.cos(a), 0.1])

    chapa(ponto, cloth, trim, "", osso, 30, 7, 0.012, 0.002, 0.0055)


def manto(cloth, trim, low, front=30, flare=0.12, torn=0.0, seed=1.0):
    """Saia do casaco: aberta na frente, com pregas e barra rasgada quando pedida."""
    top = M.height(0.90)
    hem = (lambda a: -torn * abs(math.sin(a * 5.5 + seed) * math.sin(a * 13 + seed * 2)) * 1.6) if torn else None
    return marca(F.wrap([(top, 0.036), (M.height(0.74), 0.060), (low, 0.09 + flare)], cloth, mask="quadril", opening=math.radians(front), fold=0.042, count=8, seed=seed, trim=trim, thick=0.012, hem=hem), "")


def ataduras(tag, material, t0=0.18, t1=0.98, count=6):
    b = F.pose()
    a, c = b.j[f"lowerarm01.{tag}"], b.j[f"wrist.{tag}"]
    mask = (b.fore > 0.4) & (np.sign(b.rest[:, 0]) == (1 if tag == "L" else -1))
    r = raio_do_corpo(b, mask, a, c, (0, -1, 0.4), 0.008)
    for k in range(count):
        s0 = t0 + (t1 - t0) * k / count
        chapa(cano(a, c, (0, -1, 0.4), r, 0, 359, s0, s0 + (t1 - t0) / count * 1.14, bico=0.03 * (-1) ** k), material, None, "", f"lowerarm01.{tag}", 24, 3, 0.008, 0.004)


def outfit(P, kind, pose):
    c, dark = P.tint(0.72), mat("#17171f", 0.62)
    gold, steel = mat(GOLD, 0.24, 1), mat(STEEL, 0.24, 1)
    b, gloves = F.pose(), None
    if kind == "mareante":  # espadachim da maré: túnica curta cruzada, calça larga e ondas na barra
        white, navy, foam = mat("#eef3f8", 0.8), mat("#16223d", 0.75), mat("#bfeaff", 0.35, glow=0.5)
        M.torso(c, None, None, pose, 0.0)
        M.trousers(navy, mat("#e9eef5", 0.55), pose)
        calca = [(M.height(0.80), 0.030), (M.height(0.52), 0.085), (M.height(0.30), 0.125)]
        for side in (-1, 1):  # calça larga, uma perna de cada vez
            hip, knee = b.j[f"upperleg01.{'L' if side > 0 else 'R'}"], b.j[f"lowerleg01.{'L' if side > 0 else 'R'}"]
            mid = (hip + knee) / 2
            marca(F.wrap([(M.height(0.66), 0.035), (knee[2], 0.075), (knee[2] - 0.28, 0.105)], navy, mask=f"perna{side}", center=(float(mid[0] + side * 0.01), float(mid[1])), fold=0.030, count=6, seed=side, trim=foam, thick=0.010), "")
        marca(F.wrap([(calca[0][0] + 0.03, 0.030), (M.height(0.62), 0.075)], c, mask="quadril", opening=math.radians(16), fold=0.018, count=9, seed=2, trim=foam, thick=0.012), "")
        for s in (-1, 1):  # as duas abas do peito, cruzadas
            chapa(tronco_em(b, *((-14, 96) if s > 0 else (-96, 14)), lambda u: M.height(0.80), lambda u, s=s: M.height(1.44) - 0.36 * max(0, (0.42 - (u if s > 0 else 1 - u))) - 0.05 * u * (1 - u), 0.026 + 0.012 * (s > 0), 0.012), c, foam, "", None, 24, 14, 0.010, 0.0, 0.0075)
        chapa(tronco_em(b, 90, 270, lambda u: M.height(0.80), lambda u: M.height(1.45), 0.026, 0.004), c, foam, "", None, 26, 12, 0.010, 0.0, 0.006)
        gola_alta(white, foam, 0.09, 0.03, 30)
        M.belt("#0f1830", GOLD, 0.82)
        faixa([F.on_body(M.height(0.84), 0.16, 0.07), F.on_body(M.height(0.70), 0.20, 0.12), F.on_body(M.height(0.52), 0.19, 0.15), F.on_body(M.height(0.40), 0.23, 0.17)], 0.10, white)
        M.sleeves(white, pose, 0.12)
        for tag, s in (("L", 1), ("R", -1)):  # mangas largas até o cotovelo
            o, e, w = (b.j[f"{n}.{tag}"] for n in ("upperarm01", "lowerarm01", "wrist"))
            mask = (b.arm > 0.6) & (b.fore < 0.4) & (np.sign(b.rest[:, 0]) == s)
            r = raio_do_corpo(b, mask, o, e, (0, -1, 0.3), 0.03)
            chapa(cano(o, e, (0, -1, 0.3), lambda t, a, r=r: r(min(max(t, 0.05), 0.8), a) + 0.012 + 0.055 * max(0, t) ** 2, 0, 359, -0.10, 0.98), c, foam, "", f"upperarm02.{tag}", 26, 8, 0.010, 0.0, 0.0085)
            ataduras(tag, mat("#e8edf4", 0.8))
        gloves = mat("#1b2743", 0.6)
    elif kind == "relampago":  # lutador: colete aberto de gola alta, braços enfaixados, calça presa na bota
        band, bolt = mat("#efe9dc", 0.85), mat("#7fe9ff", 0.2, glow=3)
        M.trousers(mat("#23232d", 0.8), mat("#15151b", 0.45, coat=0.3), pose)
        for side in (-1, 1):
            hip, knee = b.j[f"upperleg01.{'L' if side > 0 else 'R'}"], b.j[f"lowerleg01.{'L' if side > 0 else 'R'}"]
            mid = (hip + knee) / 2
            marca(F.wrap([(M.height(0.68), 0.030), (knee[2] + 0.06, 0.085), (knee[2] - 0.12, 0.070), (knee[2] - 0.19, 0.020)], mat("#2b2b38", 0.85), mask=f"perna{side}", center=(float(mid[0] + side * 0.01), float(mid[1])), fold=0.026, count=7, seed=side * 2, thick=0.010), "")
        for k in range(5):  # faixas na cintura
            z = M.height(0.80) + 0.040 * k
            marca(F.wrap([(z + 0.022, 0.012), (z - 0.022, 0.013 + 0.003 * (k % 2))], band, mask="tronco", thick=0.008), "")
        for s in (-1, 1):
            a = (24, 180) if s > 0 else (180, 336)
            chapa(tronco_em(b, *a, lambda u: M.height(0.86) - 0.03 * math.sin(math.pi * u), lambda u, s=s: M.height(1.47) - 0.17 * max(0, 1 - 7 * (u if s > 0 else 1 - u)), 0.030, 0.006), c, bolt, "", None, 34, 16, 0.013, 0.004, 0.0065)
            pts = [F.on_body(M.height(z), s * x, 0.055, mask="tronco") for x, z in ((0.20, 1.36), (0.13, 1.24), (0.21, 1.18), (0.12, 1.02))]
            marca(F.cord(pts, 0.008, bolt), "", "spine02")
        gola_alta(c, bolt, 0.19, 0.085, 46)
        M.belt("#101014", STEEL, 0.79)
        faixa([F.on_body(M.height(0.80), -0.14, 0.07), F.on_body(M.height(0.62), -0.17, 0.13), F.on_body(M.height(0.46), -0.15, 0.16), F.on_body(M.height(0.30), -0.20, 0.19)], 0.085, c)
        for tag in "LR":
            ataduras(tag, band, 0.0, 0.98, 8)
            o, e = b.j[f"upperarm01.{tag}"], b.j[f"lowerarm01.{tag}"]
            s = 1 if tag == "L" else -1
            mask = (b.arm > 0.6) & (b.fore < 0.4) & (np.sign(b.rest[:, 0]) == s)
            r = raio_do_corpo(b, mask, o, e, (0, -1, 0.3), 0.010)
            chapa(cano(o, e, (0, -1, 0.3), r, 0, 359, 0.52, 0.64), mat("#101014", 0.5), bolt, "", f"upperarm02.{tag}", 24, 3, 0.012, 0.003, 0.005)
        gloves = mat("#15151b", 0.5)
    elif kind == "alvorada":  # armadura clara com ouro e capa
        t = tintas(P)
        t["aco"], t["escuro"] = mat("#f1f3f8", 0.22, 0.72, coat=0.5), mat("#b8923f", 0.28, 1)
        t["pedra"] = mat("#ffe58a", 0.08, glow=3)
        t["malha"] = mat("#2a2d3c", 0.75)
        armadura(P, t)
        gloves = mat("#2a2d3c", 0.55)
    elif kind == "carmesim":  # espadachim exilado: casaco longo rasgado, forro vermelho e cintos
        red, coal = P.tint(0.7), mat("#131218", 0.58)
        M.torso(mat("#1f1d26", 0.75), None, None, pose, 0.0)
        M.trousers(mat("#1b1a22", 0.7), mat("#0f0e13", 0.35, coat=0.5), pose)
        manto(coal, red, M.height(0.16), 26, 0.13, 0.10, 1.3)
        manto(red, None, M.height(0.20), 34, 0.09, 0.06, 2.1)
        for s in (-1, 1):
            a = (20, 180) if s > 0 else (180, 340)
            chapa(tronco_em(b, *a, lambda u: M.height(0.80), lambda u, s=s: M.height(1.49) - 0.30 * max(0, 1 - 4.2 * (u if s > 0 else 1 - u)) ** 1.2, 0.034, 0.010), coal, red, "", None, 34, 18, 0.013, 0.002, 0.0075)
            for k in range(3):
                p = F.on_body(M.height(1.18 - 0.12 * k), s * 0.115, 0.062, mask="tronco")
                marca(nova(ball(p, (0.016, 0.010, 0.016), steel)), "", "spine03")
        gola_alta(coal, red, 0.22, 0.12, 50)
        for z, tilt in ((0.80, 0.0), (0.90, 0.05)):  # cintos cruzados
            marca(F.wrap([(M.height(z) + 0.018, 0.052), (M.height(z) - 0.022, 0.054)], mat("#3a1519", 0.45, coat=0.4), mask="quadril", thick=0.012), "")
            marca(nova(box(F.on_body(M.height(z) + tilt, 0.05 - tilt, 0.075), (0.065, 0.02, 0.055), steel, bevel=0.008)), "", "root")
        M.sleeves(coal, pose, 0.15)
        for tag, s in (("L", 1), ("R", -1)):
            e, w = b.j[f"lowerarm01.{tag}"], b.j[f"wrist.{tag}"]
            mask = (b.fore > 0.55) & (np.sign(b.rest[:, 0]) == s)
            r = raio_do_corpo(b, mask, e, w, (0, -1, 0.4), 0.034)
            chapa(cano(e, w, (0, -1, 0.4), lambda t, a, r=r: r(min(t, 0.9), a) + 0.03 * max(0, t - 0.55) / 0.4, 0, 359, 0.55, 0.96), coal, red, "", f"lowerarm01.{tag}", 26, 4, 0.012, 0.004, 0.0075)
            o = b.j[f"upperarm01.{tag}"]
            for k in range(3):  # ombro em lâminas de couro
                fora = np.array([s * 1.0, -0.1, 0.55])
                chapa(cano(o, e, fora, lambda t, a, k=k: 0.142 + 0.012 * k + 0.02 * max(0, t), -88, 88, -0.22 + 0.13 * k, 0.05 + 0.13 * k), mat("#1c1a22", 0.4, coat=0.4), red, "", f"upperarm01.{tag}", 18, 5, 0.010, 0.004, 0.0055)
        gloves = mat("#0f0e13", 0.4, coat=0.3)
    elif kind == "veu":  # feiticeira: corpete em lâminas, saia aberta sobre a calça, gola em leque
        night, edge = mat("#15111f", 0.45, coat=0.35), mat("#b48cff", 0.2, glow=1.6)
        plum = P.tint(0.6)
        M.torso(night, None, None, pose, 0.0)
        M.trousers(mat("#1a1528", 0.55, coat=0.2), mat("#120e1b", 0.3, coat=0.6), pose)
        manto(plum, edge, M.height(0.06), 34, 0.20, 0.05, 0.4)
        manto(night, edge, M.height(0.34), 46, 0.14, 0.08, 2.6)
        for k in range(4):
            z = M.height(0.84) + 0.072 * k
            chapa(tronco_em(b, -96, 96, lambda u, z=z: z - 0.05 * (1 - abs(2 * u - 1)), lambda u, z=z: z + 0.088 - 0.05 * (1 - abs(2 * u - 1)), 0.020 + 0.004 * (3 - k)), plum if k % 2 else night, edge, "", None, 26, 5, 0.010, 0.003, 0.0045)
        for s in (-1, 1):
            chapa(tronco_em(b, *((4, 84) if s > 0 else (-84, -4)), lambda u, s=s: M.height(1.17) - 0.05 * (1 - (u if s > 0 else 1 - u)), lambda u, s=s: M.height(1.40) - 0.03 * (u if s > 0 else 1 - u), 0.030, 0.010), plum, edge, "", None, 18, 12, 0.012, 0.005, 0.0055)
        marca(nova(ball(F.on_body(M.height(1.20), 0, 0.055, mask="tronco"), (0.026, 0.016, 0.036), mat("#d6b8ff", 0.08, glow=3))), "", "spine02")
        gola_alta(plum, edge, 0.30, 0.20, 58)
        M.sleeves(night, pose, 0.12)
        for tag, s in (("L", 1), ("R", -1)):
            o, e, w = (b.j[f"{n}.{tag}"] for n in ("upperarm01", "lowerarm01", "wrist"))
            for k in range(3):  # espinhos no ombro
                a = o + np.array([s * (0.05 + 0.055 * k), 0.01, 0.10 - 0.02 * k])
                marca(nova(tube([tuple(a), tuple(a + [s * 0.05, 0.02, 0.12]), tuple(a + [s * (0.12 + 0.05 * k), 0.05, 0.26 - 0.05 * k])], [0.036, 0.022, 0.002], night)), "", f"upperarm01.{tag}")
            fora = np.array([s * 1.0, -0.1, 0.55])
            chapa(cano(o, e, fora, lambda t, a: 0.128 + 0.02 * max(0, t), -100, 100, -0.24, 0.24), plum, edge, "", f"upperarm01.{tag}", 20, 7, 0.011, 0.005, 0.0055)
            mask = (b.fore > 0.55) & (np.sign(b.rest[:, 0]) == s)
            r = raio_do_corpo(b, mask, e, w, (0, -1, 0.4), 0.02)
            chapa(cano(e, w, (0, -1, 0.4), lambda t, a, r=r: r(min(t, 0.9), a) + 0.085 * max(0, t - 0.4) ** 1.5, 0, 359, 0.36, 1.10), plum, edge, "", f"lowerarm01.{tag}", 26, 7, 0.010, 0.0, 0.0065)
        gloves = night
    elif kind == "vazio":  # general: placas de obsidiana rachadas, com luz por dentro
        fenda, borda = mat(P.NEUTRAL, 0.21, glow=3), P.tint(0.30, 0.9)
        fenda["tinge"] = 1
        t = {
            "aco": mat("#363848", 0.27, 0.70, coat=0.6), "escuro": mat("#20212c", 0.32, 0.7, coat=0.4), "ouro": borda,
            "esmalte": mat("#262536", 0.2, 0.6, coat=0.8), "pano": mat("#1a1724", 0.8), "malha": mat("#0c0c11", 0.7), "couro": mat("#0b0b0f", 0.5),
            "papel": fenda, "pedra": fenda, "livro": False, "espinhos": True,
        }
        armadura(P, t)
        gloves = t["aco"]
    return gloves


def hands(P):
    left, right = Vector(P.hands("pe")[-1][1]), Vector(P.hands("pe")[1][1])
    return left, right


def lamina(at, long, wide, material, edge, lean=-8, curve=-0.10, tip=0.12):
    """Lâmina com fio aceso: duas placas, uma dentro da outra."""
    def contorno(w, extra):
        n = 12
        up = [(-w / 2 + curve * (i / n) ** 2, long * i / n) for i in range(n)]
        down = [(w / 2 + curve * (i / n) ** 2, long * i / n) for i in range(n)]
        return [*up, (curve + w * 0.1, long + tip + extra), *down[::-1]]

    plate(contorno(wide, 0.0), 0.030, material, at, (0, lean, 0), 0.010)
    if edge:
        plate([(x + wide * 0.10, z) for x, z in contorno(wide * 1.34, 0.04)], 0.014, edge, at, (0, lean, 0), 0.003)


def weapon(P, kind):
    left, _ = hands(P)
    gold, steel, dark = mat(GOLD, 0.24, 1), mat("#dfe6f2", 0.18, 1), mat("#14131a", 0.5)
    grip = lambda a, b_, m, r=0.045: tube([left + Vector((0.03, 0, a)), left + Vector((-0.02, 0, b_))], r, m)  # noqa: E731
    if kind == "mareante":
        lamina(left + Vector((-0.02, 0, 0.18)), 1.50, 0.075, steel, mat("#6fd6ff", 0.2, glow=2.2), -8, -0.14)
        lathe([(0.02, -0.02), (0.13, -0.02), (0.13, 0.02), (0.02, 0.02)], gold, left + Vector((-0.02, 0, 0.17)), (0, -8, 0), subsurf=0)
        grip(-0.34, 0.16, P.tint(0.6))
    elif kind == "relampago":
        pass
    elif kind == "alvorada":
        lamina(left + Vector((0, 0, 0.24)), 1.62, 0.17, steel, mat("#ffdf7a", 0.2, glow=2.4), -8, 0.0, 0.18)
        box(left + Vector((0, 0, 0.20)), (0.56, 0.10, 0.09), gold, (0, -8, 0))
        for s in (-1, 1):
            tube([left + Vector((s * 0.24, 0, 0.22)), left + Vector((s * 0.36, 0, 0.32)), left + Vector((s * 0.33, 0, 0.46))], [0.045, 0.034, 0.006], gold)
        ball(left + Vector((0, -0.05, 0.21)), (0.05, 0.04, 0.05), mat("#fff0b0", 0.1, glow=3))
        grip(-0.26, 0.16, dark, 0.05)
        ball(left + Vector((0.03, 0, -0.32)), 0.075, gold)
    elif kind == "carmesim":
        lamina(left + Vector((-0.02, 0, 0.20)), 1.86, 0.088, mat("#1b1920", 0.22, 0.9), mat("#ff2f3c", 0.2, glow=2.8), -9, -0.24)
        lathe([(0.02, -0.02), (0.14, -0.02), (0.14, 0.02), (0.02, 0.02)], mat("#5a1218", 0.3, 0.9), left + Vector((-0.02, 0, 0.18)), (0, -9, 0), subsurf=0)
        grip(-0.46, 0.17, mat("#7a1620", 0.6))
    elif kind == "veu":  # cetro com lua partida
        glow_ = mat("#c9a6ff", 0.12, glow=3)
        tube([left + Vector((0.05, 0, -0.95)), left + Vector((0, 0, 0)), left + Vector((-0.05, 0, 1.20))], [0.02, 0.034, 0.028], dark)
        top = left + Vector((-0.06, 0, 1.52))
        for s in (-1, 1):
            tube([top + Vector((math.sin(a) * 0.33 * s, 0, -math.cos(a) * 0.33)) for a in (0.1, 0.6, 1.2, 1.8, 2.4, 2.8)], [0.02, 0.05, 0.062, 0.05, 0.03, 0.002], mat("#2a2238", 0.25, 0.8))
        ball(top, 0.10, glow_)
        for i in range(5):
            a = i * 2 * math.pi / 5
            ball(top + Vector((math.cos(a) * 0.20, 0, math.sin(a) * 0.20)), 0.024, glow_)
    elif kind == "vazio":  # montante de obsidiana, com a luz correndo no meio
        fenda = mat(P.NEUTRAL, 0.21, glow=3)
        fenda["tinge"] = 1
        obs = mat("#2c2d3b", 0.2, 0.75, coat=0.7)
        teeth = [(-0.13, 0), (-0.16, 0.3), (-0.12, 0.36), (-0.17, 0.72), (-0.13, 0.78), (-0.16, 1.2), (-0.10, 1.3), (0.0, 1.92), (0.12, 1.32), (0.17, 1.0), (0.12, 0.94), (0.17, 0.56), (0.12, 0.5), (0.15, 0)]
        at = left + Vector((0, 0, 0.26))
        plate(teeth, 0.045, obs, at, (0, -8, 0), 0.016)
        for y in (-0.032, 0.032):
            tube([at + Vector(p) for p in ((0.0, y, 0.10), (-0.03, y, 0.34), (0.0, y, 0.50), (-0.075, y, 0.78), (-0.06, y, 1.02), (-0.13, y, 1.26), (-0.17, y, 1.62))], [0.006, 0.020, 0.013, 0.022, 0.012, 0.016, 0.002], fenda, caps=False, bezier=False)
            for a, b_ in (((-0.03, 0.34), (0.055, 0.44)), ((-0.075, 0.78), (-0.17, 0.86)), ((-0.06, 1.02), (0.03, 1.12))):
                tube([at + Vector((a[0], y, a[1])), at + Vector((b_[0], y, b_[1]))], [0.012, 0.002], fenda, caps=False, bezier=False)
        tube([left + Vector((-0.36, 0, 0.36)), left + Vector((-0.18, 0, 0.20)), left + Vector((0, 0, 0.24)), left + Vector((0.18, 0, 0.20)), left + Vector((0.36, 0, 0.30))], [0.006, 0.05, 0.065, 0.05, 0.006], mat("#4b4d5c", 0.3, 0.95))
        grip(-0.40, 0.2, mat("#0b0b0f", 0.5), 0.05)


def headwear(P, kind, pose):
    """O que marca cada um na cabeça. O General usa elmo fechado."""
    if kind == "mareante":  # presilha de onda
        gem = mat("#8fdcff", 0.12, glow=1.6)
        for k, a in enumerate((74, 84, 94)):
            nova(tube([tuple(F.at_head(F.around(a + d, 0.70 + 0.07 * k + 0.05 * math.sin(d / 9), 0.115))) for d in (-14, -7, 0, 7, 14)], [0.004, 0.014, 0.018, 0.012, 0.003], gem, caps=False))
    elif kind == "relampago":  # faixa na testa, com as pontas soltas
        band = P.tint(0.7)
        F.veil(band, lambda a: 0.665, lambda a: 0.605, 179, 0.062)
        knot = F.at_head(F.around(178, 0.63, 0.08))
        for s in (-1, 1):
            faixa([knot, knot + [s * 0.10, 0.12, -0.03], knot + [s * 0.22, 0.20, -0.16], knot + [s * 0.26, 0.24, -0.36]], 0.075, band, turn=(0, 0, 1))
    elif kind == "alvorada":  # diadema com asas
        gold = mat(GOLD, 0.2, 1)
        F.strap([(a, 0.63 + 0.04 * math.cos(math.radians(a))) for a in range(-110, 111, 10)], 0.018, gold, 0.075)
        nova(ball(tuple(F.at_head(F.around(0, 0.675, 0.095))), (0.024, 0.016, 0.034), mat("#ffe58a", 0.08, glow=3)))
        for s in (-1, 1):
            for k in range(4):
                a = F.around(s * (70 + 5 * k), 0.60 - 0.02 * k, 0.09)
                nova(tube([tuple(F.at_head(a)), tuple(F.at_head(a + [s * 0.10, 0.10, 0.10 - 0.05 * k])), tuple(F.at_head(a + [s * (0.17 - 0.02 * k), 0.30 - 0.03 * k, 0.26 - 0.10 * k]))], [0.024, 0.030, 0.003], gold, caps=False))
    elif kind == "carmesim":  # brinco de aro e uma mecha presa por fio vermelho
        red = mat("#ff3a46", 0.25, glow=1.2)
        ear = F.at_head((0.392, 0.0, 0.285))
        nova(tube([tuple(ear + np.array([0.004, 0.030 * math.cos(q), -0.034 + 0.034 * math.sin(q)])) for q in np.linspace(0, 6.28, 13)], 0.005, mat(STEEL, 0.2, 1), caps=False))
        nova(plate([(-0.012, 0), (0.012, 0), (0.0, -0.11)], 0.006, red, tuple(ear + np.array([0.006, 0, -0.06])), (0, 0, 80), 0.001))
    elif kind == "veu":  # coroa de espinhos altos
        night, glow_ = mat("#2a2238", 0.22, 0.85), mat("#c9a6ff", 0.12, glow=3)
        F.strap([(a, 0.70) for a in range(-120, 121, 10)], 0.020, night, 0.085)
        for k, (a, h) in enumerate(((0, 0.42), (-26, 0.32), (26, 0.32), (-52, 0.24), (52, 0.24), (-80, 0.17), (80, 0.17))):
            p = F.around(a, 0.71, 0.085)
            q = math.radians(a)
            nova(tube([tuple(F.at_head(p)), tuple(F.at_head(p + [math.sin(q) * 0.05, -math.cos(q) * 0.05, h * 0.5])), tuple(F.at_head(p + [math.sin(q) * 0.02, 0.02, h]))], [0.026, 0.018, 0.002], night, caps=False))
            if abs(a) < 30:
                nova(ball(tuple(F.at_head(p + [math.sin(q) * 0.035, -math.cos(q) * 0.035, 0.03])), (0.014, 0.010, 0.020), glow_))
    elif kind == "vazio":  # elmo fechado: uma fenda de luz e chifres que viram para trás
        obs, fio = mat("#363848", 0.25, 0.70, coat=0.6), P.tint(0.30, 0.9)
        fenda = mat(P.NEUTRAL, 0.21, glow=3.4)
        fenda["tinge"] = 1

        def casco(u, v):
            a, t = 360 * u, 0.02 + 0.97 * v
            p = F.around(a, max(t, 0.06), 0.050 + 0.018 * max(0, math.cos(math.radians(a))))
            return F.at_head((p[0], p[1], t)), np.array([math.sin(math.radians(a)), -math.cos(math.radians(a)), 0.2])

        marca(chapa_simples(casco, obs, 48, 26), "")
        for s in (-1, 1):  # viseira em duas placas, com a fenda entre elas
            chapa(lambda u, v, s=s: (F.at_head(F.around(s * (3 + 74 * u), 0.43 + (0.30 - 0.14 * u) * v + 0.03 * u, 0.078 + 0.03 * (1 - u))), np.array([s * math.sin(math.radians(74 * u)), -math.cos(math.radians(74 * u)), 0.25])), obs, fio, "", None, 16, 7, 0.012, 0.006, 0.0055)
            chapa(lambda u, v, s=s: (F.at_head(F.around(s * (3 + 74 * u), 0.0 + (0.335 + 0.07 * u) * v + 0.05 * u * (1 - v), 0.082 + 0.05 * (1 - u) * (1 - 0.4 * v))), np.array([s * math.sin(math.radians(74 * u)), -math.cos(math.radians(74 * u)), 0.0])), obs, fio, "", None, 16, 9, 0.012, 0.006, 0.0055)
            nova(tube([tuple(F.at_head(F.around(s * a, 0.375 + 0.0011 * a, 0.066))) for a in (6, 16, 28, 40, 52)], [0.004, 0.020, 0.024, 0.018, 0.003], fenda, caps=False))
            p = F.around(s * 62, 0.80, 0.05)
            nova(tube([tuple(F.at_head(p)), tuple(F.at_head(p + [s * 0.20, -0.02, 0.10])), tuple(F.at_head(p + [s * 0.34, 0.14, 0.28])), tuple(F.at_head(p + [s * 0.28, 0.34, 0.56]))], [0.075, 0.066, 0.042, 0.003], obs, caps=False))
            p = F.around(s * 84, 0.62, 0.05)
            nova(tube([tuple(F.at_head(p)), tuple(F.at_head(p + [s * 0.14, 0.04, 0.0])), tuple(F.at_head(p + [s * 0.24, 0.20, 0.06]))], [0.046, 0.034, 0.002], obs, caps=False))
        nova(tube([tuple(F.at_head(F.around(0, t, 0.085))) for t in (0.66, 0.80, 0.92)] + [tuple(F.at_head((0, 0.10, 1.10))), tuple(F.at_head((0, 0.42, 0.98)))], [0.006, 0.030, 0.040, 0.036, 0.004], fio, caps=False))


def chapa_simples(ponto, material, n, m):
    verts = [ponto(i / n, k / m)[0] for k in range(m + 1) for i in range(n + 1)]
    w = n + 1
    return F.mesh(verts, [(k * w + i, k * w + i + 1, (k + 1) * w + i + 1, (k + 1) * w + i) for k in range(m) for i in range(n)], material, "casco")
