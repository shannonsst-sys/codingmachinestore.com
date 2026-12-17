# Coding Machine Store

Static storefront for `codingmachinestore.com`. The catalogue is ribbon coders, ink-roller coders, thermal inkjet printers, consumables and spare parts. Current USD prices live in `src/data/products.ts`. Small consumables use these owner prices: solid ink rolls from $1.00 per piece, SCF-900 ribbon from $2.00 per roll, copper type at $0.50 per piece, copper type boxes from $8.00, T/R character sets at $10.00, silicone pads at $2.00, foot pedals at $5.00 and heating tubes at $6.00. FH-500A stays quote on request.

Machine prices follow the published USD list in `src/data/products.ts`. Dual-model pages (A3/A3S, T5/T5S, T10-1/T10S-1 and the other S or dual-head pairs) show a starting price for the standard configuration and let the buyer select the taller variant on the quote form. Inkjet machines include one cartridge per print head. Shipping is quoted separately.

## Run locally

This version uses Astro with React islands for the cart and product gallery. Install dependencies and start the development server:

```powershell
npm install
npm run dev
```

Then open `http://localhost:4321`.

## Included flows

- Responsive homepage with factory-direct positioning, a composite hero photo of real listed machines, and a single horizontal-scrolling product row.
- Independent Astro product pages at `/products/<slug>/`, with specifications, thumbnails and supplied detail-image galleries (5–6 images per machine).
- Category structure for inkjet printers, coding machines, ribbon coders, ink-wheel coders, ribbons, type characters and copper heads.
- React cart island with local-storage persistence and product image lightbox with arrows and keyboard controls.
- Quote entry posts to `https://formspree.io/f/xppalleq` and redirects to the on-site thank-you page. The endpoint is not named in the page copy.
- Shipping is explicitly quoted after the customer provides a delivery address; product prices are in USD and exclude shipping.
- SEO blog at `/blog/` with buyer guides linked to product pages, plus `sitemap.xml` and `robots.txt`.

Product assets are copied into `public/assets/products/` from the supplied folders. The old AI-generated hero (`public/assets/generated/hero-coding-machine.png`) is no longer used.

## Cloudflare Workers deployment

This repository is prepared for Cloudflare Workers Static Assets deployment:

- Production branch: `main`
- Build command: `npm install && npm run build`
- Deploy command: `npx wrangler deploy`
- Static assets directory: `dist/` (configured in `wrangler.jsonc`)
- Custom domain: configure `codingmachinestore.com` under Workers & Pages → Workers → Custom domains

Cloudflare Workers will automatically redeploy the site after each push to the connected GitHub repository.
