import { useMemo, useState } from 'react';

type Item = {
  slug: string;
  model: string;
  name: string;
  type: string;
  category: string;
  useCategory: string;
  hero: string;
  price: number;
  priceLabel: string;
  applications: string;
};

const MATERIALS = [
  { id: 'cartons', label: 'Cartons' },
  { id: 'pouches', label: 'Pouches & films' },
  { id: 'foil', label: 'Aluminium foil' },
  { id: 'cards', label: 'Laminated cards' },
  { id: 'pipes', label: 'Pipes & cable' },
  { id: 'eggs', label: 'Egg trays' },
] as const;

const VOLUMES = [
  { id: 'bench', label: 'Bench & short runs' },
  { id: 'table', label: 'Packing table' },
  { id: 'line', label: 'Packaging line' },
] as const;

type MaterialId = (typeof MATERIALS)[number]['id'];
type VolumeId = (typeof VOLUMES)[number]['id'];

function classify(item: Item) {
  const materials = new Set<MaterialId>();
  const volumes = new Set<VolumeId>();
  const onLine = item.useCategory.includes('packaging-line');
  const handheld = /handheld/i.test(item.type) || item.slug.includes('handheld');
  const egg = item.slug === '6-head-egg-inkjet-printer' || item.slug === 'xy-axis-inkjet-printer';

  if (egg) {
    materials.add('eggs');
    volumes.add('line');
    return { materials, volumes };
  }

  if (item.category === 'ribbon-coding-machines') {
    materials.add('foil');
    materials.add('pouches');
    volumes.add(onLine ? 'line' : /manual/i.test(item.type) ? 'bench' : 'table');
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

const volumeLabel = (id: VolumeId) => VOLUMES.find((volume) => volume.id === id)?.label ?? id;

export default function MachineFinder({ products }: { products: Item[] }) {
  const [material, setMaterial] = useState<MaterialId | null>(null);
  const [volume, setVolume] = useState<VolumeId | null>(null);
  const classified = useMemo(() => products.map((product) => ({ product, ...classify(product) })), [products]);
  const ready = Boolean(material || volume);
  const matches = classified.filter(({ materials, volumes }) => {
    if (material && !materials.has(material)) return false;
    if (volume && !volumes.has(volume)) return false;
    return true;
  });
  const shown = matches.slice(0, 8);
  const materialLabel = MATERIALS.find((item) => item.id === material)?.label;
  const selectedVolume = VOLUMES.find((item) => item.id === volume)?.label;

  return (
    <div className="finder">
      <div className="finder-controls">
        <fieldset>
          <legend>Packaging material</legend>
          <div className="finder-chips">
            {MATERIALS.map((item) => (
              <button key={item.id} type="button" aria-pressed={material === item.id} className={material === item.id ? 'is-on' : ''} onClick={() => setMaterial(material === item.id ? null : item.id)}>
                {item.label}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Production volume</legend>
          <div className="finder-chips">
            {VOLUMES.map((item) => (
              <button key={item.id} type="button" aria-pressed={volume === item.id} className={volume === item.id ? 'is-on' : ''} onClick={() => setVolume(volume === item.id ? null : item.id)}>
                {item.label}
              </button>
            ))}
          </div>
        </fieldset>
      </div>

      {!ready && <p className="finder-prompt">Choose a material, a volume, or both. The list updates immediately so you can compare models before opening a page.</p>}

      {ready && matches.length === 0 && <p className="finder-prompt">No machine matches both filters. Clear one of them to widen the set.</p>}

      {ready && matches.length > 0 && (
        <>
          <p className="finder-count">
            {matches.length} machine{matches.length === 1 ? '' : 's'}
            {materialLabel ? ` for ${materialLabel.toLowerCase()}` : ''}
            {selectedVolume ? ` · ${selectedVolume.toLowerCase()}` : ''}
          </p>
          <div className="finder-table" role="table" aria-label="Matching machines">
            <div className="finder-head" role="row">
              <span role="columnheader">Machine</span>
              <span role="columnheader">Fits</span>
              <span role="columnheader">Volume</span>
              <span role="columnheader">Single unit</span>
            </div>
            {shown.map(({ product, volumes }) => (
              <a className="finder-row" role="row" key={product.slug} href={`/products/${product.slug}/`}>
                <span className="finder-machine" role="cell">
                  <img src={product.hero} alt="" width="72" height="72" />
                  <span>
                    <strong>{product.model}</strong>
                    <small>{product.name}</small>
                  </span>
                </span>
                <span role="cell">{product.applications}</span>
                <span role="cell">{[...volumes].map(volumeLabel).join(', ')}</span>
                <span className="finder-price" role="cell">{product.priceLabel}</span>
              </a>
            ))}
          </div>
          {matches.length > shown.length && <a className="text-link finder-more" href="/products/">See the rest of the catalogue →</a>}
        </>
      )}
    </div>
  );
}
