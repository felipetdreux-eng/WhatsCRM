// Fotos reais da loja Noni (Nuvemshop). Carregadas direto do CDN da loja.
const B = 'https://acdn-us.mitiendanube.com/stores/008/113/995/products/';
const img = file => `${B}${file}-640-0.webp`;

// jar: pote com fundo liso, recortado no navegador. plate: prato/doce, vira cartão flutuante.
export const PRODUCT_PHOTOS = {
  'molho-cogumelos': { src: img('cogus-catalogo2-e3d6de9731bc6d7ff117876068000901'), kind: 'jar' },
  'molho-poivre': { src: img('poivre-catalogo2-bdb5b5706e49c8c72017876071042862'), kind: 'jar' },
  'calda-chocolate-framboesas': { src: img('choco-catalogo2-b20acd5b18ea175b5317876097575185'), kind: 'jar' },
  'molho-curry': { src: img('curry-catalogo2-d75fd200911783b05917876064428449'), kind: 'jar' },
  'molho-agridoce': { src: img('agridoce-catalogo2-1c2e4d87433cccf95d17876075883654'), kind: 'jar' },
  'macarons-5': { src: img('rectangle-155-18796573bd8c329eeb17900054460421'), kind: 'plate' },
  'esfera-chocolate-belga': { src: img('whatsapp-image-2026-08-21-at-17-45-35-1-366f30679fd8e974e917873536901547'), kind: 'plate' },
  'esfera-cupuacu-branco': { src: img('whatsapp-image-2026-08-21-at-17-45-34-3b6574c86e330daa4a17873538402583'), kind: 'plate' },
  'calda-caramelo-speculoos': { src: img('caramelo-catalogo2-20a9c80078ec47310317876096626751'), kind: 'jar' },
  'fondant-belga-avelas': { src: img('whatsapp-image-2026-08-21-at-20-02-19-b0205d526e2d2ab55f17873534035072'), kind: 'plate' },
  'molho-mostarda-mel': { src: img('mostarda-catalogo-ab7e3d54b503e5934b17950301068214'), kind: 'jar' },
  'molho-assados-natal': { src: img('natal-catalogo-a2cd2751d046a2aee617950292669999'), kind: 'jar' },
  'waffle-bruxelas': { src: img('loja-waffle-0d8bfea6b65743e0ab17876136333451'), kind: 'plate' },
};

// Foto de categoria (enviadas pelo chef) para itens que não têm foto própria.
export const CATEGORY_PHOTOS = {
  'Ceias completas': '/cat/ceias.png',
  Entradas: '/cat/entradas.png',
  Quiches: '/cat/quiches.png',
  Saladas: '/cat/saladas.png',
  Principais: '/cat/principais.png',
  'Para acompanhar': '/cat/acompanhamentos.png',
  Sobremesas: '/cat/sobremesas.png',
  Chocolates: '/cat/chocolates.png',
  'Molhos e kits': '/cat/kits.png',
  'Doces individuais': '/cat/sobremesas.png',
};

// Itens da loja que só aparecem no site novo (prévia). Mesmos preços da loja.
export const EXTRA_PRODUCTS = [
  { id: 'macarons-5', category: 'Doces individuais', name: 'Macarons Sortidos', option: '5 unidades', price: 35, note: '' },
  { id: 'esfera-chocolate-belga', category: 'Doces individuais', name: 'Esfera de Chocolate Belga', option: 'individual', price: 28, note: '' },
  { id: 'esfera-cupuacu-branco', category: 'Doces individuais', name: 'Esfera de Cupuaçu e Chocolate Branco', option: 'individual', price: 28, note: '' },
  { id: 'fondant-belga-avelas', category: 'Doces individuais', name: 'Fondant de Chocolate Belga e Avelãs', option: 'individual', price: 35, note: '' },
  { id: 'waffle-bruxelas', category: 'Doces individuais', name: 'Waffle de Bruxelas', option: 'individual', price: 25, note: '' },
];
