import { useEffect, useState } from 'react';
import { fill } from '../i18n/config';

type CartLine = { id: string; name: string; price: number; quantity: number; sku?: string; notes?: string; quoteOnly?: boolean };
type Labels = {
  label: string; open: string; close: string; dialog: string; yourOrder: string; title: string; items: string;
  emptyTitle: string; emptyBody: string; priceOnRequest: string; perUnit: string; sku: string; notes: string;
  decrease: string; increase: string; qty: string; quote: string; remove: string; totalLabel: string;
  plusQuote: string; shipping: string; request: string;
};
type Props = { floating?: boolean; quoteHref?: string; labels?: Labels };

const fallback: Labels = {
  label: 'Cart', open: 'Open cart, {count} items', close: 'Close cart', dialog: 'Your quote list', yourOrder: 'Your order',
  title: 'Quote list', items: '{count} items', emptyTitle: 'Your cart is empty.', emptyBody: 'Add products to compare quantities and request a quote.',
  priceOnRequest: 'Price on request', perUnit: '${price} / unit', sku: 'SKU {sku}', notes: 'Notes: {notes}',
  decrease: 'Decrease {name}', increase: 'Increase {name}', qty: '{name} quantity', quote: 'Quote', remove: 'Remove',
  totalLabel: 'Products total', plusQuote: '${total} + quote',
  shipping: 'Shipping is calculated separately after we receive your delivery address. Customized items are confirmed in the quote.',
  request: 'Request a quote',
};

const readCart = (): CartLine[] => { try { return JSON.parse(localStorage.getItem('cms-cart') || '[]'); } catch { return []; } };

export default function CartIsland({ floating = false, quoteHref = '/#quote', labels = fallback }: Props) {
  const [cart, setCart] = useState<CartLine[]>([]);
  const [open, setOpen] = useState(false);
  useEffect(() => { const refresh = () => setCart(readCart()); refresh(); window.addEventListener('cms-cart-updated', refresh); return () => window.removeEventListener('cms-cart-updated', refresh); }, []);
  const count = cart.reduce((sum, line) => sum + line.quantity, 0);
  const total = cart.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const hasQuoteOnly = cart.some((line) => line.quoteOnly);
  const money = (value: number) => value.toFixed(2);
  const saveCart = (next: CartLine[]) => { setCart(next); localStorage.setItem('cms-cart', JSON.stringify(next)); window.dispatchEvent(new Event('cms-cart-updated')); };
  const updateQuantity = (id: string, quantity: number) => { const next = cart.map((line) => line.id === id ? { ...line, quantity: Math.max(1, Math.floor(quantity) || 1) } : line); saveCart(next); };
  const removeLine = (id: string) => saveCart(cart.filter((line) => line.id !== id));
  return <div className={`cart-island${floating ? ' cart-island-floating' : ''}`}>
    <button className={`cart-button${floating ? ' cart-button-floating' : ''}`} type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={floating ? fill(labels.open, { count }) : labels.label}><span aria-hidden="true">🛒</span>{!floating && ` ${labels.label} `}<b>{count}</b></button>
    {open && <><button className="cart-modal-backdrop" type="button" aria-label={labels.close} onClick={() => setOpen(false)} /><section className="cart-modal" role="dialog" aria-modal="true" aria-label={labels.dialog}><div className="cart-modal-header"><div><span className="eyebrow">{labels.yourOrder}</span><h2>{labels.title} <small>{fill(labels.items, { count })}</small></h2></div><button className="cart-modal-close" type="button" onClick={() => setOpen(false)} aria-label={labels.close}>×</button></div>{cart.length === 0 ? <div className="cart-modal-empty"><strong>{labels.emptyTitle}</strong><p>{labels.emptyBody}</p></div> : <div className="cart-modal-items">{cart.map((line) => <div className="cart-modal-line" key={`${line.id}-${line.notes ?? ''}`}><div className="cart-modal-line-copy"><strong>{line.name}</strong><small>{line.quoteOnly ? labels.priceOnRequest : fill(labels.perUnit, { price: line.price.toFixed(2) })}{line.sku ? ` · ${fill(labels.sku, { sku: line.sku })}` : ''}</small>{line.notes && <small className="cart-modal-line-notes">{fill(labels.notes, { notes: line.notes })}</small>}</div><div className="cart-modal-line-controls"><div className="quantity-control"><button type="button" onClick={() => updateQuantity(line.id, line.quantity - 1)} aria-label={fill(labels.decrease, { name: line.name })}>−</button><input type="number" min="1" step="1" value={line.quantity} onChange={(event) => updateQuantity(line.id, Number(event.target.value))} aria-label={fill(labels.qty, { name: line.name })} /><button type="button" onClick={() => updateQuantity(line.id, line.quantity + 1)} aria-label={fill(labels.increase, { name: line.name })}>＋</button></div><strong className="cart-modal-line-total">{line.quoteOnly ? labels.quote : `$${money(line.price * line.quantity)}`}</strong><button className="cart-modal-remove" type="button" onClick={() => removeLine(line.id)}>{labels.remove}</button></div></div>)}</div>}<div className="cart-modal-footer"><div><span>{labels.totalLabel}</span><strong>{hasQuoteOnly ? fill(labels.plusQuote, { total: money(total) }) : `$${money(total)}`}</strong></div><p>{labels.shipping}</p><a className="button button-dark" href={quoteHref} onClick={() => setOpen(false)}>{labels.request}</a></div></section></>}
  </div>;
}
