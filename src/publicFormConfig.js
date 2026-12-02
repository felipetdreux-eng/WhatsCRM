// Domínios próprios que abrem direto o formulário de pedidos (sem ?pedido=).
// Cada domínio aponta pro workspace daquele chef.
const DOMAIN_WORKSPACES = {
  'fredmaeyer.com.br': '508727c5-6737-4063-90c5-ce41d0b6f7e3',
  'www.fredmaeyer.com.br': '508727c5-6737-4063-90c5-ce41d0b6f7e3',
  'pedidos.nonigastro.com.br': '508727c5-6737-4063-90c5-ce41d0b6f7e3',
};

// Decide o workspace do formulário público:
// 1) ?pedido=<id> na URL (link compartilhável), ou
// 2) o domínio próprio, que já cai no formulário certo.
export function resolvePublicWorkspace() {
  const fromQuery = new URLSearchParams(window.location.search).get('pedido');
  if (fromQuery) return fromQuery;
  return DOMAIN_WORKSPACES[window.location.hostname] || null;
}
