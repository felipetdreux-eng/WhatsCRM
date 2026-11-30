import React from 'react';
import { createRoot } from 'react-dom/client';
import OrderFormPublic from './OrderFormPublic.jsx';

// Entrada do formulário público (?pedido=<workspace>). Sem login, sem hydrate.
const workspaceId = new URLSearchParams(window.location.search).get('pedido');
const rootHost = document.getElementById('root');
document.documentElement.dataset.theme = 'light';

if (rootHost) {
  createRoot(rootHost).render(
    <React.StrictMode>
      <OrderFormPublic workspaceId={workspaceId} />
    </React.StrictMode>,
  );
}
