import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './App';
import { createDependencies } from './composition';
import '@fontsource-variable/onest';
import '@fontsource-variable/sora';
import './styles.css';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Elemento #root não encontrado no index.html.');
}

createRoot(rootElement).render(
  <StrictMode>
    <App dependencies={createDependencies()} />
  </StrictMode>,
);
