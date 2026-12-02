import React from 'react';
import { createRoot } from 'react-dom/client';
import OrderFormPublic from './OrderFormPublic.jsx';
import Storefront from './Storefront.jsx';
import { resolvePublicWorkspace } from './publicFormConfig';

// Entrada do formulário público. Sem login, sem hydrate.
// O padrão é o formulário de sempre. O site novo (vitrine 3D) só abre com ?novo, como prévia.
const workspaceId = resolvePublicWorkspace();
const preview = new URLSearchParams(window.location.search).has('novo');
const Page = preview ? Storefront : OrderFormPublic;
const rootHost = document.getElementById('root');
document.documentElement.dataset.theme = 'light';

if (rootHost) {
  createRoot(rootHost).render(
    <React.StrictMode>
      <Page workspaceId={workspaceId} />
    </React.StrictMode>,
  );
}
