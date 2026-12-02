import React from 'react';
import { createRoot } from 'react-dom/client';
import Storefront from './Storefront.jsx';
import { resolvePublicWorkspace } from './publicFormConfig';

// Entrada do formulário público (?pedido=<workspace>). Sem login, sem hydrate.
const workspaceId = resolvePublicWorkspace();
const rootHost = document.getElementById('root');
document.documentElement.dataset.theme = 'light';

if (rootHost) {
  createRoot(rootHost).render(
    <React.StrictMode>
      <Storefront workspaceId={workspaceId} />
    </React.StrictMode>,
  );
}
