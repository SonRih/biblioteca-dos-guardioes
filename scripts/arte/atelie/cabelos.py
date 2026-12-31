"""python cabelos.py [nomes…] — os cortes de cabelo, em tons neutros."""

import sys

from fios import *  # noqa: F403

g_ = None
K_CURTO = {"grossa": 0.44, "junta": 0.66, "cheio": 0.28, "fim": 0.08, "varia": 0.12}
K_LONGO = {"grossa": 0.38, "junta": 0.50, "cheio": 0.36, "fim": 0.10, "varia": 0.10}
K_LISO = {"grossa": 0.36, "varia": 0.04, "junta": 0.45, "cheio": 0.45, "fim": 0.45}
#: Por azimute, a altura em que o cabelo começa: testa, têmpora, costeleta, atrás da orelha e nuca.
BEIRA = ((0, 50), (38, 44), (56, 30), (67, 12), (73, -6), (84, -9), (98, -4), (112, -14), (130, -20), (150, -23), (180, -28))
RAIO = np.array([0, 0, 0])


def para_tras(f=0.35, z=-0.40, y=0.75):
    """Do lado da cabeça o cabelo comprido vai para trás dos ombros; atrás, cai reto."""

    def rumo(a):
        a = abs((a + 180) % 360 - 180)
        k = float(np.interp(a, (50, 70, 110, 150, 180), (0.7, 1.0, 1.0, 0.35, 0.15)))
        return (f * (1 - 0.55 * k), 0, y * k, z)

    return rumo


class Corte(Cabeleira):
    def __init__(self, semente=1, rasgo=0.86, beira=BEIRA, off=0.004, tons=TONS):
        super().__init__(*tons, semente, rasgo)
        if beira:
            az, el = np.array(beira, float).T
            self.couro(lambda a: float(np.interp(abs(a), az, el)), off)

    def g(self, s):
        return float(self.rnd.normal(0, s))

    def leva(self, el, az, rumo, comp, larg, fitas=5, peso=0.8, solta=0.016, rente=0.008, onda=0.0, treme=1.0, ajusta=None, pares=False, vento=(0, 0, 0), **k):
        """Uma fileira de tufos na altura `el`. `az`: (de, até, quantos) ou lista. `rumo`: (para fora, x, y, z)."""
        lista = np.linspace(*az) if isinstance(az, tuple) and len(az) == 3 and isinstance(az[2], int) else az
        for a in lista:
            for s in (1, -1) if pares else (1,):
                aa = s * a + self.g(3) * treme
                f, x, y, z = rumo(s * a) if callable(rumo) else rumo
                d = rumo_(aa) * f + np.array([x * (s if pares else 1), y, z])
                c = comp(s * a) if callable(comp) else comp
                p = self.cabeca.guia(aa, el + self.g(2) * treme, d, c * (1 + self.g(0.07) * treme), peso, solta + abs(self.g(0.004)), onda, a, vento=vento, rente=rente)
                if ajusta:
                    p = ajusta(p)
                self.tufo(p, larg, fitas, **k)

    def solto_(self, *fios):
        for az, el, d, comp, larg in fios:
            self.fio(self.cabeca.guia(az, el, d, comp, 0.95, 0.032), larg)

    def puxa(self, alvo, az, el, alto, larg, fitas=5, passa=0.0, **k):
        """Da beira do cabelo até o prendedor `alvo`, rente à cabeça."""
        cab = self.cabeca
        de, para_ = _un(cab.cranio(az, el)[0] - cab.centro), _un(alvo - cab.centro)
        ang = math.acos(np.clip(de @ para_, -1, 1))
        pts = []
        for t in np.linspace(0, 1, 22):
            w = (math.sin((1 - t) * ang) * de + math.sin(t * ang) * para_) / math.sin(ang)
            hit = cab.raio.ray_cast(Vector(cab.centro + w), Vector(-w), 1.0)
            q = np.array(hit[0]) if hit[0] is not None else cab.centro + w * 0.15
            pts.append(q + w * (0.003 + alto * math.sin(min(t * 1.5, 1) * math.pi / 2)))
        self.tufo(np.array(pts[:-1] + [alvo]), larg, fitas, solto=False, nasce=True, **(K_LISO | k))

    def anel_(self, centro, eixo, raio=0.044, larg=0.014, voltas=2):
        """O elástico que segura o cabelo."""
        eixo = _un(np.asarray(eixo, float))
        u = _un(np.cross(eixo, [1.0, 0, 0]) if abs(eixo[0]) < 0.9 else np.cross(eixo, [0, 1.0, 0]))
        v = np.cross(eixo, u)
        a = np.linspace(0, 2 * math.pi, 26)[:, None]
        for d in np.linspace(-0.011, 0.011, voltas) if voltas > 1 else (0,):
            p = centro + eixo * d + raio * (np.cos(a) * u + np.sin(a) * v)
            self.tufos.append({"p": refaz(p, 40), "solto": False, "peso": 0.01})
            self.fita(p, larg, 0.8, 0, 0.5, 1.0, tufo=len(self.tufos) - 1, cores=ESCURO, seg=24)
        return u, v

    def cauda(self, no, eixo, comp, raio=0.05, larg=0.052, cai=0.21, aneis_=((0.0, 1), (0.5, 6), (0.95, 9)), ajusta=None, onda=0.025, afina=0.12):
        """Rabo de cavalo que sai do prendedor."""
        eixo = _un(np.asarray(eixo, float))
        u = _un(np.cross(eixo, [1.0, 0, 0]) if abs(eixo[0]) < 0.9 else np.cross(eixo, [0, 1.0, 0]))
        v = np.cross(eixo, u)
        for r_, m in aneis_:
            for i in range(m):
                a = 2 * math.pi * i / m + r_
                sai = (u * math.cos(a) + v * math.sin(a)) * r_
                d = _un(eixo + sai * 0.30)
                q, pts = no + sai * raio * 0.6, []
                for t in np.linspace(0, 1, 30):
                    pts.append(q.copy())
                    d = _un(d + np.array([0, -0.004, -cai]) * (0.45 + t))
                    q = q + d * comp * (1 - 0.10 * r_) / 30
                t = np.linspace(0, 1, 30)[:, None]
                pts = np.array(pts) + sai * raio * np.sin(np.minimum(t * 1.3, 1) * math.pi) + u * np.sin(t * 5.5 + 0.6) * onda * t
                self.tufo(ajusta(pts) if ajusta else pts, larg * (1 + self.g(0.06)), 6, junta=0.42, cheio=0.40, fim=afina, espalha=0.014, grossa=0.36, varia=0.14)

    def tranca_(self, p, raio=0.034, voltas=None, solto=True, afina=0.55, ponta=0.10, anel=True):
        """Trança de três pernas pelo caminho `p`, com a pontinha solta."""
        p = suaviza(refaz(np.asarray(p, float), 90), 6)
        comp = np.linalg.norm(np.diff(p, axis=0), axis=1).sum()
        voltas = voltas or comp / (raio * 4.2)
        t = np.linspace(0, 1, 90)
        _, lado, fora = quadro(p, self.cabeca.centro)
        r = raio * (1 - (1 - afina) * t)[:, None]
        idx = len(self.tufos)
        self.tufos.append({"p": refaz(p, 40), "solto": solto, "peso": raio * 2})
        for k in range(3):
            a = 2 * math.pi * (voltas * t + k / 3)
            q = p + lado * (np.sin(a)[:, None] * r * 0.95) + fora * (np.sin(2 * a)[:, None] * r * 0.52)
            n = max(int(voltas * (7 if raio > 0.024 else 4.5)), 14)
            self.fita(q, raio * 0.92, 0.82, 0, 0.10, 0.62, tufo=idx, escuro=self.g(0.03), seg=n)
        fim = p[-1]
        d = _un(p[-1] - p[-6])
        if anel:
            self.anel_(fim, d, raio * afina * 0.95, 0.008, 1)
        for k in range(4):
            q = fim + np.linspace(0, 1, 8)[:, None] * (d + self.rnd.normal(0, 0.22, 3)) * ponta
            self.fita(q, raio * 0.42, 0.5, tufo=idx, t0=0.98, seg=5)

    def cacho(self, p, larg, giro=3.0, raio=0.022, solto=True, fitas=2):
        """Um cacho: a fita anda em espiral em volta do caminho."""
        p = refaz(p, 48)
        t = np.linspace(0, 1, 48)[:, None]
        _, lado, fora = quadro(p, self.cabeca.centro)
        idx = len(self.tufos)
        self.tufos.append({"p": refaz(p, 40), "solto": solto, "peso": larg})
        f = self.rnd.uniform(0, 6)
        for k in range(fitas):
            a = 2 * math.pi * giro * t + f + k * math.pi * 2 / fitas
            q = p + (lado * np.cos(a) + fora * np.sin(a)) * raio * np.minimum(t * 5, 1)
            self.fita(q, larg, 0.55, 0, 0.2, 0.35, tufo=idx, escuro=self.rnd.uniform(-0.05, 0.16), seg=max(int(giro * 7), 12))


ESCURO = tuple(linear(h) * 0.10 for h in TONS)


# ---------------------------------------------------------------- curtos
def curto():
    c = Corte(7)
    k = K_CURTO
    for el, n, comp, sobe, larg in ((86, 5, 0.25, 0.50, 0.050), (72, 9, 0.27, 0.34, 0.050), (58, 11, 0.27, 0.10, 0.046)):
        az = [a for a in (((180 + 360 * i / n) + 180) % 360 - 180 for i in range(n)) if abs(a) >= 64]
        c.leva(el, az, (1, 0.12, 0.14, sobe), comp, larg, peso=0.78, solta=0.030, rente=0.010, **k)
    for az, el, x, comp, larg in ((-58, 54, 0.30, 0.27, 0.042), (-46, 58, 0.42, 0.30, 0.046), (-32, 62, 0.52, 0.33, 0.050), (-17, 65, 0.56, 0.34, 0.052), (-2, 66, 0.52, 0.33, 0.052), (14, 65, 0.46, 0.31, 0.050), (31, 62, 0.40, 0.28, 0.048), (48, 57, 0.36, 0.25, 0.044)):
        c.leva(el, [az], (0.95, x, -0.10, 0.50), comp, larg, peso=0.95, solta=0.040, rente=0.010, treme=0.3, **k)
        c.leva(el - 9, [az + 4], (0.95, x * 0.8, 0, 0.16), comp * 0.80, larg * 0.86, 4, peso=0.95, solta=0.016, treme=0.3, **k)
    for az, el, comp in ((63, 46, 0.25), (72, 36, 0.22), (82, 44, 0.24), (92, 34, 0.21), (106, 42, 0.23), (118, 28, 0.20), (66, 24, 0.17), (76, 20, 0.13), (104, 17, 0.14)):
        c.leva(el, [az], (0.45, 0, 0.30, -0.50), comp, 0.038, 4, peso=0.85, rente=0.006, pares=True, **k)
    for el, a0, a1, n, comp in ((44, 122, 238, 7, 0.22), (28, 126, 234, 7, 0.19), (12, 130, 230, 7, 0.16), (-4, 138, 222, 6, 0.13)):
        c.leva(el, (a0, a1, n), (0.42, 0, 0.05, -0.75), comp, 0.042, 4, rente=0.006, **k)
    c.solto_((10, 80, (0.45, -0.45, 0.95), 0.19, 0.010), (-70, 76, (-0.75, -0.10, 0.70), 0.18, 0.009))
    return c


def lados(c, comp=1.0, larg=0.036, el0=0, **k):
    """Lados e nuca curtos, rentes: a base de todo corte masculino."""
    k = K_CURTO | k
    for az, el, x in ((63, 44, 0.21), (74, 34, 0.18), (84, 42, 0.20), (96, 32, 0.18), (110, 40, 0.20), (122, 26, 0.17), (66, 23, 0.14), (77, 19, 0.11), (106, 16, 0.12)):
        c.leva(el + el0, [az], (0.40, 0, 0.42, -0.45), x * comp, larg, 4, peso=0.85, solta=0.012, rente=0.005, pares=True, **k)
    for el, a0, a1, n, x in ((44, 124, 236, 7, 0.20), (28, 128, 232, 7, 0.17), (12, 132, 228, 7, 0.14), (-4, 140, 220, 6, 0.11)):
        c.leva(el + el0, (a0, a1, n), (0.38, 0, 0.05, -0.75), x * comp, larg + 0.004, 4, peso=0.8, solta=0.012, rente=0.005, **k)


def social():
    """Risca de lado, penteado para o lado e para trás."""
    c = Corte(3)
    k = K_CURTO | {"junta": 0.55, "varia": 0.05}
    for az, el, x, y, z, comp in ((-40, 58, 0.85, 0.25, 0.34, 0.30), (-28, 60, 0.95, 0.10, 0.42, 0.33), (-14, 61, 1.0, 0.05, 0.42, 0.34), (2, 61, 1.0, 0.10, 0.34, 0.32), (18, 60, 0.95, 0.20, 0.22, 0.29), (34, 57, 0.85, 0.35, 0.05, 0.25), (50, 52, 0.7, 0.5, -0.1, 0.22)):
        c.leva(el, [az], (0.25, x, y, z), comp, 0.052, peso=0.72, solta=0.030, treme=0.3, **k)
    for az, el, comp in ((-50, 68, 0.30), (-20, 74, 0.32), (20, 74, 0.30), (60, 68, 0.27), (-90, 74, 0.30), (100, 72, 0.27), (180, 80, 0.26), (-140, 70, 0.26), (140, 70, 0.26), (180, 62, 0.24)):
        c.leva(el, [az], (0.10, 0.75, 0.75, 0.08), comp, 0.050, peso=0.75, solta=0.024, treme=0.5, **k)
    c.leva(56, (-64, -150, 6), (0.35, -0.35, 0.55, -0.15), 0.22, 0.040, peso=0.85, rente=0.006, **k)
    c.leva(50, (-56, 60, 9), (0.55, 0.9, 0.25, 0.05), 0.15, 0.036, 4, peso=0.6, solta=0.014, treme=0.4, **k)
    lados(c, 0.95)
    return c


def topete():
    """Laterais baixas e frente alta, jogada para trás."""
    c = Corte(5)
    k = K_CURTO | {"junta": 0.42, "varia": 0.06, "cheio": 0.40, "fim": 0.16}
    for el, comp, z, larg, solta in ((55, 0.27, 0.95, 0.050, 0.050), (64, 0.28, 0.75, 0.054, 0.058), (74, 0.27, 0.45, 0.054, 0.050)):
        c.leva(el, (-50, 50, 9), (0.30, 0.10, 0.75, z), comp, larg, peso=0.62, solta=solta, rente=0.016, treme=0.5, vento=(0.25, 1.6, 0), **k)
    c.leva(84, (90, 270, 6), (0.30, 0.10, 0.9, 0.25), 0.25, 0.052, peso=0.65, solta=0.040, rente=0.012, **k)
    c.leva(68, (58, 302, 12), (0.35, 0.05, 0.8, 0.0), 0.23, 0.048, peso=0.75, solta=0.024, **k)
    lados(c, 0.85)
    c.solto_((14, 56, (0.35, -0.75, 0.40), 0.17, 0.009),)
    return c


def raspa(c, ate=46):
    """Os lados na máquina: só a base, sem mecha."""
    return c


def undercut():
    """Raspado dos lados, comprido em cima, caindo para um lado."""
    c = Corte(9, off=0.006)
    k = K_CURTO | {"junta": 0.55}
    for az, el, x, comp in ((-38, 56, 0.70, 0.36), (-24, 60, 0.80, 0.42), (-10, 62, 0.88, 0.45), (5, 62, 0.88, 0.43), (20, 61, 0.80, 0.38), (36, 58, 0.65, 0.31)):
        c.leva(el, [az], (0.60, x, -0.10, 0.66), comp, 0.054, peso=0.85, solta=0.046, rente=0.014, treme=0.3, **k)
    for el, a0, a1, n, comp in ((72, -96, 64, 8, 0.38), (84, 60, 300, 6, 0.36), (64, 74, 286, 11, 0.27), (54, 80, 280, 11, 0.20)):
        c.leva(el, (a0, a1, n), (0.22, 0.75, 0.35, 0.24), comp, 0.052, peso=0.85, solta=0.030, rente=0.012, **k)
    return c


def raspado():
    """Máquina: só a sombra do cabelo."""
    return Corte(2, off=0.009, rasgo=0.90)


def quadrado():
    """Topo reto, alto, e laterais em degradê."""
    c = Corte(4, off=0.007)
    k = {"grossa": 0.55, "junta": 0.10, "cheio": 0.6, "fim": 0.80, "varia": 0.015, "solto": False}
    teto = CENTRO[2] + TAM * 0.60
    for el in range(38, 92, 7):
        n = max(int(24 * math.cos(math.radians(el))), 3)
        for a in np.linspace(-180, 180, n, endpoint=False) + el * 2:
            aa = (a + 180) % 360 - 180
            if el < np.interp(abs(aa), *np.array(BEIRA, float).T) + 5:
                continue
            p, n_ = CABECA.cranio(aa, el)
            q = np.array([p[0] * 1.08, CENTRO[1] + (p[1] - CENTRO[1]) * 1.04, teto + c.g(0.003)])
            c.tufo(np.linspace(p - n_ * 0.004, q, 10), 0.030, 4, **k)
    return c


def espetado():
    """Pontas grossas, todas com o mesmo rumo: para cima e para trás."""
    c = Corte(11)
    k = {"grossa": 0.55, "junta": 0.95, "cheio": 0.16, "fim": 0.02, "varia": 0.10}
    for az, el, f, x, y, z, comp, larg in ((-56, 50, 0.75, -0.10, 0.15, 0.55, 0.26, 0.056), (-36, 57, 0.60, 0.05, 0.10, 0.95, 0.29, 0.062), (-15, 61, 0.50, 0.15, 0.10, 1.10, 0.32, 0.066), (8, 60, 0.50, 0.22, 0.10, 1.05, 0.31, 0.066), (30, 57, 0.60, 0.22, 0.10, 0.85, 0.28, 0.062), (52, 51, 0.75, 0.22, 0.15, 0.50, 0.25, 0.056)):
        c.leva(el, [az], (f, x, y, z), comp, larg, peso=0.12, solta=0.050, rente=0.014, treme=0.4, **k)
    c.leva(76, (-160, 160, 7), (0.40, 0.12, 0.45, 0.85), 0.27, 0.066, peso=0.16, solta=0.044, rente=0.014, **k)
    c.leva(62, (76, 284, 8), (0.70, 0, 0.45, 0.45), 0.29, 0.062, peso=0.15, solta=0.044, rente=0.012, **k)
    c.leva(44, (88, 272, 9), (0.75, 0, 0.40, 0.05), 0.24, 0.054, peso=0.22, solta=0.032, **k)
    c.leva(26, (104, 256, 8), (0.65, 0, 0.35, -0.30), 0.20, 0.048, peso=0.35, solta=0.024, **k)
    c.leva(8, (122, 238, 7), (0.50, 0, 0.15, -0.60), 0.16, 0.044, peso=0.5, solta=0.016, **k)
    for az, el, x, comp in ((-46, 50, 0.10, 0.21), (-24, 53, 0.28, 0.22), (-2, 54, -0.16, 0.22), (20, 53, 0.16, 0.21), (42, 50, -0.05, 0.20)):  # franja em pontas
        c.leva(el, [az], (0.95, x, -0.05, 0.10), comp, 0.042, 4, peso=0.95, solta=0.018, treme=0.3, **k)
    for az, el, comp in ((62, 42, 0.22), (72, 28, 0.19), (80, 40, 0.20)):
        c.leva(el, [az], (0.5, 0, 0.10, -0.45), comp, 0.038, 4, peso=0.7, pares=True, **k)
    return c


def bagunca():
    c = Corte(13)
    k = K_CURTO | {"junta": 0.60, "varia": 0.20}
    for el, n, comp, z in ((86, 5, 0.26, 0.60), (74, 9, 0.29, 0.42), (60, 12, 0.29, 0.18), (46, 13, 0.27, -0.05)):
        for i in range(n):
            a = -180 + 360 * i / n + c.g(8)
            if abs(a) < 58 and el < 60:
                continue
            c.leva(el, [a], (0.9, c.g(0.35), c.g(0.3), z + c.g(0.2)), comp, 0.048, peso=0.75, solta=0.034, onda=0.018, rente=0.010, **k)
    for az, el, x, comp in ((-52, 53, 0.1, 0.27), (-38, 57, -0.25, 0.29), (-22, 60, 0.35, 0.32), (-6, 61, -0.20, 0.32), (10, 60, 0.30, 0.31), (26, 58, -0.15, 0.29), (42, 55, 0.25, 0.27)):
        c.leva(el, [az], (0.95, x, -0.05, 0.42), comp, 0.048, peso=0.95, solta=0.036, onda=0.016, treme=0.6, **k)
    lados(c, 1.12, 0.038, onda=0.012)
    c.solto_((30, 78, (0.7, -0.3, 0.9), 0.20, 0.010), (-40, 74, (-0.8, -0.2, 0.8), 0.19, 0.010), (150, 70, (0.3, 0.8, 0.7), 0.18, 0.010))
    return c


def moicano():
    """Crista alta no meio, lados na máquina."""
    c = Corte(15, off=0.007)
    k = {"grossa": 0.55, "junta": 0.85, "cheio": 0.22, "fim": 0.05, "varia": 0.08}
    for az, el, comp, y, z in ((0, 52, 0.26, -0.35, 1.0), (0, 62, 0.31, -0.15, 1.1), (0, 74, 0.34, 0.05, 1.1), (0, 87, 0.35, 0.25, 1.05), (180, 76, 0.34, 0.45, 0.95), (180, 62, 0.32, 0.70, 0.75), (180, 46, 0.29, 0.90, 0.50), (180, 28, 0.25, 0.95, 0.15), (180, 10, 0.20, 0.75, -0.35), (180, -8, 0.16, 0.40, -0.75)):
        for x in (-0.16, 0.0, 0.16):
            c.leva(el, [az + x * 40], (0.10, x, y, z), comp * (1 if x == 0 else 0.90), 0.052, peso=0.05, solta=0.05, rente=0.014, treme=0.3, **k)
    return c


def franja():
    """Franja reta e lados até a orelha."""
    c = Corte(17)
    k = K_CURTO | {"junta": 0.30, "fim": 0.40, "varia": 0.03}
    c.leva(60, (-54, 54, 11), (0.95, 0, -0.10, 0.30), 0.285, 0.044, peso=0.95, solta=0.030, treme=0.3, **k)
    c.leva(48, (-50, 50, 9), (0.95, 0, -0.10, 0.10), 0.21, 0.040, 4, peso=0.95, solta=0.016, treme=0.3, **k)
    for el, a0, a1, n, comp in ((82, 40, 320, 9, 0.34), (68, 58, 302, 12, 0.34), (50, 62, 298, 13, 0.29), (32, 66, 294, 13, 0.23), (14, 110, 250, 9, 0.18)):
        c.leva(el, (a0, a1, n), (0.45, 0, 0.05, -0.55), comp, 0.046, peso=0.9, solta=0.020, rente=0.008, treme=0.5, **k)
    return c


def cortina():
    """Repartido ao meio, com a franja abrindo para os dois lados."""
    c = Corte(19, beira=BEIRA)
    k = K_LONGO | {"junta": 0.55}
    for az, el, x, comp in ((3, 58, 0.85, 0.40), (10, 62, 0.85, 0.44), (18, 66, 0.80, 0.45), (6, 72, 0.80, 0.46), (30, 64, 0.70, 0.42)):
        c.leva(el, [az], (0.55, x, -0.10, 0.40), comp, 0.050, peso=0.95, solta=0.026, rente=0.012, pares=True, treme=0.3, **k)
    for el, a0, a1, n, comp in ((84, 50, 310, 8, 0.44), (68, 56, 304, 12, 0.42), (50, 62, 298, 13, 0.36), (32, 68, 292, 12, 0.29), (12, 112, 248, 9, 0.22)):
        c.leva(el, (a0, a1, n), (0.45, 0, 0.10, -0.50), comp, 0.048, peso=0.9, solta=0.022, rente=0.008, **k)
    return c


def pixie():
    c = Corte(21)
    k = K_CURTO | {"junta": 0.70}
    for az, el, x, comp in ((-50, 55, 0.55, 0.27), (-36, 59, 0.72, 0.32), (-21, 62, 0.85, 0.35), (-6, 63, 0.90, 0.35), (9, 62, 0.85, 0.32), (24, 60, 0.72, 0.28), (40, 56, 0.5, 0.24)):
        c.leva(el, [az], (0.80, x, -0.10, 0.24), comp, 0.046, peso=0.95, solta=0.024, treme=0.3, **k)
    for el, a0, a1, n, comp in ((82, 50, 310, 8, 0.28), (68, 60, 300, 11, 0.27), (52, 62, 298, 12, 0.24)):
        c.leva(el, (a0, a1, n), (0.45, 0.2, 0.25, -0.25), comp, 0.044, peso=0.88, solta=0.020, **k)
    lados(c, 1.0, 0.034)
    for s in (1, -1):
        c.leva(30, [s * 66], (0.4, 0, -0.1, -0.7), 0.24, 0.026, 4, peso=0.9, solta=0.012, **k)
    return c


def mullet():
    """Curto na frente, comprido na nuca."""
    c = bagunca()
    k = K_LONGO
    for el, a0, a1, n, comp in ((40, 126, 234, 7, 0.52), (22, 122, 238, 8, 0.50), (4, 128, 232, 8, 0.44), (-14, 140, 220, 6, 0.36)):
        c.leva(el, (a0, a1, n), (0.40, 0, 0.20, -0.70), comp, 0.048, peso=0.85, solta=0.028, ajusta=folga_nos_ombros(0.050), onda=0.012, **k)
    return c


# ---------------------------------------------------------------- médios e longos
def chanel():
    """Reto na altura do queixo."""
    c = Corte(23, beira=BEIRA)
    k = K_LONGO | {"junta": 0.28, "fim": 0.42, "varia": 0.02}
    c.leva(61, (-46, 30, 8), (0.90, 0.45, -0.10, 0.28), 0.30, 0.044, peso=0.95, solta=0.028, treme=0.3, **k)
    for el, a0, a1, n, comp in ((84, 40, 320, 9, 0.56), (70, 52, 308, 13, 0.54), (54, 58, 302, 14, 0.49), (38, 62, 298, 14, 0.43), (20, 70, 290, 13, 0.36)):
        c.leva(el, (a0, a1, n), (0.45, 0, 0.0, -0.40), comp, 0.050, peso=0.95, solta=0.034, rente=0.010, treme=0.4, **k)
    return c


def longo():
    """Liso e comprido, repartido de lado."""
    c = Corte(25, beira=BEIRA)
    k = K_LONGO | {"varia": 0.06}
    aj = folga_nos_ombros(0.052)
    for az, el, x, comp in ((-36, 57, -0.55, 0.40), (-20, 61, -0.60, 0.44), (-4, 62, 0.62, 0.42), (9, 62, 0.72, 0.44), (22, 61, 0.72, 0.42), (38, 57, 0.6, 0.38)):
        c.leva(el, [az], (0.60, x, -0.05, 0.36), comp, 0.050, peso=1.0, solta=0.020, rente=0.012, treme=0.3, ajusta=aj, **k)
    for el, a0, a1, n, comp in ((84, 40, 320, 9, 1.20), (70, 54, 306, 13, 1.16), (54, 60, 300, 14, 1.08), (36, 66, 294, 14, 1.00), (16, 100, 260, 10, 0.90)):
        c.leva(el, (a0, a1, n), para_tras(), comp, 0.054, peso=1.25, solta=0.016, rente=0.008, treme=0.5, ajusta=aj, **k)
    for az, comp in ((58, 0.62), (65, 0.74)):  # duas mechas pela frente
        c.leva(42, [az], (0.45, 0.10, -0.30, -0.50), comp, 0.036, 4, peso=1.2, solta=0.014, rente=0.012, pares=True, treme=0.4, ajusta=aj, **k)
    return c


def ondulado():
    c = Corte(27, beira=BEIRA)
    k = K_LONGO | {"varia": 0.10}
    aj = folga_nos_ombros(0.055)
    for az, el, x, comp in ((-36, 58, -0.45, 0.50), (-20, 62, -0.40, 0.56), (2, 62, 0.70, 0.58), (16, 62, 0.75, 0.56), (32, 59, 0.65, 0.52)):
        c.leva(el, [az], (0.70, x, -0.05, 0.42), comp, 0.050, peso=1.0, solta=0.022, rente=0.012, onda=0.030, treme=0.4, ajusta=aj, **k)
    for el, a0, a1, n, comp in ((84, 40, 320, 9, 0.86), (70, 54, 306, 13, 0.84), (54, 60, 300, 14, 0.78), (36, 66, 294, 14, 0.70), (16, 100, 260, 10, 0.60)):
        c.leva(el, (a0, a1, n), para_tras(0.45, -0.35, 0.55), comp, 0.054, peso=1.15, solta=0.024, rente=0.010, onda=0.036, ajusta=aj, **k)
    return c


def jogado():
    """Longo, todo para um lado, cobrindo parte do rosto."""
    c = Corte(29, beira=BEIRA)
    k = K_LONGO
    aj = folga_nos_ombros(0.052)
    for az, el, x, comp in ((-44, 54, 0.75, 0.60), (-30, 58, 0.85, 0.70), (-15, 61, 0.90, 0.78), (0, 62, 0.90, 0.80), (15, 61, 0.85, 0.78), (30, 58, 0.75, 0.74), (45, 55, 0.6, 0.70)):
        c.leva(el, [az], (0.80, x, -0.10, 0.40), comp, 0.052, peso=0.92, solta=0.036, rente=0.012, treme=0.3, ajusta=aj, **k)
    for el, a0, a1, n, comp in ((82, -80, 80, 8, 0.90), (72, 60, 200, 8, 0.92), (56, 60, 200, 9, 0.90), (38, 64, 190, 9, 0.84), (18, 100, 180, 6, 0.72)):
        c.leva(el, (a0, a1, n), (0.35, 0.45, 0.02, -0.25), comp, 0.052, peso=0.92, solta=0.032, rente=0.010, ajusta=aj, **k)
    c.leva(62, (200, 300, 7), (0.30, 0.55, 0.45, -0.20), 0.30, 0.044, peso=0.85, solta=0.012, **k)
    lados(c, 0.8)
    return c


def selvagem():
    """Juba grande e desfiada, em camadas."""
    c = Corte(31)
    k = {"grossa": 0.48, "junta": 0.86, "cheio": 0.22, "fim": 0.03, "varia": 0.16}
    aj = folga_nos_ombros(0.060)
    for az, el, x, comp in ((-50, 52, -0.25, 0.30), (-32, 57, -0.35, 0.36), (-14, 60, 0.35, 0.38), (4, 61, -0.28, 0.38), (22, 59, 0.40, 0.36), (42, 55, 0.25, 0.32)):
        c.leva(el, [az], (0.95, x, -0.10, 0.50), comp, 0.050, peso=0.85, solta=0.040, rente=0.012, treme=0.4, **k)
    c.leva(80, (-160, 160, 8), (0.75, 0, 0.35, 0.60), 0.42, 0.060, peso=0.55, solta=0.05, rente=0.014, **k)
    for el, f, z, comp, n in ((66, 0.85, 0.35, 0.48, 12), (50, 0.85, 0.05, 0.56, 13), (34, 0.80, -0.15, 0.60, 13), (18, 0.70, -0.35, 0.62, 11), (0, 0.55, -0.55, 0.58, 9)):
        a0 = 62 if el > 20 else 108
        c.leva(el, (a0, 360 - a0, n), (f, 0, 0.20, z), comp, 0.058, peso=0.60, solta=0.050, rente=0.012, onda=0.014, ajusta=aj, **k)
    return c


def corvo():
    """Preto repicado: franja sobre um olho e pontas na nuca."""
    c = Corte(33)
    k = {"grossa": 0.46, "junta": 0.88, "cheio": 0.24, "fim": 0.03, "varia": 0.12}
    for az, el, x, comp in ((-56, 53, 0.30, 0.31), (-42, 57, 0.55, 0.36), (-27, 60, 0.72, 0.40), (-12, 62, 0.75, 0.41), (3, 62, 0.62, 0.38), (18, 61, -0.12, 0.33), (33, 58, 0.25, 0.33), (48, 55, 0.20, 0.31)):
        c.leva(el, [az], (0.95, x, -0.08, 0.40), comp, 0.048, peso=0.95, solta=0.034, rente=0.010, treme=0.4, **k)
    c.leva(80, (60, 300, 8), (0.65, 0, 0.25, 0.40), 0.34, 0.054, peso=0.75, solta=0.036, rente=0.012, **k)
    for el, z, comp, n in ((64, 0.05, 0.36, 11), (46, -0.20, 0.34, 12), (28, -0.40, 0.31, 11), (10, -0.60, 0.28, 9), (-8, -0.75, 0.24, 7)):
        a0 = 62 if el > 20 else 112
        c.leva(el, (a0, 360 - a0, n), (0.65, 0, 0.15, z), comp, 0.048, peso=0.75, solta=0.028, rente=0.010, **k)
    for az, comp in ((60, 0.40), (67, 0.36)):
        c.leva(38, [az], (0.50, 0, -0.15, -0.5), comp, 0.030, 4, peso=0.92, solta=0.018, pares=True, **k)
    return c


def ventania():
    """Tudo soprado para o mesmo lado."""
    c = Corte(35)
    k = {"grossa": 0.46, "junta": 0.80, "cheio": 0.26, "fim": 0.04, "varia": 0.12}
    v = (1.6, 0.5, 0.35)
    for az, el, comp in ((-54, 52, 0.40), (-38, 57, 0.46), (-22, 60, 0.50), (-6, 61, 0.50), (10, 60, 0.46), (26, 58, 0.42), (42, 55, 0.36)):
        c.leva(el, [az], (0.70, 0.75, 0.05, 0.60), comp, 0.052, peso=0.55, solta=0.044, rente=0.012, treme=0.4, vento=v, **k)
    c.leva(80, (-160, 160, 8), (0.35, 0.80, 0.25, 0.50), 0.48, 0.056, peso=0.45, solta=0.046, rente=0.014, vento=v, **k)
    c.leva(62, (70, 290, 11), (0.35, 0.75, 0.35, 0.10), 0.42, 0.052, peso=0.55, solta=0.034, rente=0.010, vento=v, **k)
    c.leva(44, (70, 290, 11), (0.35, 0.65, 0.35, -0.20), 0.34, 0.048, peso=0.6, solta=0.026, vento=v, **k)
    lados(c, 1.0)
    return c


def navalha():
    """Um lado curto, o outro em ponta até o queixo."""
    c = Corte(37)
    k = {"grossa": 0.42, "junta": 0.80, "cheio": 0.34, "fim": 0.04, "varia": 0.05}
    for az, el, x, comp in ((-40, 56, 0.70, 0.40), (-25, 60, 0.80, 0.48), (-10, 62, 0.85, 0.54), (5, 62, 0.80, 0.56), (20, 60, 0.70, 0.56), (35, 58, 0.55, 0.54), (50, 54, 0.40, 0.52)):
        c.leva(el, [az], (0.75, x, -0.12, 0.30), comp, 0.048, peso=0.95, solta=0.026, rente=0.010, treme=0.2, **k)
    for el, a0, a1, n, comp in ((80, -70, 90, 7, 0.58), (68, 62, 180, 8, 0.52), (52, 62, 176, 9, 0.46), (34, 66, 172, 9, 0.38), (14, 106, 170, 5, 0.27)):
        c.leva(el, (a0, a1, n), (0.40, 0.25, -0.12, -0.35), comp, 0.046, peso=0.95, solta=0.022, rente=0.009, treme=0.3, **k)
    c.leva(66, (180, 300, 8), (0.25, 0.45, 0.50, -0.20), 0.26, 0.042, peso=0.85, solta=0.012, **k)
    lados(c, 0.75, 0.032)
    return c


# ---------------------------------------------------------------- presos
def base_presa(c, alvo, alto=0.014, frente=True):
    beira = lambda a: float(np.interp(abs(a), (0, 40, 62, 80, 98, 130, 180), (52, 46, 29, 11, 0, -20, -32)))  # noqa: E731
    for az in np.linspace(-172, 172, 27):
        if abs(az) > 7 or not frente:
            c.puxa(alvo, az, beira(az), alto + abs(c.g(0.004)), 0.046)
    for az, el in ((-24, 68), (0, 72), (24, 68), (-60, 60), (60, 60), (-100, 52), (100, 52), (-140, 36), (140, 36)):
        c.puxa(alvo, az, el, alto + 0.012, 0.056)


def franja_solta(c, k=None):
    f = k or {"grossa": 0.40, "junta": 0.62, "cheio": 0.34, "fim": 0.08, "varia": 0.08}
    for az, el, x, comp, larg in ((24, 60, -0.80, 0.30, 0.046), (14, 62, -0.82, 0.34, 0.048), (2, 62, -0.76, 0.35, 0.048), (-12, 60, -0.62, 0.33, 0.046), (-26, 56, -0.50, 0.30, 0.044), (32, 58, 0.72, 0.24, 0.044), (42, 54, 0.60, 0.24, 0.042)):
        c.leva(el, [az], (0.85, x, 0.02, 0.42), comp, larg, peso=0.92, solta=0.032, rente=0.012, treme=0.2, **f)
    for az, comp, larg in ((60, 0.44, 0.030), (67, 0.52, 0.032)):
        c.leva(40, [az], (0.55, 0.10, -0.16, -0.40), comp, larg, 4, peso=0.92, solta=0.022, rente=0.016, pares=True, **f)


def rabo():
    """Rabo de cavalo alto."""
    c = Corte(11, 0.88, BEIRA)
    p, n = CABECA.cranio(180, 38)
    no = p + n * 0.030
    base_presa(c, no)
    c.anel_(no, (0, 0.95, 0.22))
    c.cauda(no, (0, 0.95, 0.22), 0.96, ajusta=folga_nos_ombros(0.045))
    franja_solta(c)
    return c


def samurai():
    """Todo puxado para um coque no alto."""
    c = Corte(39, 0.88)
    p, n = CABECA.cranio(180, 66)
    no = p + n * 0.026
    base_presa(c, no, 0.010)
    c.anel_(no, n, 0.034, 0.012)
    k = {"grossa": 0.55, "junta": 0.4, "cheio": 0.5, "fim": 0.5, "varia": 0.02, "solto": False}
    u, v = c.anel_(no + n * 0.010, n, 0.030, 0.010, 1)
    for i in range(9):
        a = 2 * math.pi * i / 9
        d = u * math.cos(a) + v * math.sin(a)
        t = np.linspace(0, 1, 16)[:, None]
        c.tufo(no + n * (0.012 + 0.085 * np.sin(t * math.pi * 0.92)) + d * 0.058 * np.sin(t * math.pi) + d * 0.010, 0.034, 4, **k)
    c.leva(56, (-30, 30, 2), (0.9, 0.3, -0.1, 0.4), 0.26, 0.012, 2, peso=0.95, solta=0.03, **K_CURTO)
    return c


def coque():
    """Dois coques, um de cada lado."""
    c = Corte(41, 0.88, BEIRA)
    k = {"grossa": 0.55, "junta": 0.4, "cheio": 0.5, "fim": 0.5, "varia": 0.02, "solto": False}
    for s in (1, -1):
        p, n = CABECA.cranio(s * 116, 58)
        no = p + n * 0.018
        for az in np.linspace(8, 176, 14):
            el = float(np.interp(az, (0, 40, 62, 80, 98, 130, 180), (52, 46, 29, 11, 0, -20, -32)))
            c.puxa(no, s * az, el, 0.012, 0.046)
        for az, el in ((14, 72), (40, 66), (175, 60), (175, 20), (150, 0)):
            c.puxa(no, s * az, el, 0.016, 0.050)
        u, v = c.anel_(no, n, 0.046, 0.014, 1)
        for i in range(12):
            a = 2 * math.pi * i / 12
            d, e = u * math.cos(a) + v * math.sin(a), u * math.cos(a + 1.1) + v * math.sin(a + 1.1)
            t = np.linspace(0, 1, 18)[:, None]
            c.tufo(no + n * (0.006 + 0.088 * np.sin(t * math.pi * 0.62)) + (d * (1 - t) + e * t) * (0.072 * np.cos(t * math.pi * 0.44)), 0.034, 4, **k)
    franja_solta(c)
    return c


def maria():
    """Duas marias-chiquinhas."""
    c = Corte(43, 0.88, BEIRA)
    for s in (1, -1):
        p, n = CABECA.cranio(s * 108, 40)
        no = p + n * 0.024
        for az in np.linspace(8, 176, 14):
            el = float(np.interp(az, (0, 40, 62, 80, 98, 130, 180), (52, 46, 29, 11, 0, -20, -32)))
            c.puxa(no, s * az, el, 0.012, 0.046)
        for az, el in ((10, 74), (30, 66), (176, 66), (176, 30), (150, 0)):
            c.puxa(no, s * az, el, 0.018, 0.052)
        c.anel_(no, (s * 0.9, 0.30, 0.25), 0.036, 0.013)
        c.cauda(no, (s * 0.9, 0.30, 0.25), 0.78, 0.042, 0.046, 0.26, ((0.0, 1), (0.5, 5), (0.95, 7)), folga_nos_ombros(0.05), 0.03)
    franja_solta(c)
    return c


def tranca():
    """Trança grossa caindo por cima do ombro."""
    c = Corte(45, 0.88, BEIRA)
    p, n = CABECA.cranio(150, -14)
    no = p + n * 0.020
    base_presa(c, no, 0.016)
    a = np.array([no, no + [0.05, 0.02, -0.08], [0.150, 0.03, 2.50], [0.185, -0.10, 2.40], [0.165, -0.155, 2.24], [0.140, -0.160, 2.04]])
    c.tranca_(folga_nos_ombros(0.050)(curva(a, 60)), 0.044)
    franja_solta(c)
    return c


def boxeadora():
    """Duas tranças rentes, da testa à nuca."""
    c = Corte(47, off=0.006)
    for s in (1, -1):
        pts = []
        for az, el in ((16, 50), (22, 64), (40, 78), (110, 74), (138, 52), (148, 28), (152, 4), (154, -18)):
            p, n = CABECA.cranio(s * az, el)
            pts.append(p + n * 0.020)
        fim = pts[-1]
        pts += [fim + [s * 0.02, 0.01, -0.12], fim + [s * 0.03, -0.01, -0.28], fim + [s * 0.03, -0.02, -0.46]]
        c.tranca_(folga_nos_ombros(0.045)(curva(pts, 90)), 0.030, afina=0.7)
        for az, el in ((30, 48), (44, 42), (58, 30), (74, 14), (92, 4), (112, -8), (130, -18)):  # entra na trança
            alvo = min(pts[:8], key=lambda q: np.linalg.norm(q - CABECA.cranio(s * az, el + 24)[0]))
            c.puxa(alvo, s * az, el, 0.008, 0.036, 4)
    return c


def nago():
    """Tranças rentes em linhas, soltas atrás."""
    c = Corte(49, off=0.005)
    for x in np.linspace(-0.86, 0.86, 9):
        pts = []
        for t in np.linspace(0, 1, 12):
            a = math.radians(60 + 150 * t)  # do alto da testa até a nuca, por cima
            way = np.array([x * 0.78 * math.sin(a * 0.9 + 0.2), -math.cos(math.radians(38 + 150 * t)), math.sin(math.radians(38 + 150 * t))])
            way /= np.linalg.norm(way)
            hit = CABECA.raio.ray_cast(Vector(CENTRO + way), Vector(-way), 1.0)
            if hit[0]:
                pts.append(np.array(hit[0]) + np.array(hit[1]) * 0.017)
        fim = pts[-1]
        pts += [fim + [x * 0.02, 0.03, -0.10], fim + [x * 0.04, 0.03, -0.24], fim + [x * 0.05, 0.02, -0.38]]
        c.tranca_(folga_nos_ombros(0.04)(curva(pts, 90)), 0.024, afina=0.75, ponta=0.05, anel=False)
    return c


def trancinhas():
    """Box braids compridas."""
    c = Corte(51, off=0.005, beira=BEIRA)
    aj = folga_nos_ombros(0.045)
    for el, a0, a1, n, comp in ((58, -40, 40, 6, 0.50), (74, -170, 170, 7, 0.80), (56, 56, 304, 10, 0.80), (38, 62, 298, 11, 0.76), (20, 74, 286, 10, 0.70), (0, 116, 244, 7, 0.60)):
        for az in np.linspace(a0, a1, n):
            ff, _, yy, zz = para_tras(0.5, -0.25, 0.7)(az)
            f = rumo_(az) * ff + np.array([(0.9 if az > 0 else -0.9) * (abs(az) < 45), yy, 0.10 if abs(az) < 45 else zz])
            c.tranca_(aj(CABECA.guia(az, el, f, comp, 1.15, 0.014, rente=0.012)), 0.0180, afina=0.85, ponta=0.03, voltas=comp / 0.115, anel=False)
    return c


def dread():
    c = Corte(53, off=0.005)
    aj = folga_nos_ombros(0.045)
    k = {"grossa": 0.95, "cheio": 0.15, "fim": 0.55}
    for el, a0, a1, n, comp in ((56, -46, 46, 6, 0.40), (74, -170, 170, 9, 0.62), (56, 56, 304, 11, 0.62), (38, 62, 298, 12, 0.58), (20, 70, 290, 11, 0.52), (2, 114, 246, 8, 0.44)):
        for az in np.linspace(a0, a1, n) + c.g(3):
            ff, _, yy, zz = para_tras(0.65, -0.15, 0.6)(az)
            f = rumo_(az) * ff + np.array([(0.85 if az > 0 else -0.85) * (abs(az) < 48), yy, 0.22 if abs(az) < 48 else zz])
            p = aj(CABECA.guia(az, el, f, comp * (1 + c.g(0.08)), 1.05, 0.020, 0.012, az, rente=0.014))
            idx = len(c.tufos)
            c.tufos.append({"p": refaz(p, 40), "solto": True, "peso": 0.03})
            p = refaz(p, 24) + c.rnd.normal(0, 0.0022, (24, 3))
            for vira in (0, math.pi):  # frente e costas: um rolinho cheio
                c.fita(p, 0.0165 * (1 + c.g(0.1)), torce=vira, tufo=idx, escuro=c.rnd.uniform(-0.05, 0.12) + (0.1 if vira else 0), seg=12, **k)
    return c


def cacheado():
    c = Corte(55)
    for el, n, comp in ((86, 5, 0.19), (72, 11, 0.21), (56, 15, 0.21), (40, 16, 0.20), (24, 14, 0.18), (8, 10, 0.16), (-10, 7, 0.13)):
        for az in np.linspace(-180, 180, n, endpoint=False) + el * 2:
            aa = (az + 180) % 360 - 180
            if el < np.interp(abs(aa), *np.array(BEIRA, float).T) + 1 or (68 < abs(aa) < 108 and el < 16):
                continue
            frente = abs(aa) < 56
            p = CABECA.guia(aa, el, rumo_(aa) * 0.95 + np.array([c.g(0.25), 0, 0.50 if el > 50 else 0.10]), comp * (1.15 if frente else 1), 0.85, 0.034, rente=0.014)
            c.cacho(p, 0.019, 2.6, 0.021)
    return c


def black():
    """Redondo e cheio."""
    c = Corte(57)
    r0 = TAM * 0.66
    dirs = []
    for az in np.linspace(-62, 62, 15):  # a beira da testa
        p = CABECA.guia(az, float(np.interp(abs(az), *np.array(BEIRA, float).T)) + 2, rumo_(az) + np.array([0, 0, 0.9]), 0.11, 0.2, 0.03, rente=0.012)
        c.cacho(p, 0.022, 1.8, 0.020, solto=False, fitas=2)
    for i in range(330):  # espalha por igual na esfera
        z = 1 - 2 * (i + 0.5) / 330
        a = i * 2.39996
        dirs.append((math.sqrt(1 - z * z) * math.cos(a), math.sqrt(1 - z * z) * math.sin(a), z))
    for w in dirs:
        w = np.array(w)
        az, el = math.degrees(math.atan2(w[0], -w[1])), math.degrees(math.asin(w[2]))
        if el < np.interp(abs(az), *np.array(BEIRA, float).T) - 6 or (66 < abs(az) < 108 and el < 8):
            continue
        p, n = CABECA.cranio(az, max(el, float(np.interp(abs(az), *np.array(BEIRA, float).T))))
        q = CENTRO + [0, 0.02, 0.03] + w * r0 * [1, 1, 0.98] * (1 + c.g(0.03))
        t = np.linspace(0.35, 1, 14)[:, None]
        c.cacho(p * (1 - t) + q * t, 0.022, 2.2, 0.020, solto=False, fitas=2)
    return c


def viking():
    """Lados raspados, topo trançado para trás."""
    c = Corte(59, off=0.007)
    p, n = CABECA.cranio(180, 30)
    no = p + n * 0.024
    for az, el in [(a, 54) for a in np.linspace(-46, 46, 9)] + [(-64, 60), (64, 60), (-90, 58), (90, 58), (-118, 54), (118, 54), (-20, 72), (20, 72), (0, 84), (-150, 50), (150, 50)]:
        c.puxa(no, az, el, 0.020, 0.048)
    c.anel_(no, (0, 0.95, -0.1), 0.040, 0.013)
    pts = [no, no + [0, 0.10, -0.06], no + [0, 0.12, -0.22], no + [0.02, 0.10, -0.42], no + [0.03, 0.10, -0.62]]
    c.tranca_(folga_nos_ombros(0.05)(curva(pts, 60)), 0.042, afina=0.6)
    for s in (1, -1):  # trancinha fina de cada lado
        a, b = CABECA.cranio(s * 60, 40)
        q = [a + b * 0.014, CABECA.cranio(s * 82, 34)[0] + [s * 0.016, 0, 0], CABECA.cranio(s * 118, 20)[0] + [s * 0.016, 0.012, 0], CABECA.cranio(s * 140, -8)[0] + [s * 0.02, 0.02, 0], CABECA.cranio(s * 146, -20)[0] + [s * 0.05, 0.03, -0.14], CABECA.cranio(s * 146, -20)[0] + [s * 0.06, 0.02, -0.32]]
        c.tranca_(folga_nos_ombros(0.045)(curva(q, 60)), 0.017, afina=0.8, ponta=0.05)
    return c


def juba():
    """Grande, embaraçado, de quem nunca viu um pente."""
    c = Corte(61)
    k = {"grossa": 0.46, "junta": 0.70, "cheio": 0.24, "fim": 0.08, "varia": 0.22}
    aj = folga_nos_ombros(0.065)
    for az, el, x, comp in ((-48, 53, -0.45, 0.42), (-28, 58, -0.55, 0.50), (-8, 61, -0.60, 0.52), (10, 61, 0.60, 0.52), (30, 58, 0.55, 0.50), (50, 53, 0.40, 0.42)):
        c.leva(el, [az], (0.80, x, 0.0, 0.50), comp, 0.052, peso=0.82, solta=0.046, rente=0.014, onda=0.030, ajusta=aj, **k)
    for el, f, z, comp, n in ((82, 0.6, 0.40, 0.60, 8), (66, 0.8, 0.20, 0.66, 12), (50, 0.8, 0.0, 0.72, 13), (34, 0.75, -0.20, 0.74, 13), (18, 0.65, -0.4, 0.72, 11), (0, 0.5, -0.6, 0.66, 9)):
        a0 = 40 if el > 70 else 60 if el > 20 else 106
        c.leva(el, (a0, 360 - a0, n), (f, 0, 0.15, z), comp, 0.056, peso=0.70, solta=0.050, rente=0.014, onda=0.040, ajusta=aj, **k)
    return c


FEITOS = {k: v for k, v in globals().items() if callable(v) and getattr(v, "__module__", "") == __name__ and k in (
    "curto social topete undercut raspado franja bagunca espetado moicano mullet samurai rabo chanel ondulado longo tranca maria coque cacheado black dread nago "
    "cortina pixie jogado quadrado boxeadora trancinhas selvagem corvo ventania navalha viking juba"
).split()}


def main(nomes):
    for n in nomes or FEITOS:
        limpa()
        r = FEITOS[n]()
        c, mais = r if isinstance(r, tuple) else (r, {})
        grava_cabelo(f"cabelo-{n}", c, **mais)


if __name__ == "__main__":
    main(sys.argv[1:])
