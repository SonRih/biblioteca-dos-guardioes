"""O que sai da boca (ADR-122): língua, bola de chiclete, dente de ouro e janelinha. Andam com a cabeça."""

from enfeites import *  # noqa: F403

BO = dict(parte="boca", pesos="head", plana=True)


@peca("boca-lingua", {"a": ("Língua", "#e0707c")}, 64)
def lingua():
    linhas = []
    for t in np.linspace(0, 1, 10):
        w = 0.0165 * (1 - max(t - 0.55, 0) ** 2 * 4.6) ** 0.5 if t < 1 else 0.003
        u = np.linspace(-1, 1, 9)
        c = np.array([0.006, -0.158 - 0.028 * math.sin(t * 1.9), 2.663 - 0.036 * t**1.3])
        linhas.append(c + np.c_[u * w, 0.0035 * u**2 - 0.0030 * (1 - np.exp(-((u / 0.16) ** 2))), 0 * u])
    o = folha_de(linhas)
    if normais(o)[:, 1].mean() > 0:
        edita(o, lambda bm: bmesh.ops.reverse_faces(bm, faces=bm.faces[:]))
    espessa(o, 0.006, -1)
    return [Peca(divide(o, 1), "a", "pele", **BO, teto=500, tom=lambda co: 1.0 - 0.18 * passo(0.0020, 0.0004, np.abs(co[:, 0] - 0.006)))]


@peca("boca-bola", {"a": ("Chiclete", "#ff8fb8")}, 64)
def bola():
    c = np.array([0, -0.232, 2.662])
    return [Peca(esfera(c, (0.052, 0.054, 0.052), 28, 20), "a", "vidro", **BO, teto=1100, tom=lambda co: np.full(len(co), 0.62)), Peca(esfera(c + [-0.018, -0.040, 0.022], (0.010, 0.004, 0.007), 10, 8), "a", "luz", **BO, teto=100), Peca(torno([(0.006, 0), (0.010, 0.012), (0.014, 0.022)], 12, (0, -0.170, 2.662), (0, -1, 0)), "a", "placa", **BO, teto=120)]


def _dente(x, zona, classe, larg=0.0090, alto=0.0115):
    return Peca(caixa((x, -0.1745, 2.6705), (larg, 0.004, alto), None, 0.0015, 2), zona, classe, **BO, teto=80)


@peca("boca-ouro", {"a": ("Dente", OURO)}, 64)
def ouro():
    return [_dente(0.0130, "a", "luz")]


@peca("boca-janela", {"a": ("Vão", "#4a1a20")}, 64)
def janela():
    return [_dente(0.0050, "a", "traco", 0.0100, 0.0120)]


if __name__ == "__main__":
    import sys

    roda(sys.argv[1:])
