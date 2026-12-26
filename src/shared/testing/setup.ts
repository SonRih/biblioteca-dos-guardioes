import '@testing-library/jest-dom/vitest';

import { cleanup, configure } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// As páginas são carregadas sob demanda (lazy). No primeiro teste de cada
// arquivo, o Vite ainda transforma o módulo da rota, e com a suíte rodando em
// paralelo isso passa de 1 s (o padrão do findBy/waitFor): o teste falhava
// por tempo, não por comportamento. 5 s só pesa quando algo realmente não aparece.
configure({ asyncUtilTimeout: 5000 });

// São centenas de imagens, e cada uma vira um módulo a carregar. O jsdom não desenha: nos testes de tela a
// lista fica vazia, e quem confere se todo desenho existe é `catalog-art.test.ts`, pelos manifestos.
vi.mock('../../features/characters/art-files', () => ({ FILES: {} }));
vi.mock('../../features/characters/model-files', () => ({ MODELS: {} }));

// O jsdom não rola a página.
Element.prototype.scrollIntoView = () => undefined;

afterEach(() => {
  cleanup();
});
