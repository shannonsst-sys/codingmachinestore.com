import { useEffect, useRef, useState } from 'react';
import { fill } from '../i18n/config';
import AddToCartButton from './AddToCartButton';

type HomepageProduct = {
  slug: string;
  model: string;
  name: string;
  type: string;
  description: string;
  hero: string;
  price: number;
  priceLabel?: string | null;
  hasOptions: boolean;
};

export type ShowcaseSlide = { image: string; alt: string; title: string; caption: string; link: string; linkLabel: string };
type AddLabels = { decrease: string; increase: string; quantity: string; quantityFor: string; add: string };
type Labels = {
  carousel: string; previous: string; next: string; dots: string; banner: string;
  scrollPrev: string; scrollNext: string; chooseSku: string; add: AddLabels;
};

const defaultSlides: ShowcaseSlide[] = [
  { image: '/assets/generated/hero-machines-revised.jpg', alt: 'Five industrial coding machines with a conveyor inkjet printer in the foreground', title: 'Coding machines for packaging lines', caption: 'Date, batch and expiry coding for cartons, pouches, foil and labels. One unit, or a full line.', link: '/products/', linkLabel: 'Browse products →' },
  { image: '/assets/products/print-samples/ribbon-colours.jpg', alt: 'Six foil ribbon colours with printed sample pouches', title: 'Ribbon print samples', caption: 'Six foil ribbon colours — crisp, instant-dry marks on foil, film and plastic.', link: '/products/hp-241b/', linkLabel: 'See HP-241B →' },
  { image: '/assets/applications/app-online-conveyor-pouch.webp', alt: 'Inline conveyor coding a date and lot code on a silver stand-up pouch', title: 'Inline pouch coding', caption: 'A silver stand-up pouch coded on a conveyor — date and lot marks as the pack moves.', link: '/category/inkjet-printers/', linkLabel: 'Online inkjet printers →' },
  { image: '/assets/products/my-380f/hero.webp', alt: 'MY-380F automatic solid ink roll coding machine', title: 'MY-380F solid ink roll coder', caption: 'Automatic paging and solid ink roll coding for paper bags, labels and film boxes.', link: '/products/my-380f/', linkLabel: 'See MY-380F →' },
];

const fallback: Labels = {
  carousel: 'Featured coding machines', previous: 'Previous banner', next: 'Next banner', dots: 'Banner slides',
  banner: 'Banner {n}: {title}', scrollPrev: 'Scroll products left', scrollNext: 'Scroll products right', chooseSku: 'Choose SKU',
  add: { decrease: 'Decrease quantity', increase: 'Increase quantity', quantity: 'Quantity', quantityFor: 'Quantity for {name}', add: 'Add to quote list' },
};

export default function HomepageShowcase({ products, slides = defaultSlides, labels = fallback, prefix = '', dir = 'ltr' }: { products: HomepageProduct[]; slides?: ShowcaseSlide[]; labels?: Labels; prefix?: string; dir?: 'ltr' | 'rtl' }) {
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const rowRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ startX: number; startScroll: number } | null>(null);
  const movedRef = useRef(false);
  const sign = dir === 'rtl' ? -1 : 1;

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => setSlide((current) => (current + 1) % slides.length), 6000);
    return () => clearInterval(timer);
  }, [paused, slide, slides.length]);

  const goToSlide = (next: number) => setSlide((next + slides.length) % slides.length);
  const activeSlide = slides[slide];

  const scrollRow = (direction: 1 | -1) => {
    const row = rowRef.current;
    if (!row) return;
    const firstCard = row.querySelector<HTMLElement>('.product-card');
    const step = (firstCard?.offsetWidth ?? 320) + 12;
    row.scrollBy({ left: direction * step * sign, behavior: 'smooth' });
  };

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    movedRef.current = false;
    dragRef.current = null;
    if (event.pointerType !== 'mouse' || (event.target instanceof Element && event.target.closest('button, input'))) return;
    dragRef.current = { startX: event.clientX, startScroll: rowRef.current?.scrollLeft ?? 0 };
  };
  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const row = rowRef.current;
    if (!drag || !row) return;
    const delta = event.clientX - drag.startX;
    if (Math.abs(delta) > 5) movedRef.current = true;
    if (movedRef.current) row.scrollLeft = drag.startScroll - delta * sign;
  };
  const endDrag = () => { dragRef.current = null; };
  const onClickCapture = (event: React.MouseEvent<HTMLDivElement>) => {
    if (movedRef.current) {
      event.preventDefault();
      event.stopPropagation();
      movedRef.current = false;
    }
  };

  return (
    <>
      <div className="banner-carousel" role="region" aria-roledescription="carousel" aria-label={labels.carousel} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
        <div className="banner-viewport">
          {slides.map((item, index) => (
            <a key={item.image} href={item.link} aria-label={item.title} hidden={index !== slide}>
              <img className="banner-image" src={item.image} alt={item.alt} />
            </a>
          ))}
          <button type="button" className="banner-arrow banner-arrow-prev" onClick={() => goToSlide(slide - 1)} aria-label={labels.previous}>{dir === 'rtl' ? '›' : '‹'}</button>
          <button type="button" className="banner-arrow banner-arrow-next" onClick={() => goToSlide(slide + 1)} aria-label={labels.next}>{dir === 'rtl' ? '‹' : '›'}</button>
        </div>
        <div className="banner-caption">
          <div>
            <strong>{activeSlide.title}</strong>
            <p>{activeSlide.caption}</p>
          </div>
          <a className="text-link" href={activeSlide.link}>{activeSlide.linkLabel}</a>
        </div>
        <div className="banner-dots" role="tablist" aria-label={labels.dots}>
          {slides.map((item, index) => (
            <button key={item.image} type="button" role="tab" aria-selected={index === slide} aria-label={fill(labels.banner, { n: index + 1, title: item.title })} className={index === slide ? 'banner-dot active' : 'banner-dot'} onClick={() => goToSlide(index)} />
          ))}
        </div>
      </div>

      <div className="product-row-wrap">
        <button type="button" className="product-row-arrow product-row-arrow-prev" onClick={() => scrollRow(-1)} aria-label={labels.scrollPrev}>{dir === 'rtl' ? '›' : '‹'}</button>
        <div className="product-row" ref={rowRef} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerCancel={endDrag} onPointerUp={endDrag} onPointerLeave={endDrag} onClickCapture={onClickCapture}>
          {products.map((product) => (
            <article className="product-card" key={product.slug}>
              <a className="product-card-media" href={`${prefix}/products/${product.slug}/`}>
                <img src={product.hero} alt={product.name} loading="lazy" width="640" height="640" decoding="async" draggable={false} />
              </a>
              <div className="product-card-body">
                <span className="eyebrow">{product.model} · {product.type}</span>
                <h3><a href={`${prefix}/products/${product.slug}/`}>{product.name}</a></h3>
                <p>{product.description}</p>
                <div className="product-meta">
                  <span className="price">{product.priceLabel ?? `$${product.price.toFixed(2)}`}</span>
                  {product.hasOptions ? (
                    <a className="button button-dark add-cart-button" href={`${prefix}/products/${product.slug}/`}>{labels.chooseSku}</a>
                  ) : (
                    <AddToCartButton id={product.slug} name={`${product.model} ${product.name}`} price={product.price} labels={labels.add} />
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
        <button type="button" className="product-row-arrow product-row-arrow-next" onClick={() => scrollRow(1)} aria-label={labels.scrollNext}>{dir === 'rtl' ? '‹' : '›'}</button>
      </div>
    </>
  );
}
