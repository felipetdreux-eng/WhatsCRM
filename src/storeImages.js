// Fotos reais da loja Noni (Nuvemshop). Carregadas direto do CDN da loja.
const B = 'https://acdn-us.mitiendanube.com/stores/008/113/995/products/';
const img = file => `${B}${file}-640-0.webp`;

// jar: pote recortado (fotos em alta do chef) com modelo 3D. plate: prato/doce, vira cartão flutuante.
export const PRODUCT_PHOTOS = {
  'molho-cogumelos': { src: '/jars/molho-cogumelos.webp', thumb: '/jars/molho-cogumelos-sm.webp', kind: 'jar' },
  'molho-poivre': { src: '/jars/molho-poivre.webp', thumb: '/jars/molho-poivre-sm.webp', kind: 'jar' },
  'calda-chocolate-framboesas': { src: '/jars/calda-chocolate-framboesas.webp', thumb: '/jars/calda-chocolate-framboesas-sm.webp', kind: 'jar' },
  'molho-curry': { src: '/jars/molho-curry.webp', thumb: '/jars/molho-curry-sm.webp', kind: 'jar' },
  'molho-agridoce': { src: '/jars/molho-agridoce.webp', thumb: '/jars/molho-agridoce-sm.webp', kind: 'jar' },
  'macarons-5': { src: img('rectangle-155-18796573bd8c329eeb17900054460421'), kind: 'plate' },
  'esfera-chocolate-belga': { src: img('whatsapp-image-2026-08-21-at-17-45-35-1-366f30679fd8e974e917873536901547'), kind: 'plate' },
  'esfera-cupuacu-branco': { src: img('whatsapp-image-2026-08-21-at-17-45-34-3b6574c86e330daa4a17873538402583'), kind: 'plate' },
  'calda-caramelo-speculoos': { src: '/jars/calda-caramelo-speculoos.webp', thumb: '/jars/calda-caramelo-speculoos-sm.webp', kind: 'jar' },
  'fondant-belga-avelas': { src: img('whatsapp-image-2026-08-21-at-20-02-19-b0205d526e2d2ab55f17873534035072'), kind: 'plate' },
  'molho-mostarda-mel': { src: '/jars/molho-mostarda-mel.webp', thumb: '/jars/molho-mostarda-mel-sm.webp', kind: 'jar' },
  'molho-assados-natal': { src: '/jars/molho-assados-natal.webp', thumb: '/jars/molho-assados-natal-sm.webp', kind: 'jar' },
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
