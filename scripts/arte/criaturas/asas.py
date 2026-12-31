"""Asas de pena e de couro, crina e galhada: o que várias criaturas dividem."""

from bicho import *  # noqa: F403


def pena(base, rumo, cima, comp, larg, curva_=0.10, bico=0.35, giro=0.0, linhas=7, vinco=0.10):
    """Uma pena: lâmina com nervura no meio, a beira um pouco caída e a ponta em bico arredondado."""
    r = un(rumo)
    lado = un(np.cross(r, cima))
    n = np.cross(lado, r)
    lado, n = lado * math.cos(giro) + n * math.sin(giro), n * math.cos(giro) - lado * math.sin(giro)
    t = np.linspace(0, 1, linhas)
    w = larg * np.minimum(passo(-0.12, 0.22, t), np.sqrt(np.clip((1.0 - t) / bico, 0, 1)) * 0.98 + 0.02) * 0.5
    w[-1] = larg * 0.03
    meio = base + r * (t * comp)[:, None] - n * (curva_ * comp * t**2)[:, None]
    co = np.concatenate([meio + lado * w[:, None] * s - n * (np.abs(s) * w * vinco)[:, None] for s in (-1, 0, 1)])
    tri = []
    for i in range(linhas - 1):
        for c in range(2):
            a, b = c * linhas + i, (c + 1) * linhas + i
            tri += [(a, b, a + 1), (b, b + 1, a + 1)]
    return co, np.array(tri), np.r_[t, t, t]


def folhas(b, penas, classe, zona, osso_de, tom=None, zona_ponta=None, corte=0.78, so=None):
    """Junta as penas; a ponta pode ter outra cor. `osso_de(k)`: o osso da pena k."""
    por = {}
    for k, (co, tri, t) in enumerate(penas):
        o = osso_de(k)
        meio = t[tri].mean(1)
        for z, m in ((zona, meio <= corte), (zona_ponta or zona, meio > corte)):
            if m.any():
                q = por.setdefault((o, z), [])
                q.append((co, tri[m], t))
    for (o, z), qs in por.items():
        c, tr, n, ts = [], [], 0, []
        for co, tri, t in qs:
            c.append(co)
            tr.append(tri + n)
            ts.append(t)
            n += len(co)
        co, tri, t = np.concatenate(c), np.concatenate(tr), np.concatenate(ts)
        use, volta = np.unique(tri, return_inverse=True)
        T = 0.80 + 0.32 * t[use] if tom is None else tom(t[use])
        for lado in (1, -1):
            p = co[use] if lado > 0 else co[use] * ESPELHO
            tt = volta.reshape(-1, 3) if lado > 0 else volta.reshape(-1, 3)[:, ::-1]
            b.duros.append((p, tt, classe, z, o if lado > 0 else o.replace(".L", ".R"), T, True, 0.25, so))


def asa_de_penas(b, S, E, W, T, pai="peito", larga=0.085, longa=0.70, media=0.50, zona="p", ponta="q", carne=0.040, pelo=(0.02, 0.7), tras=(0.10, -1, -0.16), semente=4, cores=None):
    """Asa aberta: ombro, cotovelo, punho e ponta, com três fileiras de penas de cada lado da carne."""
    S, E, W, T = (V(*p) for p in (S, E, W, T))
    M = W + (T - W) * 0.30
    tras = un(V(*tras))
    fora = un(T - W)
    cima = un(np.cross(fora, tras))
    if cima[2] < 0:
        cima = -cima
    b.osso("asa1.L", pai, S, E - S, cima)
    b.osso("asa2.L", "asa1.L", E, W - E, cima)
    b.osso("asa3.L", "asa2.L", W, T - W, cima)
    b.osso("asa4.L", "asa3.L", M, T - W, cima)
    e = b.pele("asa.L", 900, max(b.malha, 0.012))
    for o, p, q, r0, r1 in (("asa1.L", S, E, carne * 1.25, carne), ("asa2.L", E, W, carne, carne * 0.8), ("asa3.L", W, M, carne * 0.8, carne * 0.5)):
        e.cone(o, p, q, r0, r1, parte="asa", k=0.03, pelo=pelo, rumo=q - p)
    rnd = np.random.default_rng(semente)
    linha = np.array([S, E, W, M, T])
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(linha, axis=0), axis=1))]
    em = lambda u: np.array([np.interp(u * s[-1], s, linha[:, k]) for k in range(3)])  # noqa: E731
    marcos = s / s[-1]
    dono = lambda u: f"asa{min(int(np.searchsorted(marcos, u, 'right')), 4)}.L"  # noqa: E731
    rumo_em = lambda u: un(tras * (1 - passo(marcos[2] * 0.75, 1.0, u)) + (fora * 1.12 + tras * 0.35) * passo(marcos[2] * 0.75, 1.0, u))  # noqa: E731
    # a asa fecha pena a pena: cada grupo gira em torno de onde nasce
    grupos = np.linspace(0.06, 0.95, 11)
    for i, u in enumerate(grupos):
        b.osso(f"pena{i + 1}.L", dono(min(u, 0.999)), em(u), rumo_em(u), cima)
    da_pena = lambda u: f"pena{int(np.abs(grupos - u).argmin()) + 1}.L"  # noqa: E731
    todas = []
    # fileira de baixo: as longas; depois duas de cobertura, cada vez mais curtas e mais para cima
    for fila, (n, a, c, l, sobe) in enumerate(((21, 0.04, longa, larga * 1.15, -0.012), (19, 0.03, media * 0.62, larga * 1.05, 0.006), (17, 0.03, media * 0.36, larga * 0.95, 0.020))):
        for k in range(n):
            u = a + (0.985 - a) * k / (n - 1) if fila == 0 else a + (0.90 - a) * k / (n - 1)
            abre = passo(marcos[2] * 0.75, 1.0, u)
            rumo = rumo_em(u)
            cresce = (0.62 + 0.38 * passo(0.0, marcos[2], u)) * (1 - 0.22 * passo(0.86, 1.0, u) * (fila == 0)) * (1 + 0.18 * abre)
            p = em(min(u, 0.93 if fila == 0 else u)) + cima * sobe + tras * 0.012
            todas.append((*pena(p, rumo, cima, c * cresce * rnd.uniform(0.96, 1.04), l * (1.05 - 0.25 * abre), giro=0.10 + 0.05 * fila, curva_=0.07), da_pena(u), fila))
    for fila in range(3):
        qs = [(p, t, u, o) for p, t, u, o, f in todas if f == fila]
        folhas(b, [(p, t, u) for p, t, u, _ in qs], "fibra", zona, lambda k, qs=qs: qs[k][3], zona_ponta=ponta if fila == 0 else None, corte=0.62, tom=(lambda t, f=fila: 0.78 + 0.10 * f + 0.22 * t))


def asa_de_couro(b, S, E, W, dedos, pai="peito", raiz=(0.10, -0.30, 0.86), carne=0.036, zona="m", osso_="a", garra="k", pelo=(0.012, 0.7), fundo=0.24):
    """Asa de morcego ou dragão: braço, dedos compridos e a pele esticada entre eles, com a beira em arcos.
    `dedos`: pontas, da frente para trás; `raiz`: onde a pele encontra o corpo."""
    S, E, W = V(*S), V(*E), V(*W)
    dedos = [V(*d) for d in dedos]
    cima = un(np.cross(dedos[-1] - W, dedos[0] - W))
    if cima[2] < 0:
        cima = -cima
    b.osso("asa1.L", pai, S, E - S, cima)
    b.osso("asa2.L", "asa1.L", E, W - E, cima)
    b.osso("asa3.L", "asa2.L", W, dedos[0] - W, cima)
    for i, d in enumerate(dedos):
        b.osso(f"dedo{i + 1}.L", "asa3.L", W, d - W, cima)
    e = b.pele("asa.L", 1100, max(b.malha * 0.9, 0.010))
    for o, p, q, r0, r1 in (("asa1.L", S, E, carne * 1.35, carne), ("asa2.L", E, W, carne, carne * 0.72)):
        e.cone(o, p, q, r0, r1, parte="asa", k=0.03, pelo=pelo, rumo=q - p)
    linhas = []
    for i, d in enumerate(dedos):
        q = curva([W, W + (d - W) * 0.5 + cima * 0.045, d], 11)
        linhas.append(q)
        r = np.linspace(carne * 0.55, carne * 0.10, 11)
        for j in range(10):
            e.cone(f"dedo{i + 1}.L", q[j], q[j + 1], r[j], r[j + 1], parte="asa", k=0.012, pelo=pelo, rumo=d - W)
    b.poe(tubo(curva([W, W + un(W - E) * 0.05 + V(0, 0.05, 0.05), W + V(0, 0.115, 0.050)], 7), np.linspace(1, 0.05, 7) * carne * 0.42, 7), "osso", garra, "asa3.L")
    # a última linha é o braço até o corpo
    corpo = np.concatenate([curva([W, E + V(0, -0.02, -0.02), S + V(0, -0.03, -0.02)], 8), curva([S + V(0, -0.03, -0.02), V(*raiz)], 4)[1:]])
    corpo = curva(corpo, 11)
    pares = [(linhas[i], linhas[i + 1], f"dedo{i + 1}.L", f"dedo{i + 2}.L") for i in range(len(linhas) - 1)]
    m = 7
    for a, c, oa, oc in pares:
        P, U, Vv = [], [], []
        for i in range(11):
            t = i / 10
            for j in range(m):
                s_ = j / (m - 1)
                p = mistura(a[i], c[i], s_)
                arco = 4 * s_ * (1 - s_)
                p = p + (W - p) * fundo * arco * t**1.5 - cima * 0.035 * arco * t
                P.append(p)
                U.append(t)
                Vv.append(s_)
        tri = [t for i in range(10) for j in range(m - 1) for t in ((i * m + j, i * m + j + 1, (i + 1) * m + j), (i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j))]
        membrana(b, np.array(P), np.array(tri), {oa: 1 - np.array(Vv), oc: np.array(Vv)}, zona, 0.80 + 0.30 * np.array(U) - 0.16 * 4 * np.array(Vv) * (1 - np.array(Vv)))
    # do último dedo até o corpo
    a, oa = linhas[-1], f"dedo{len(linhas)}.L"
    P, S1, U = [], [], []
    m = 10
    for i in range(11):
        t = i / 10
        for j in range(m):
            s_ = j / (m - 1)
            # leque: do dedo para a linha do braço e do corpo
            alvo = corpo[i]
            p = mistura(a[i], alvo, s_)
            arco = 4 * s_ * (1 - s_)
            p = p + (mistura(W, S, s_) - p) * fundo * 0.8 * arco * t**1.5 - cima * 0.04 * arco * t
            P.append(p)
            S1.append(s_)
            U.append(t)
    P, S1, U = np.array(P), np.array(S1), np.array(U)
    tri = np.array([t for i in range(10) for j in range(m - 1) for t in ((i * m + j, i * m + j + 1, (i + 1) * m + j), (i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j))])
    perto = lambda q: np.exp(-(np.linalg.norm(P - q, axis=1) / (np.linalg.norm(E - S) * 0.45)) ** 2)  # noqa: E731
    w = {oa: (1 - S1) ** 1.3 * 1.2 + 1e-4, "asa2.L": perto((E + W) / 2) * S1, "asa1.L": perto((S + E) / 2) * S1, pai: np.exp(-(np.linalg.norm(P - V(*raiz), axis=1) / 0.20) ** 2) * S1**2 * 1.6}
    membrana(b, P, tri, w, zona, 0.80 + 0.28 * U - 0.14 * 4 * S1 * (1 - S1))


def membrana(b, co, tri, pesos, zona, tom):
    soma = sum(pesos.values())
    pesos = {k: w / soma for k, w in pesos.items()}
    for lado in (1, -1):
        p = co if lado > 0 else co * ESPELHO
        t = tri if lado > 0 else tri[:, ::-1]
        w = {(k if lado > 0 else k.replace(".L", ".R")): x for k, x in pesos.items()}
        b.duros.append((p, t, "couro", zona, (lambda _p, w=w: w), np.clip(tom, 0.4, 1.2), True, 0.15, None))


def crina(b, pontos_, ossos, comp, raio=0.026, n=12, lado=1.0, semente=1, parte="crina", tras=0.50, pelo=(0.022, 0.7), filas=2, encosta=0.0):
    """Mechas compridas na crista do pescoço: sobem um pouco, viram para o lado e escorrem por ele, cada uma de um tamanho."""
    c = curva(pontos_, 40)
    rnd = np.random.default_rng(semente)
    for f in range(filas):
        for i in range(n):
            u = (i + 0.5 * f + rnd.uniform(-0.2, 0.2)) / n
            q = np.array([np.interp(np.clip(u, 0, 1) * 39, np.arange(40), c[:, k]) for k in range(3)])
            s = 1 if (i + f) % 2 else -1
            L = comp * rnd.uniform(0.55, 1.25) * (1 - 0.18 * f)
            r = raio * rnd.uniform(0.70, 1.15)
            abre = lado * rnd.uniform(0.85, 1.25)
            passos = [un(V(s * abre * 0.7, -tras * 0.6, 0.55)), un(V(s * abre, -tras, -0.35)), un(V(s * (0.30 - encosta), -tras * 0.9, -1.0)), un(V(s * -0.10, -tras * 0.8 - rnd.uniform(0, 0.4), -1.0)), un(V(s * -0.05, -tras * 1.4, -0.8))]
            p = [q]
            for d, k in zip(passos, (0.13, 0.20, 0.27, 0.24, 0.16)):
                p.append(p[-1] + d * L * k)
            o = ossos[min(int(np.clip(u, 0, 0.999) * len(ossos)), len(ossos) - 1)]
            for (a, d), (ra, rb) in zip(zip(p, p[1:]), ((0.8, 1.0), (1.0, 1.0), (1.0, 0.85), (0.85, 0.5), (0.5, 0.12))):
                b.e.cone(o, a, d, r * ra, r * rb, parte=parte, k=0.006, pelo=pelo)


def cauda_de_fios(b, base, ossos, comp, raio=0.040, n=11, semente=2, parte="crina", pelo=(0.05, 0.7), abre=0.10, tras=0.22):
    rnd = np.random.default_rng(semente)
    base = V(*base)
    for i in range(n):
        a = 2 * math.pi * i / n
        d = V(math.cos(a) * abre, math.sin(a) * abre * 0.7, 0)
        L = comp * rnd.uniform(0.78, 1.10)
        p = [base + d * 0.15, base + d * 0.7 + V(0, -tras * 0.55, -0.02), base + d * 1.0 + V(0, -tras, -L * 0.40), base + d * 0.9 + V(0, -tras * 0.95, -L * 0.75), base + d * 0.35 + V(0, -tras * 0.75, -L)]
        for k, (ra, rb) in enumerate(((raio * 0.8, raio), (raio, raio), (raio, raio * 0.75), (raio * 0.75, 0.004))):
            b.e.cone(ossos[min(k, len(ossos) - 1)], p[k], p[k + 1], ra, rb, parte=parte, k=0.007, pelo=pelo)


__all__ = [n for n in dir() if not n.startswith("_")]
