import '@testing-library/jest-dom/vitest';

import { cleanup, configure } from '@testing-library/react';
import { afterEach } from 'vitest';

// As páginas são carregadas sob demanda (lazy). No primeiro teste de cada
// arquivo, o Vite ainda transforma o módulo da rota, e com a suíte rodando em
// paralelo isso passa de 1 s (o padrão do findBy/waitFor): o teste falhava
// por tempo, não por comportamento. 5 s só pesa quando algo realmente não aparece.
configure({ asyncUtilTimeout: 5000 });

afterEach(() => {
  cleanup();
});
