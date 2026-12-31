"""Pinta a textura de cada peça sem render: um ponto da imagem sabe onde fica no pano e recebe dobra, costura, trama e borda.

A imagem é neutra (claro e escuro em volta do branco); a cor entra no app, por zona. A segunda imagem diz onde entra a cor
da estampa.
"""

from bancada import *  # noqa: F403
from scipy.ndimage import distance_transform_edt, gaussian_filter

SOMBRA = np.array([0.50, 0.42, 0.58])  # o escuro puxa para o roxo
RND = np.random.default_rng(7)


def passo(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ---------------------------------------------------------------- ruído suave em 3D
_tabela = np.random.default_rng(3).uniform(-1, 1, (64, 64, 64)).astype(np.float32)


def ruido(p, escala=1.0, oitavas=1):
    out, forca, total = np.zeros(len(p), np.float32), 1.0, 0.0
    q = np.asarray(p, np.float32) * escala
    for _ in range(oitavas):
        i = np.floor(q).astype(int)
        f = q - i
        f = f * f * (3 - 2 * f)
        soma = 0
        for dx in (0, 1):
            for dy in (0, 1):
                for dz in (0, 1):
                    w = np.abs(1 - dx - f[:, 0]) * np.abs(1 - dy - f[:, 1]) * np.abs(1 - dz - f[:, 2])
                    soma = soma + w * _tabela[(i[:, 0] + dx) & 63, (i[:, 1] + dy) & 63, (i[:, 2] + dz) & 63]
        out += soma * forca
        total += forca
        forca *= 0.5
        q = q * 2.03 + 11.7
    return out / total


# ---------------------------------------------------------------- do triângulo para o ponto da imagem
def rasteriza(uv, lado):
    """Para cada ponto da imagem: em que triângulo cai e onde nele. `uv`: (triângulos, 3, 2) de 0 a 1."""
    dono = np.full((lado, lado), -1, np.int32)
    peso = np.zeros((lado, lado, 2), np.float32)
    p = uv * lado - 0.5
    lo, hi = np.floor(p.min(1)).astype(int), np.ceil(p.max(1)).astype(int)
    tam = (hi - lo).max(1) + 1
    for limite, menor in ((4, 0), (8, 4), (16, 8), (32, 16), (64, 32), (128, 64), (256, 128), (1024, 256)):
        ids = np.where((tam > menor) & (tam <= limite))[0]
        g = np.stack(np.meshgrid(np.arange(limite), np.arange(limite), indexing="xy"), -1).reshape(-1, 2)
        bloco = max(int(4e6 // len(g)), 1)
        for k in range(0, len(ids), bloco):
            t = ids[k : k + bloco]
            q = lo[t][:, None] + g[None]
            a, b, c = p[t, 0][:, None], p[t, 1][:, None], p[t, 2][:, None]
            v0, v1, v2 = b - a, c - a, q - a
            den = v0[..., 0] * v1[..., 1] - v1[..., 0] * v0[..., 1]
            den = np.where(np.abs(den) < 1e-12, 1e-12, den)
            x = (v2[..., 0] * v1[..., 1] - v1[..., 0] * v2[..., 1]) / den
            y = (v0[..., 0] * v2[..., 1] - v2[..., 0] * v0[..., 1]) / den
            ok = (x >= -0.02) & (y >= -0.02) & (x + y <= 1.02) & (q >= 0).all(-1) & (q < lado).all(-1)
            i, j = np.where(ok)
            qx, qy = q[i, j, 0], q[i, j, 1]
            dono[qy, qx] = t[i]
            peso[qy, qx] = np.stack([x[i, j], y[i, j]], -1)
    return dono, peso


# ---------------------------------------------------------------- relevo do pano: vale e crista
def vizinhos(tri, n):
    e = np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]])
    e = np.concatenate([e, e[:, ::-1]])
    from scipy.sparse import coo_matrix

    m = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)).tocsr()
    m.data[:] = 1
    grau = np.asarray(m.sum(1)).ravel()
    m = m.multiply(1 / np.maximum(grau, 1)[:, None]).tocsr()
    return m


def relevo(co, tri, no, escalas=(3, 14)):
    """Quanto cada ponto sai (positivo) ou entra (negativo) em relação ao pano em volta, em medida do app."""
    m = vizinhos(tri, len(co))
    out, p, feito = [], co.copy(), 0
    for n in escalas:
        for _ in range(n - feito):
            p = 0.5 * p + 0.5 * (m @ p)
        feito = n
        out.append(((co - p) * no).sum(1))
    return np.stack(out, 1)


def linha_em(p, linhas, alcance):
    """Distância de cada ponto às linhas (nan longe) e quanto se andou nelas."""
    if not linhas:
        return np.full(len(p), np.inf), np.zeros(len(p))
    pts, anda = [], []
    for q in linhas:
        q = np.asarray(q, float)
        comp = np.linalg.norm(np.diff(q, axis=0), axis=1).sum()
        q = refaz(q, max(int(comp / 0.003), 2))
        pts.append(q)
        anda.append(np.linspace(0, comp, len(q)))
    d, k = cKDTree(np.concatenate(pts)).query(p, distance_upper_bound=alcance, workers=2)
    anda = np.r_[np.concatenate(anda), 0]
    return d, anda[k]


# ---------------------------------------------------------------- o jeito de cada material
#: quanto a dobra escurece, quanto a crista clareia, mancha larga, desgaste na quina
JEITO = {
    "pano": (0.30, 0.10, 0.035, 0.0),
    "couro": (0.34, 0.20, 0.06, 0.30),
    "metal": (0.30, 0.25, 0.04, 0.55),
    "placa": (0.30, 0.22, 0.03, 0.40),
    "osso": (0.42, 0.18, 0.10, 0.20),
    "fibra": (0.26, 0.10, 0.02, 0.0),
    "pele": (0.0, 0.0, 0.0, 0.0),
    "luz": (0.0, 0.0, 0.0, 0.0),
}


def trama(nome, p, t, uv):
    """Desenho fino do tecido, em volta de zero. `t`: coordenadas do tecido (ao longo, em volta), em medida."""
    if nome is None:
        return 0
    if nome == "tela":
        return 0.030 * np.sign(np.sin(t[:, 0] * 620) * np.sin(t[:, 1] * 620))
    if nome == "sarja":
        return 0.045 * np.sin((t[:, 0] + t[:, 1]) * 520)
    if nome == "jeans":
        return 0.055 * np.sin((t[:, 0] + t[:, 1]) * 560) + 0.10 * ruido(np.c_[t * [18, 160], p[:, 2] * 4], 1.0, 2)
    if nome == "malha":  # canelado
        return 0.13 * np.sin(t[:, 1] * 330) - 0.03
    if nome == "trico":
        a = t[:, 1] * 130 + np.sin(t[:, 0] * 260) * 0.9
        return 0.16 * np.abs(np.sin(a)) - 0.08
    if nome == "couro":
        return 0.09 * ruido(p, 42, 3) - 0.10 * passo(0.10, 0.0, np.abs(ruido(p, 26, 2)))
    if nome == "escova":  # metal escovado
        return 0.05 * ruido(np.c_[t[:, 0] * 8, t[:, 1] * 300, p[:, 0]], 1.0, 2)
    if nome == "risco":
        return 0.05 * ruido(p, 16, 3) - 0.13 * passo(0.055, 0.0, np.abs(ruido(p * [1, 1, 5], 9, 1))) * passo(0.0, 0.5, ruido(p, 5, 1))
    if nome == "osso":
        return 0.12 * ruido(p * [1, 1, 0.35], 30, 3) - 0.18 * passo(0.05, 0.0, np.abs(ruido(p * [1, 1, 0.3], 14, 2)))
    if nome == "madeira":
        return 0.16 * ruido(np.c_[t[:, 0] * 5, t[:, 1] * 70, p[:, 0] * 20], 1.0, 3)
    if nome == "hexa":
        x, y = t[:, 1] * 48, t[:, 0] * 48
        q = np.stack([np.cos(x), np.cos(x * 0.5 + y * 0.866), np.cos(x * 0.5 - y * 0.866)], 1).sum(1)
        return -0.12 * passo(-0.6, -1.2, q)
    if nome == "escama":
        a, b = t[:, 1] * 26, t[:, 0] * 30
        linha = np.floor(b)
        x, y = (a + 0.5 * (linha % 2)) % 1 - 0.5, b - linha
        d = np.hypot(x * 1.1, y - 0.05)
        return 0.16 * (1 - y) * 1.0 - 0.34 * passo(0.55, 0.72, d) - 0.04
    if nome == "cota":  # cota de malha: argolas em fileiras
        a, b = t[:, 1] * 62, t[:, 0] * 70
        lin = np.floor(b)
        x, y = (a + 0.5 * (lin % 2)) % 1 - 0.5, b - lin - 0.5
        d = np.abs(np.hypot(x, y * 0.85) - 0.36)
        return 0.26 * passo(0.16, 0.04, d) - 0.24
    if nome == "acolchoado":
        a, b = (t[:, 0] + t[:, 1]) * 15, (t[:, 0] - t[:, 1]) * 15
        return -0.26 * passo(0.10, 0.0, np.minimum(np.abs(a - np.round(a)), np.abs(b - np.round(b)))) + 0.07
    if nome == "corda":
        return 0.22 * np.sin((t[:, 0] * 1.0 + t[:, 1] * 2.0) * 260) - 0.04
    if nome == "tiras":  # faixas enroladas
        b = t[:, 0] * 24 + np.sin(t[:, 1] * 14) * 0.18
        return -0.30 * passo(0.14, 0.0, b - np.floor(b)) + 0.10 * (b - np.floor(b)) - 0.03
    if nome == "pelo":
        return 0.20 * ruido(np.c_[t[:, 0] * 22, t[:, 1] * 130, p[:, 1] * 9], 1.0, 3)
    raise KeyError(nome)


def pinta(peca, p, no, rel, uv, tec, contorno):
    """Devolve o claro/escuro (n, 3) e a máscara da segunda cor (n,)."""
    vale, crista, mancha, gasto = JEITO[peca.classe]
    v = np.ones(len(p))
    fino, largo = rel[:, 0], rel[:, 1]
    f = peca.dobra
    # as dobras saem em manchas de contorno firme, como pintadas à mão
    v -= vale * f * (0.55 * passo(0.0010, 0.0034, -largo) + 0.45 * passo(0.0004, 0.0016, -fino))
    v -= vale * f * 0.35 * passo(0.0044, 0.0070, -largo)
    v += crista * f * (0.6 * passo(0.0016, 0.0048, largo) + 0.4 * passo(0.0005, 0.0016, fino))
    # luz de cima, macia: o que olha para baixo fecha um pouco
    v += 0.05 * no[:, 2] * min(f, 1)
    v += mancha * ruido(p, 5, 3) * 1.6
    v += trama(peca.trama, p, tec, uv)
    if peca.degrade:
        z0, z1, forca = peca.degrade
        v -= forca * passo(z1, z0, p[:, 2])
    mask = np.zeros(len(p))
    if peca.estampa is not None:
        mask = np.clip(np.asarray(peca.estampa(p, no, tec), float), 0, 1)
        if peca.risca:  # um fio escuro em volta do desenho
            v -= peca.risca * passo(0.02, 0.30, mask) * passo(0.98, 0.70, mask)
    if contorno:
        d, s = linha_em(p, contorno, 0.12)
        if gasto and peca.quina:
            g = passo(0.012, 0.002, d + 0.006 * ruido(p, 40, 2))
            v += gasto * 0.55 * g
        for faixa in peca.beira:
            a, b, tom, cor2 = (*faixa, 0, 0)[:4]
            k = passo(a - 0.0015, a + 0.0015, d) * passo(b + 0.0015, b - 0.0015, d)
            v = v * (1 - k * abs(tom)) if tom < 0 else v + k * tom
            mask = np.maximum(mask, k) if cor2 else mask
        for em, comp in peca.pesponto:  # linha de costura, em pontos
            v -= 0.22 * passo(0.0032, 0.0012, np.abs(d - em)) * passo(-0.2, 0.2, np.sin(s * 2 * math.pi / comp))
            v += 0.05 * passo(0.0036, 0.0010, np.abs(d - em - 0.004))
    for linhas, larg, tom, comp in peca.costuras:
        d, s = linha_em(p, linhas, 0.06)
        k = passo(larg + 0.0014, larg - 0.0008, d)
        if comp:
            k = k * passo(-0.2, 0.2, np.sin(s * 2 * math.pi / comp))
        v += tom * k
        if tom < 0 and not comp:
            v += 0.08 * passo(larg + 0.007, larg + 0.002, d) * (1 - k)
    v = np.clip(v, 0.12, 1.22)
    escuro = np.clip((1 - v) / 0.62, 0, 1)[:, None]
    rgb = np.clip(v, 0, None)[:, None] * (1 - escuro * 0.55 * (1 - SOMBRA / SOMBRA.max()) * 0.55)
    if peca.pinta is not None:
        rgb = rgb * np.asarray(peca.pinta(p, no, tec), float)
    return rgb, mask


def sangra(img, cheio):
    """A cor passa da beira de cada ilha, para não aparecer emenda."""
    _, (i, j) = distance_transform_edt(~cheio, return_indices=True)
    return img[i, j]


__all__ = [n for n in dir() if not n.startswith("__")]
