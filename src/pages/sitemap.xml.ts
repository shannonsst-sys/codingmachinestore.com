import { getCollection } from 'astro:content';
import { categories } from '../data/categories';
import { products } from '../data/products';
import { absoluteUrl, LOCALES, localePath } from '../i18n/config';

const paths = [
  '/',
  '/products/',
  '/about/',
  '/contact/',
  '/shipping-policy/',
  '/return-policy/',
  '/thank-you/',
  ...products.map((product) => `/products/${product.slug}/`),
  ...categories.map((category) => `/category/${category.slug}/`),
];

export async function GET() {
  const posts = await getCollection('blog');
  const blogPaths = ['/blog/', ...posts.map((post) => `/blog/${post.id.replace(/\.md$/, '')}/`)];
  const urls = [
    ...paths.flatMap((path) => LOCALES.map((locale) => ({ loc: absoluteUrl(localePath(locale, path)), path }))),
    ...blogPaths.map((path) => ({ loc: absoluteUrl(path), path })),
  ];
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((url) => `  <url><loc>${url.loc}</loc></url>`).join('\n')}
</urlset>
`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
