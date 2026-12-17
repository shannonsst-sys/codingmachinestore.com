import { type FormEvent, useEffect, useState } from 'react';
import { fill } from '../i18n/config';

type CartLine = { id: string; name: string; price: number; quantity: number; sku?: string; notes?: string; quoteOnly?: boolean };
type Labels = {
  subject: string; noProducts: string; linePrice: string; notes: string; sku: string; emailRequired: string;
  sendFail: string; sendFailNet: string; lines: string; linesOne: string; empty: string; plusQuote: string;
  name: string; namePh: string; address: string; addressPh: string; email: string; whatsapp: string; whatsappPh: string;
  products: string; productsPh: string; sending: string; send: string; note: string;
};
type Props = { labels?: Labels; thankYouPath?: string; thankYouUrl?: string; locale?: string };

const fallback: Labels = {
  subject: 'New Coding Machine Store quote request',
  noProducts: 'No products selected yet.',
  linePrice: 'Price on request',
  notes: 'Notes: {notes}',
  sku: 'SKU: {sku}',
  emailRequired: 'Please enter your email address so we can reply to your quote request.',
  sendFail: 'The quote could not be sent. Please try again or contact us on WhatsApp.',
  sendFailNet: 'The quote could not be sent. Please check your connection and try again, or contact us on WhatsApp.',
  lines: '{count} product lines in your quote',
  linesOne: '{count} product line in your quote',
  empty: 'No products in your quote yet',
  plusQuote: '${total} + quote',
  name: 'Your name *',
  namePh: 'Your name or company',
  address: 'Country / delivery address *',
  addressPh: 'City, country — shipping is quoted separately',
  email: 'Email *',
  whatsapp: 'WhatsApp (optional)',
  whatsappPh: '+ country code and number',
  products: 'Products and requirements',
  productsPh: 'Tell us what you need to print, the packaging material, quantity and any compatibility questions.',
  sending: 'Sending…',
  send: 'Send quote request',
  note: 'Email is required so we can reply to this quote form. WhatsApp is optional. Shipping is calculated separately after we receive your address.',
};

const readCart = (): CartLine[] => {
  try {
    const value = JSON.parse(localStorage.getItem('cms-cart') || '[]');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
};

export default function QuoteForm({ labels = fallback, thankYouPath = '/thank-you/', thankYouUrl = 'https://codingmachinestore.com/thank-you/', locale = 'en' }: Props) {
  const [cart, setCart] = useState<CartLine[]>([]);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const refresh = () => setCart(readCart());
    refresh();
    window.addEventListener('cms-cart-updated', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('cms-cart-updated', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  const total = cart.reduce((sum, line) => sum + Number(line.price || 0) * Number(line.quantity || 0), 0);
  const hasQuoteOnly = cart.some((line) => line.quoteOnly);
  const formatCartLine = (line: CartLine) => {
    const price = line.quoteOnly ? labels.linePrice : `$${(Number(line.price || 0) * Number(line.quantity || 0)).toFixed(2)}`;
    const sku = line.sku ? ` [${fill(labels.sku, { sku: line.sku })}]` : '';
    const notes = line.notes ? `\n${fill(labels.notes, { notes: line.notes })}` : '';
    return `${line.name}${sku} × ${line.quantity} — ${price}${notes}`;
  };
  const selectedProducts = cart.length ? cart.map(formatCartLine).join('\n') : labels.noProducts;

  const validateContact = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const email = (form.elements.namedItem('email') as HTMLInputElement | null)?.value.trim();
    if (!email) {
      setError(labels.emailRequired);
      return;
    }
    setError('');
    setSending(true);
    try {
      const response = await fetch(form.action, {
        method: 'POST',
        body: new FormData(form),
        headers: { Accept: 'application/json' },
      });
      if (response.ok) {
        window.location.href = thankYouPath;
        return;
      }
      setError(labels.sendFail);
    } catch {
      setError(labels.sendFailNet);
    } finally {
      setSending(false);
    }
  };

  return <form className="quote-form-modern" action="https://formspree.io/f/xppalleq" method="POST" onSubmit={validateContact}>
    <input type="hidden" name="_subject" value={`${labels.subject} (${locale})`} />
    <input type="hidden" name="_next" value={thankYouUrl} />
    <input type="hidden" name="locale" value={locale} />
    <input type="hidden" name="company_name" value="M. H. S. City" />
    <input type="hidden" name="company_address_line" value="C12-2, No. 66 Tingchao Road, Shangwang Street, Ruian City" />
    <input type="hidden" name="company_city" value="Ruian City" />
    <input type="hidden" name="company_province" value="Zhejiang Province" />
    <input type="hidden" name="company_country" value="China" />
    <input type="hidden" name="selected_products" value={selectedProducts} readOnly />
    <input type="hidden" name="estimated_product_total_usd" value={total.toFixed(2)} readOnly />
    <div className="quote-form-summary"><span>{cart.length ? fill(cart.length === 1 ? labels.linesOne : labels.lines, { count: cart.length }) : labels.empty}</span><strong>{hasQuoteOnly ? fill(labels.plusQuote, { total: total.toFixed(2) }) : `$${total.toFixed(2)}`}</strong></div>
    <div className="quote-form-grid">
      <label><span>{labels.name}</span><input name="name" required placeholder={labels.namePh} /></label>
      <label><span>{labels.address}</span><input name="address" required placeholder={labels.addressPh} /></label>
      <label><span>{labels.email}</span><input type="email" name="email" required placeholder="you@example.com" /></label>
      <label><span>{labels.whatsapp}</span><input name="whatsapp" placeholder={labels.whatsappPh} /></label>
    </div>
    <label><span>{labels.products}</span><textarea name="message" rows={5} placeholder={labels.productsPh} defaultValue={selectedProducts === labels.noProducts ? '' : selectedProducts} /></label>
    {error && <p className="quote-form-error" role="alert">{error}</p>}
    <button className="button button-dark" type="submit" disabled={sending}>{sending ? labels.sending : <>{labels.send} <span>↗</span></>}</button>
    <p className="quote-form-note">{labels.note}</p>
  </form>;
}
