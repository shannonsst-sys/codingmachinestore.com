export type OperationDemo = {
  id: string;
  src: string;
  poster: string;
  badge: string;
  title: string;
  summary: string;
  href: string;
  linkLabel: string;
  substrates: string[];
};

export const operationDemos: OperationDemo[] = [
  {
    id: 'handheld',
    src: '/assets/demos/demo-handheld-tij.mp4',
    poster: '/assets/demos/demo-handheld-tij-poster.webp',
    badge: 'Cartons & Pipes',
    title: 'Handheld TIJ',
    summary: 'A gloved sweep across kraft cartons, pipe and cable. The print head lays down a date, expiry and barcode in one pass, then the clip loops.',
    href: '/category/inkjet-standalone/',
    linkLabel: 'Shop handheld printers',
    substrates: ['Cartons', 'Pipes', 'Cable', 'Wood', 'Plastic'],
  },
  {
    id: 'online',
    src: '/assets/demos/demo-online-conveyor.mp4',
    poster: '/assets/demos/demo-online-conveyor-poster.webp',
    badge: 'Pouches & Films',
    title: 'Online conveyor TIJ',
    summary: 'The print head stays fixed beside the belt. A sensor fires the code as pouches and film packs pass, at line speed.',
    href: '/category/inkjet-packaging-line/',
    linkLabel: 'Shop online printers',
    substrates: ['Pouches', 'Films', 'Bottles', 'Labels', 'Cartons'],
  },
  {
    id: 'ribbon',
    src: '/assets/demos/demo-hot-ribbon.mp4',
    poster: '/assets/demos/demo-hot-ribbon-poster.webp',
    badge: 'Aluminium Foil Bags',
    title: 'Hot ribbon coder',
    summary: 'Heated copper type presses a ribbon onto foil and laminated film. The mark is dry the moment the head lifts.',
    href: '/category/ribbon-coding-machines/',
    linkLabel: 'Shop ribbon coders',
    substrates: ['Aluminium foil', 'Laminated film', 'Pouches', 'Labels'],
  },
  {
    id: 'ink-roll',
    src: '/assets/demos/demo-solid-ink-roll.mp4',
    poster: '/assets/demos/demo-solid-ink-roll-poster.webp',
    badge: 'Laminated Cards',
    title: 'Solid ink roll coder',
    summary: 'A heated solid ink roll transfers type onto laminated cards, labels and film. No liquid ink, no smear.',
    href: '/category/ink-wheel-coders/',
    linkLabel: 'Shop ink roll coders',
    substrates: ['Laminated cards', 'Labels', 'Film', 'Cartons'],
  },
  {
    id: 'egg',
    src: '/assets/demos/demo-egg-tray.mp4',
    poster: '/assets/demos/demo-egg-tray-poster.webp',
    badge: '30-Egg Trays',
    title: '6-head egg printer',
    summary: 'A gantry of print heads codes a full 30-egg tray in one index. Date and lot stay readable on the shell.',
    href: '/products/6-head-egg-inkjet-printer/',
    linkLabel: 'Shop the 6-head egg printer',
    substrates: ['30-egg trays', 'Eggshells'],
  },
];

const byId = Object.fromEntries(operationDemos.map((demo) => [demo.id, demo]));

const SOLID_INK = new Set(['hp-280', 'ls-1100', 'my-380f', 'my-300-ii', 'fh-500a']);
const EGG = new Set(['6-head-egg-inkjet-printer', 'xy-axis-inkjet-printer']);

export function demoForProduct(product: { slug: string; type: string; category: string }): OperationDemo | null {
  if (EGG.has(product.slug)) return byId.egg;
  if (product.category === 'ribbon-coding-machines') return byId.ribbon;
  if (SOLID_INK.has(product.slug)) return byId['ink-roll'];
  if (/handheld/i.test(product.type) || product.slug.includes('handheld')) return byId.handheld;
  if (product.category === 'inkjet-printers' && /online|conveyor|paging|feeding|rotary/i.test(product.type)) return byId.online;
  return null;
}
