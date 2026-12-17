import { useMemo, useState } from 'react';
import { fill } from '../i18n/config';

type Item = {
  slug: string;
  model: string;
  name: string;
  type: string;
  typeEn: string;
  category: string;
  useCategory: string;
  hero: string;
  price: number;
  priceLabel: string;
  applications: string;
};

const MATERIAL_IDS = ['cartons', 'pouches', 'foil', 'cards', 'pipes', 'eggs'] as const;
const VOLUME_IDS = ['bench', 'table', 'line'] as const;
type MaterialId = (typeof MATERIAL_IDS)[number];
type VolumeId = (typeof VOLUME_IDS)[number];

export type FinderCopy = {
  materials: string[];
  volumes: string[];
  material: string;
  volume: string;
  prompt: string;
  empty: string;
  count: string;
  countOne: string;
  forMaterial: string;
  volumeSuffix: string;
  colMachine: string;
  colFits: string;
  colVolume: string;
  colPrice: string;
  table: string;
  more: string;
  prefix: string;
};

const fallback: FinderCopy = {
  materials: ['Cartons', 'Pouches & films', 'Aluminium foil', 'Laminated cards', 'Pipes & cable', 'Egg trays'],
  volumes: ['Bench & short runs', 'Packing table', 'Packaging line'],
  material: 'Packaging material',
  volume: 'Production volume',
  prompt: 'Choose a material, a volume, or both. The list updates immediately so you can compare models before opening a page.',
  empty: 'No machine matches both filters. Clear one of them to widen the set.',
  count: '{count} machines',
  countOne: '{count} machine',
  forMaterial: ' for {material}',
  volumeSuffix: ' · {volume}',
  colMachine: 'Machine',
  colFits: 'Fits',
  colVolume: 'Volume',
  colPrice: 'Single unit',
  table: 'Matching machines',
  more: 'See the rest of the catalogue →',
  prefix: '',
};

function classify(item: Item) {
  const materials = new Set<MaterialId>();
  const volumes = new Set<VolumeId>();
  const type = item.typeEn || item.type;
  const onLine = item.useCategory.includes('packaging-line');
  const handheld = /handheld/i.test(type) || item.slug.includes('handheld');
  const egg = item.slug === '6-head-egg-inkjet-printer' || item.slug === 'xy-axis-inkjet-printer';

  if (egg) {
    materials.add('eggs');
    volumes.add('line');
    return { materials, volumes };
  }

  if (item.category === 'ribbon-coding-machines') {
    materials.add('foil');
    materials.add('pouches');
    volumes.add(onLine ? 'line' : /manual/i.test(type) ? 'bench' : 'table');
  } else if (item.category === 'ink-wheel-coders') {
    if (item.slug === 'fh-500a' || item.slug === 'my-300-ii') materials.add('cartons');
    else {
      materials.add('cards');
      materials.add('pouches');
    }
    volumes.add(onLine ? 'line' : 'table');
  } else if (handheld) {
    materials.add('cartons');
    materials.add('pipes');
    volumes.add('bench');
  } else if (onLine) {
    materials.add('pouches');
    materials.add('cartons');
    volumes.add('line');
  } else {
    materials.add('cartons');
    materials.add('cards');
    volumes.add('table');
  }

  return { materials, volumes };
}

export default function MachineFinder({ products, copy = fallback }: { products: Item[]; copy?: FinderCopy }) {
  const [material, setMaterial] = useState<MaterialId | null>(null);
  const [volume, setVolume] = useState<VolumeId | null>(null);
  const materials = MATERIAL_IDS.map((id, index) => ({ id, label: copy.materials[index] ?? id }));
  const volumes = VOLUME_IDS.map((id, index) => ({ id, label: copy.volumes[index] ?? id }));
  const classified = useMemo(() => products.map((product) => ({ product, ...classify(product) })), [products]);
  const ready = Boolean(material || volume);
  const matches = classified.filter(({ materials: itemMaterials, volumes: itemVolumes }) => {
    if (material && !itemMaterials.has(material)) return false;
    if (volume && !itemVolumes.has(volume)) return false;
    return true;
  });
  const shown = matches.slice(0, 8);
  const materialLabel = materials.find((item) => item.id === material)?.label;
  const selectedVolume = volumes.find((item) => item.id === volume)?.label;
  const volumeLabel = (id: VolumeId) => volumes.find((item) => item.id === id)?.label ?? id;

  return (
    <div className="finder">
      <div className="finder-controls">
        <fieldset>
          <legend>{copy.material}</legend>
          <div className="finder-chips">
            {materials.map((item) => (
              <button key={item.id} type="button" aria-pressed={material === item.id} className={material === item.id ? 'is-on' : ''} onClick={() => setMaterial(material === item.id ? null : item.id)}>
                {item.label}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>{copy.volume}</legend>
          <div className="finder-chips">
            {volumes.map((item) => (
              <button key={item.id} type="button" aria-pressed={volume === item.id} className={volume === item.id ? 'is-on' : ''} onClick={() => setVolume(volume === item.id ? null : item.id)}>
                {item.label}
              </button>
            ))}
          </div>
        </fieldset>
      </div>

      {!ready && <p className="finder-prompt">{copy.prompt}</p>}
      {ready && matches.length === 0 && <p className="finder-prompt">{copy.empty}</p>}

      {ready && matches.length > 0 && (
        <>
          <p className="finder-count">
            {fill(matches.length === 1 ? copy.countOne : copy.count, { count: matches.length })}
            {materialLabel ? fill(copy.forMaterial, { material: materialLabel }) : ''}
            {selectedVolume ? fill(copy.volumeSuffix, { volume: selectedVolume }) : ''}
          </p>
          <div className="finder-table" role="table" aria-label={copy.table}>
            <div className="finder-head" role="row">
              <span role="columnheader">{copy.colMachine}</span>
              <span role="columnheader">{copy.colFits}</span>
              <span role="columnheader">{copy.colVolume}</span>
              <span role="columnheader">{copy.colPrice}</span>
            </div>
            {shown.map(({ product, volumes: itemVolumes }) => (
              <a className="finder-row" role="row" key={product.slug} href={`${copy.prefix}/products/${product.slug}/`}>
                <span className="finder-machine" role="cell">
                  <img src={product.hero} alt="" width="72" height="72" />
                  <span>
                    <strong>{product.model}</strong>
                    <small>{product.name}</small>
                  </span>
                </span>
                <span role="cell">{product.applications}</span>
                <span role="cell">{[...itemVolumes].map(volumeLabel).join(', ')}</span>
                <span className="finder-price" role="cell">{product.priceLabel}</span>
              </a>
            ))}
          </div>
          {matches.length > shown.length && <a className="text-link finder-more" href={`${copy.prefix}/products/`}>{copy.more}</a>}
        </>
      )}
    </div>
  );
}
