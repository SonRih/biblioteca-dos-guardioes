"""PESSOA=<nome> python -B cabeleira.py <saida.npz> [cabeca.npz corpo] — penteia um personagem, sem refazer o resto.

Com `cabeca.npz` (o que `base.py` escreve), penteia a skin base no corpo `m` ou `f`.
"""

import importlib
import time

from fios import *  # noqa: F403

t0 = time.time()
limpa()
nome = PESSOA or "base"
mod = importlib.import_module(f"p_{nome}")
if PESSOA:
    c, cab = mod.cabelos(), MINHA
else:
    cab = mod.cabeca(np.load(sys.argv[2]))
    c = mod.cabelos(cab, sys.argv[3])
h = c.pronto(getattr(mod, "CORRENTES", 22), getattr(mod, "JUNTAS", 4))
sai = {f"cabelo_{k}": v for k, v in h.items()}
if hasattr(mod, "barba"):
    from pessoa import _perto

    b = mod.barba().pronto(1)
    d, i = _perto.query(b["co"], 6)
    w = 1 / (d + 0.004)
    w /= w.sum(1, keepdims=True)
    sai |= {f"barba_{k}": v for k, v in b.items()}
    sai |= {f"barba_x_{n}": (MOVE[n][i] * w[..., None]).sum(1) for n in EXPR}
np.savez_compressed(sys.argv[1], centro=cab.centro, tam=cab.tam, queixo=cab.queixo, **sai)
print("PENTEOU", nome, len(h["tri"]), "triângulos", len(h["correntes"]), "correntes", len(c.tufos), "tufos", round(time.time() - t0, 1), "s")
