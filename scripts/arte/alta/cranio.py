"""A cabeça que recebe o cabelo: onde fica a superfície e por onde passa cada mecha."""

from oficina import *  # noqa: F403


class Cabeca:
    """Serve para as nossas e para a de um modelo trazido de fora. Medidas com Z para cima e frente em -Y."""

    def __init__(self, verts, faces, nela, centro, tam, queixo):
        self.verts, self.faces, self.nela = np.asarray(verts, float), faces, np.asarray(nela, bool)
        self.centro, self.tam, self.queixo = np.asarray(centro, float), float(tam), float(queixo)
        self.raio = BVHTree.FromPolygons([tuple(v) for v in self.verts], faces)
        self.obst = [self.raio]

    def cranio(self, az, el):
        """Ponto e direção na cabeça; az 0 é a frente e cresce para a esquerda dela; el 90 é o alto."""
        a, e = math.radians(az), math.radians(el)
        way = np.array([math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)])
        hit = self.raio.ray_cast(Vector(self.centro + way * 1.0), Vector(-way), 1.0)
        return (np.array(hit[0]), np.array(hit[1])) if hit[0] else (self.centro + way * 0.15, way)

    def desvia_de(self, obj):
        """O cabelo também cai por cima desta peça."""
        self.obst.append(BVHTree.FromPolygons([tuple(p) for p in pontos(obj)], [tuple(p.vertices) for p in obj.data.polygons]))

    def guia(self, az, el, rumo, comp, peso=0.3, solta=0.02, onda=0.0, fase=0.0, passos=26, vento=(0, 0, 0), rente=0.010):
        """O caminho de uma mecha: `rumo` é a direção de saída (x, y, z); `peso` puxa para baixo; negativo ergue."""
        p, n = self.cranio(az, el)
        d = np.asarray(rumo, float)
        d = d - n * min(d @ n, 0)
        d /= np.linalg.norm(d)
        path = [p - n * 0.004]
        step = comp / passos
        q = p + n * rente
        for i in range(passos):
            t = i / passos
            d = d + np.array([0, 0, -peso]) * (0.25 + t) * 0.30 + np.asarray(vento) * t * 0.12
            d /= np.linalg.norm(d)
            q = q + d * step
            lift = rente + solta * min(t * 2.2, 1)
            for tree in self.obst:
                at, m, _, _ = tree.find_nearest(Vector(q))
                if at is None:
                    continue
                m = np.array(m)
                gap = (q - np.array(at)) @ m
                if gap < lift and np.linalg.norm(q - np.array(at)) < 0.16:
                    q = np.array(at) + m * lift
                    d = d - m * min(d @ m, 0)
                    d /= np.linalg.norm(d) + 1e-9
            path.append(q.copy())
        path = np.array(path)
        for _ in range(3):
            path[1:-1] = (path[:-2] + 2 * path[1:-1] + path[2:]) / 4
        if onda:
            t = np.linspace(0, 1, len(path))
            tang = np.gradient(path, axis=0)
            tang /= np.linalg.norm(tang, axis=1, keepdims=True) + 1e-9
            side = np.cross(tang, path - self.centro)
            side /= np.linalg.norm(side, axis=1, keepdims=True) + 1e-9
            path = path + side * (np.sin(t * 7 + fase) * onda * t)[:, None]
        return path
