"""python fio_textura.py <saida.png> — a pintura que todo cabelo usa, da raiz (cima) à ponta (baixo).

Vermelho: tom do fio. Verde: riscos de brilho. Azul: onde cada fio termina, para a ponta sair desfiada.
Emenda dos lados, então a mecha pode começar em qualquer lugar.
"""

import sys

import numpy as np
from PIL import Image, ImageFilter

W, H = 1024, 1024
rnd = np.random.default_rng(12)
u = (np.arange(W) + 0.5) / W
v = ((np.arange(H) + 0.5) / H)[:, None]


def passo(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def pincelada(c, larg, v0, v1, onda, fase, macio):
    """Um traço vertical: começa e termina em ponta e ondula de leve."""
    meio = c + onda * np.sin(v * 5 + fase)
    d = np.abs((u[None] - meio + 0.5) % 1 - 0.5)
    cheio = passo(v0, v0 + 0.16, v) * (1 - passo(v1 - 0.22, v1, v))
    w = larg * np.maximum(cheio, 0.0)
    return np.clip((w - d) / macio + 0.5, 0, 1) * (cheio > 0)


tom = np.full((H, W), 0.60)
for larg, n, forca, macio in ((0.050, 16, 0.10, 0.012), (0.018, 46, 0.15, 0.004), (0.006, 110, 0.20, 0.0016), (0.0024, 170, 0.30, 0.0011)):
    for _ in range(n):
        a = rnd.uniform(-0.15, 0.55)
        k = pincelada(rnd.uniform(), larg * rnd.uniform(0.6, 1.4), a, a + rnd.uniform(0.45, 1.1), 0.004, rnd.uniform(0, 6), macio)
        alvo = tom + forca * (1 if rnd.uniform() > 0.52 else -1.15)
        tom = tom * (1 - k * 0.8) + alvo * k * 0.8
tom = np.clip(tom, 0.05, 1)
tom *= 0.80 + 0.20 * passo(0.0, 0.18, v)  # a raiz fecha

luz = np.zeros((H, W))
for _ in range(74):
    c, a = rnd.uniform(), rnd.normal(0.20, 0.035)
    k = pincelada(c, rnd.choice([0.0022, 0.005, 0.011], p=[0.45, 0.35, 0.20]) * rnd.uniform(0.7, 1.4), a, a + rnd.uniform(0.18, 0.36), 0.003, rnd.uniform(0, 6), 0.0016)
    luz = np.maximum(luz, k * rnd.uniform(0.55, 1.0))
for _ in range(26):  # um segundo brilho, fraco, perto do meio
    a = rnd.normal(0.56, 0.05)
    luz = np.maximum(luz, pincelada(rnd.uniform(), rnd.uniform(0.0015, 0.005), a, a + rnd.uniform(0.12, 0.24), 0.003, rnd.uniform(0, 6), 0.0016) * 0.45)

fim = np.zeros(W)
x = 0
while x < W:  # cada fio acaba numa altura; dentro dele, em ponta
    n = int(rnd.choice([10, 18, 30, 46]) * rnd.uniform(0.7, 1.3))
    alto = rnd.uniform(0.15, 1.0)
    t = np.linspace(-1, 1, n)
    fim[x : x + n] = (alto * (1 - np.abs(t) ** 1.5 * 0.75))[: W - x]
    x += n
fim = np.tile(fim, (H, 1))
out = np.stack([tom, luz, fim], -1)
Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)).save(sys.argv[1])
