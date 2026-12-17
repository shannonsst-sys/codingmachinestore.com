export const LOCALES = ['en', 'es', 'pt', 'fr', 'de', 'ar', 'ru', 'ko'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';
export const TRANSLATED_LOCALES = LOCALES.filter((locale) => locale !== 'en');

export const LOCALE_META: Record<Locale, { hreflang: string; htmlLang: string; dir: 'ltr' | 'rtl'; native: string }> = {
  en: { hreflang: 'en', htmlLang: 'en', dir: 'ltr', native: 'EN' },
  es: { hreflang: 'es', htmlLang: 'es', dir: 'ltr', native: 'Español' },
  pt: { hreflang: 'pt', htmlLang: 'pt', dir: 'ltr', native: 'Português' },
  fr: { hreflang: 'fr', htmlLang: 'fr', dir: 'ltr', native: 'Français' },
  de: { hreflang: 'de', htmlLang: 'de', dir: 'ltr', native: 'Deutsch' },
  ar: { hreflang: 'ar', htmlLang: 'ar', dir: 'rtl', native: 'العربية' },
  ru: { hreflang: 'ru', htmlLang: 'ru', dir: 'ltr', native: 'Русский' },
  ko: { hreflang: 'ko', htmlLang: 'ko', dir: 'ltr', native: '한국어' },
};

const ORIGIN = 'https://codingmachinestore.com';

const TRANSLATED = [
  /^\/$/,
  /^\/products\/$/,
  /^\/products\/[^/]+\/$/,
  /^\/category\/[^/]+\/$/,
  /^\/about\/$/,
  /^\/contact\/$/,
  /^\/shipping-policy\/$/,
  /^\/return-policy\/$/,
  /^\/thank-you\/$/,
];

export function isLocale(value: string | undefined): value is Locale {
  return LOCALES.includes(value as Locale);
}

export function normalizePath(pathname: string) {
  const path = pathname.startsWith('/') ? pathname : `/${pathname}`;
  if (path === '/') return '/';
  return path.endsWith('/') ? path : `${path}/`;
}

export function splitLocale(pathname: string): { locale: Locale; bare: string } {
  const path = normalizePath(pathname);
  const match = path.match(/^\/(es|pt|fr|de|ar|ru|ko)(\/.*)$/);
  if (!match) return { locale: 'en', bare: path };
  return { locale: match[1] as Locale, bare: normalizePath(match[2]) };
}

export function localePath(locale: Locale, barePath: string) {
  const bare = normalizePath(barePath);
  if (locale === 'en') return bare;
  return bare === '/' ? `/${locale}/` : `/${locale}${bare}`;
}

export function hasTranslation(barePath: string) {
  return TRANSLATED.some((pattern) => pattern.test(normalizePath(barePath)));
}

export function switchTarget(locale: Locale, pathname: string) {
  const { bare } = splitLocale(pathname);
  if (!hasTranslation(bare)) return locale === 'en' ? '/' : `/${locale}/`;
  return localePath(locale, bare);
}

export function absoluteUrl(path: string) {
  return ORIGIN + (path.startsWith('/') ? path : `/${path}`);
}

export function alternatesFor(pathname: string) {
  const { bare } = splitLocale(pathname);
  const translated = hasTranslation(bare);
  const english = absoluteUrl(bare);
  const links = LOCALES.map((locale) => ({
    hreflang: LOCALE_META[locale].hreflang,
    href: translated ? absoluteUrl(localePath(locale, bare)) : locale === 'en' ? english : absoluteUrl(`/${locale}/`),
  }));
  links.push({ hreflang: 'x-default', href: english });
  return links;
}

export function fill(template: string, vars: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? ''));
}
