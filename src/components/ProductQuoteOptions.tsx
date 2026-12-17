import { useMemo, useState } from 'react';
import type { ProductOption } from '../data/products';
import { fill } from '../i18n/config';

type Labels = {
  select: string; quote: string; composition: string; qty: string; pieces: string; ratio: string;
  blank: string; blankSpace: string; qtyFor: string; exactHelp: string; autoHelp: string; details: string;
  total: string; pcs: string; add: string; needOne: string; needList: string; exact: string; added: string;
  decrease: string; increase: string; quantity: string; quantityFor: string;
};
type Props = { id: string; name: string; options: ProductOption[]; notesPrompt?: string; labels?: Labels };

const fallback: Labels = {
  select: 'Select an option', quote: 'Quote', composition: 'View character composition', qty: 'Character quantities *',
  pieces: '{count} pieces', ratio: '{count} / {limit}', blank: 'Blank', blankSpace: 'Blank space', qtyFor: 'Quantity for {name}',
  exactHelp: 'Enter the quantity for each character. The total must be exactly {limit} pieces before this custom box can be added.',
  autoHelp: 'Enter the quantity for each character. The total number of pieces and price are calculated automatically.',
  details: 'Customization details *', total: 'Total', pcs: '{count} pcs · ${price}', add: 'Add to quote list',
  needOne: 'Please select at least one character before adding this item.',
  needList: 'Please list the characters and quantities you need before adding this item.',
  exact: 'Custom character boxes must total exactly {limit} pieces. Current total: {total}.',
  added: '{sku} · {count} pieces added to your quote list.',
  decrease: 'Decrease quantity', increase: 'Increase quantity', quantity: 'Quantity', quantityFor: 'Quantity for {name}',
};

type CartLine = { id: string; name: string; price: number; quantity: number; sku: string; notes?: string; quoteOnly?: boolean };

const customCharacters = [...'0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', '.', '/', 'blank'];

export default function ProductQuoteOptions({ id, name, options, notesPrompt, labels = fallback }: Props) {
  const firstValues = useMemo(() => Object.fromEntries(options.map((option) => [option.id, option.values[0]?.id ?? ''])), [options]);
  const [selected, setSelected] = useState<Record<string, string>>(firstValues);
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState('');
  const [customQuantities, setCustomQuantities] = useState<Record<string, number>>(() => Object.fromEntries(customCharacters.map((character) => [character, 0])));
  const [message, setMessage] = useState('');

  const selectedValues = options.map((option) => option.values.find((value) => value.id === selected[option.id]) ?? option.values[0]).filter(Boolean);
  const selectedValue = selectedValues[0];
  const requiresNotes = Boolean(selectedValue?.requiresNotes);
  const characterLimit = selectedValue?.maxCharacters;
  const isCharacterQuantitySelector = Boolean(selectedValue?.characterQuantities);
  const isStructuredCustomization = Boolean(requiresNotes && characterLimit);
  const structuredTotal = Object.values(customQuantities).reduce((sum, value) => sum + value, 0);
  const noteToken = (character: string) => character === 'blank' ? labels.blank : character;
  const structuredNotes = customCharacters.filter((character) => customQuantities[character] > 0).map((character) => `${noteToken(character)}×${customQuantities[character]}`).join(', ');
  const setSafeQuantity = (value: number) => setQuantity(Math.max(1, Number.isFinite(value) ? Math.floor(value) : 1));

  const add = () => {
    if (!selectedValue) return;
    const lineNotes = isStructuredCustomization || isCharacterQuantitySelector ? structuredNotes : notes.trim();
    if (isCharacterQuantitySelector && structuredTotal < 1) {
      setMessage(labels.needOne);
      return;
    }
    if (requiresNotes && !lineNotes && !isStructuredCustomization) {
      setMessage(labels.needList);
      return;
    }
    if (characterLimit && structuredTotal !== characterLimit) {
      setMessage(fill(labels.exact, { limit: characterLimit, total: structuredTotal }));
      return;
    }
    const current: CartLine[] = JSON.parse(localStorage.getItem('cms-cart') || '[]');
    const lineId = `${id}::${selectedValue.id}::${encodeURIComponent(lineNotes).slice(0, 160)}`;
    const lineName = `${name} — ${selectedValue.label}`;
    const lineQuantity = isCharacterQuantitySelector ? structuredTotal : quantity;
    const existing = current.find((line) => line.id === lineId);
    if (existing) existing.quantity += lineQuantity;
    else current.push({ id: lineId, name: lineName, price: selectedValue.price, quantity: lineQuantity, sku: selectedValue.sku, notes: lineNotes || undefined, quoteOnly: selectedValue.quoteOnly });
    localStorage.setItem('cms-cart', JSON.stringify(current));
    window.dispatchEvent(new Event('cms-cart-updated'));
    setQuantity(1);
    setMessage(fill(labels.added, { sku: selectedValue.sku, count: lineQuantity }));
  };

  return <div className="product-options">
    {options.map((option) => <label className="product-option" key={option.id}><span>{option.label}</span><select value={selected[option.id]} onChange={(event) => { setSelected({ ...selected, [option.id]: event.target.value }); setMessage(''); }}><option value="" disabled>{labels.select}</option>{option.values.map((value) => <option value={value.id} key={value.id}>{value.sku} · {value.label}{value.quoteOnly ? ` · ${labels.quote}` : ` · $${value.price.toFixed(2)}`}</option>)}</select>{option.helper && <small>{option.helper}</small>}</label>)}
    {selectedValue?.description && <p className="product-option-description">{selectedValue.description}</p>}
    {selectedValue?.contents && <details className="product-option-contents"><summary>{labels.composition}</summary><p>{selectedValue.contents}</p></details>}
    {isStructuredCustomization || isCharacterQuantitySelector ? <div className="product-option-character-quantities"><div className="product-option-character-heading"><span>{labels.qty}</span><strong>{characterLimit ? fill(labels.ratio, { count: structuredTotal, limit: characterLimit }) : fill(labels.pieces, { count: structuredTotal })}</strong></div><div className="character-quantity-grid">{customCharacters.map((character) => <label className="character-quantity" key={character}><span title={character === 'blank' ? labels.blankSpace : character}>{character === 'blank' ? labels.blank : character}</span><input type="number" min="0" max={characterLimit} step="1" value={customQuantities[character]} onChange={(event) => { const value = Math.max(0, Math.floor(Number(event.target.value) || 0)); setCustomQuantities({ ...customQuantities, [character]: value }); setMessage(''); }} aria-label={fill(labels.qtyFor, { name: character === 'blank' ? labels.blankSpace : character })} /></label>)}</div><small>{characterLimit ? fill(labels.exactHelp, { limit: characterLimit }) : labels.autoHelp}</small></div> : requiresNotes && <label className="product-option-notes"><span>{labels.details}</span><textarea value={notes} onChange={(event) => { setNotes(event.target.value); setMessage(''); }} rows={4} maxLength={1200} required placeholder={notesPrompt ?? 'A×5, 0×10, /×2'} /></label>}
    <div className="product-option-actions">{isCharacterQuantitySelector ? <div className="product-option-total" aria-live="polite"><span>{labels.total}</span><strong>{fill(labels.pcs, { count: structuredTotal, price: (selectedValue.price * structuredTotal).toFixed(2) })}</strong></div> : <div className="quantity-control" aria-label={fill(labels.quantityFor, { name })}><button type="button" onClick={() => setSafeQuantity(quantity - 1)} aria-label={labels.decrease}>−</button><input type="number" min="1" step="1" value={quantity} onChange={(event) => setSafeQuantity(Number(event.target.value))} aria-label={labels.quantity} /><button type="button" onClick={() => setSafeQuantity(quantity + 1)} aria-label={labels.increase}>＋</button></div>}<button className="button button-dark" type="button" onClick={add}>{labels.add}</button></div>
    {message && <p className="product-option-message" role="status">{message}</p>}
  </div>;
}
