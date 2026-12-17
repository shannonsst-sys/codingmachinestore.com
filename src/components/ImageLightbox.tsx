import { useEffect, useState } from 'react';
import { fill } from '../i18n/config';

type Props = { src: string; alt: string; labels?: { zoom: string; enlarge: string; close: string } };

export default function ImageLightbox({ src, alt, labels }: Props) {
  const [open, setOpen] = useState(false);
  const copy = labels ?? { zoom: 'Enlarge {alt}', enlarge: 'Click to enlarge', close: 'Close' };

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return <>
    <button type="button" className="image-lightbox-trigger" onClick={() => setOpen(true)} aria-label={fill(copy.zoom, { alt })}>
      <img src={src} alt={alt} loading="lazy" />
      <span>{copy.enlarge}</span>
    </button>
    {open && <div className="lightbox single-lightbox" role="dialog" aria-modal="true" aria-label={alt} onClick={() => setOpen(false)}>
      <button type="button" className="lightbox-close" onClick={() => setOpen(false)} aria-label={copy.close}>×</button>
      <img className="lightbox-image" src={src} alt={alt} onClick={(event) => event.stopPropagation()} />
    </div>}
  </>;
}
