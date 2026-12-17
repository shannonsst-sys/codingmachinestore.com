import { useState } from 'react';
import { fill } from '../i18n/config';

type Labels = { decrease: string; increase: string; quantity: string; quantityFor: string; add: string };
type Props = { id: string; name: string; price: number; labels?: Labels };

const fallback: Labels = {
  decrease: 'Decrease quantity',
  increase: 'Increase quantity',
  quantity: 'Quantity',
  quantityFor: 'Quantity for {name}',
  add: 'Add to quote list',
};

export default function AddToCartButton({ id, name, price, labels = fallback }: Props) {
  const [quantity, setQuantity] = useState(1);
  const setSafeQuantity = (value: number) => setQuantity(Math.max(1, Number.isFinite(value) ? Math.floor(value) : 1));
  const add = () => {
    const current = JSON.parse(localStorage.getItem('cms-cart') || '[]');
    const existing = current.find((line: Props & { quantity: number }) => line.id === id);
    if (existing) existing.quantity += quantity;
    else current.push({ id, name, price, quantity });
    localStorage.setItem('cms-cart', JSON.stringify(current));
    window.dispatchEvent(new Event('cms-cart-updated'));
    setQuantity(1);
  };
  return <div className="add-cart-group"><div className="quantity-control" aria-label={fill(labels.quantityFor, { name })}><button type="button" onClick={() => setSafeQuantity(quantity - 1)} aria-label={labels.decrease}>−</button><input type="number" min="1" step="1" value={quantity} onChange={(event) => setSafeQuantity(Number(event.target.value))} aria-label={labels.quantity} /><button type="button" onClick={() => setSafeQuantity(quantity + 1)} aria-label={labels.increase}>＋</button></div><button className="button button-dark add-cart-button" type="button" onClick={add}>{labels.add}</button></div>;
}
