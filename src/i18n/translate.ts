import type { Category } from '../data/categories';
import type { Product } from '../data/products';
import type { Locale } from './config';
import es from './dict/es.json';
import pt from './dict/pt.json';
import fr from './dict/fr.json';
import de from './dict/de.json';
import ar from './dict/ar.json';
import ru from './dict/ru.json';
import ko from './dict/ko.json';

const dictionaries: Record<Locale, Record<string, string>> = { en: {}, es, pt, fr, de, ar, ru, ko };

export function tr(locale: Locale, text: string | undefined | null): string {
  if (!text) return '';
  if (locale === 'en') return text;
  return dictionaries[locale][text] ?? text;
}

export function trList(locale: Locale, text: string) {
  return text.split(' · ').map((part) => tr(locale, part.trim())).filter(Boolean);
}

export function localizeCategory<T extends Category>(category: T, locale: Locale): T {
  if (locale === 'en') return category;
  return {
    ...category,
    label: tr(locale, category.label),
    title: tr(locale, category.title),
    description: tr(locale, category.description),
  };
}

export function localizeProduct<T extends Product>(product: T, locale: Locale): T {
  if (locale === 'en') return product;
  return {
    ...product,
    name: tr(locale, product.name),
    type: tr(locale, product.type),
    badge: tr(locale, product.badge),
    subcategory: tr(locale, product.subcategory),
    description: tr(locale, product.description),
    longDescription: tr(locale, product.longDescription),
    applications: trList(locale, product.applications).join(' · '),
    priceLabel: product.priceLabel ? tr(locale, product.priceLabel) : product.priceLabel,
    priceUnit: product.priceUnit ? tr(locale, product.priceUnit) : product.priceUnit,
    priceNote: product.priceNote ? tr(locale, product.priceNote) : product.priceNote,
    notesPrompt: product.notesPrompt ? tr(locale, product.notesPrompt) : product.notesPrompt,
    imageAlts: product.imageAlts
      ? Object.fromEntries(Object.entries(product.imageAlts).map(([src, alt]) => [src, tr(locale, alt)]))
      : product.imageAlts,
    specs: product.specs.map(([label, value]) => [tr(locale, label), tr(locale, value)]),
    options: product.options?.map((option) => ({
      ...option,
      label: tr(locale, option.label),
      helper: option.helper ? tr(locale, option.helper) : option.helper,
      values: option.values.map((value) => ({
        ...value,
        label: tr(locale, value.label),
        description: value.description ? tr(locale, value.description) : value.description,
        contents: value.contents ? tr(locale, value.contents) : value.contents,
      })),
    })),
  };
}
