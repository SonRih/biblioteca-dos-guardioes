"""PESSOA=<nome> python -B cabeleira.py <saida.npz> — penteia um personagem, sem refazer o resto do modelo."""

import importlib
import time

from fios import *  # noqa: F403
from pessoa import _perto

t0 = time.time()
limpa()
mod = importlib.import_module(f"p_{PESSOA}")
c = mod.cabelos()
h = c.pronto(getattr(mod, "CORRENTES", 22), getattr(mod, "JUNTAS", 4))
sai = {f"cabelo_{k}": v for k, v in h.items()}
if hasattr(mod, "barba"):
    b = mod.barba().pronto(1)
    d, i = _perto.query(b["co"], 6)
    w = 1 / (d + 0.004)
    w /= w.sum(1, keepdims=True)
    sai |= {f"barba_{k}": v for k, v in b.items()}
    sai |= {f"barba_x_{n}": (MOVE[n][i] * w[..., None]).sum(1) for n in EXPR}
np.savez_compressed(sys.argv[1], centro=CENTRO, tam=TAM, queixo=QUEIXO, **sai)
print("PENTEOU", PESSOA, len(h["tri"]), "triângulos", len(h["correntes"]), "correntes", len(c.tufos), "tufos", round(time.time() - t0, 1), "s")
