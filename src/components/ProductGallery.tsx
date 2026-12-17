import { useEffect, useState } from 'react';
import { fill } from '../i18n/config';

type Labels = { open: string; enlarge: string; prev: string; next: string; close: string; thumb: string; dialog: string };
type Props = { name: string; images: string[]; alts?: string[]; dir?: 'ltr' | 'rtl'; labels?: Labels };

const fallback: Labels = {
  open: 'Open image gallery', enlarge: 'Click to enlarge', prev: 'Previous image', next: 'Next image',
  close: 'Close', thumb: 'Enlarge {name} view {n}', dialog: '{name} image gallery',
};

export default function ProductGallery({ name, images, alts, dir = 'ltr', labels = fallback }: Props) {
  const [active, setActive] = useState(0);
  const [lightbox, setLightbox] = useState(false);
  const altFor = (index: number) => alts?.[index] || name;
  const previous = () => setActive((current) => (current - 1 + images.length) % images.length);
  const next = () => setActive((current) => (current + 1) % images.length);
  const prevGlyph = dir === 'rtl' ? '→' : '←';
  const nextGlyph = dir === 'rtl' ? '←' : '→';
  useEffect(() => {
    if (!lightbox) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setLightbox(false);
      const back = dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
      const forward = dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
      if (event.key === back) previous();
      if (event.key === forward) next();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  return <div className="gallery">
    <div className="gallery-main"><button type="button" className="gallery-open" onClick={() => setLightbox(true)} aria-label={labels.open}><img src={images[active]} alt={altFor(active)} width="960" height="864" /><span>{labels.enlarge}</span></button><button type="button" className="gallery-arrow gallery-prev" onClick={previous} aria-label={labels.prev}>{prevGlyph}</button><button type="button" className="gallery-arrow gallery-next" onClick={next} aria-label={labels.next}>{nextGlyph}</button></div>
    <div className="gallery-thumbs" role="list">{images.map((image, index) => <button type="button" className={index === active ? 'is-active' : ''} onClick={() => { setActive(index); setLightbox(true); }} aria-label={fill(labels.thumb, { name, n: index + 1 })} key={image}><img src={image} alt={altFor(index)} width="160" height="120" loading="lazy" /></button>)}</div>
    {lightbox && <div className="lightbox" role="dialog" aria-modal="true" aria-label={fill(labels.dialog, { name })} onClick={() => setLightbox(false)}><button type="button" className="lightbox-close" onClick={() => setLightbox(false)} aria-label={labels.close}>×</button><button type="button" className="lightbox-nav lightbox-prev" onClick={(event) => { event.stopPropagation(); previous(); }} aria-label={labels.prev}>{prevGlyph}</button><img src={images[active]} alt={altFor(active)} onClick={(event) => event.stopPropagation()} /><button type="button" className="lightbox-nav lightbox-next" onClick={(event) => { event.stopPropagation(); next(); }} aria-label={labels.next}>{nextGlyph}</button></div>}
  </div>;
}
