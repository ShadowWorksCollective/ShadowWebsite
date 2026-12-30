// Structured data (schema.org JSON-LD) for search engines and AI assistants.
// BaseLayout always emits the collective + website; detail pages add their own item.
import type { ImageMetadata } from 'astro';
import type { DatePrecision } from './format';

export type JsonLd = Record<string, unknown>;

const SITE = 'https://shadowworks.studio';
export const ORG_ID = `${SITE}/#org`;
const abs = (path: string) => new URL(path, SITE).href;
const img = (image?: ImageMetadata) => (image ? abs(image.src) : undefined);

/** The collective and the website, on every page. */
export function siteGraph(s: {
  description?: string;
  email?: string;
  socials: { url: string }[];
}): JsonLd[] {
  return [
    {
      '@type': 'Organization',
      '@id': ORG_ID,
      name: 'ShadowWorks',
      url: `${SITE}/`,
      description: s.description,
      email: s.email,
      // "We are based between Bristol, Stroud and Falmouth, UK"
      areaServed: ['Bristol', 'Stroud', 'Falmouth'].map((name) => ({
        '@type': 'City',
        name,
        containedInPlace: { '@type': 'Country', name: 'United Kingdom' },
      })),
      knowsAbout: ['Light art', 'Audiovisual installation', 'Event lighting', 'Generative visuals', 'Live visuals'],
      sameAs: s.socials.map((x) => x.url),
    },
    { '@type': 'WebSite', '@id': `${SITE}/#website`, name: 'ShadowWorks', url: `${SITE}/`, publisher: { '@id': ORG_ID } },
  ];
}

export function workLd(w: {
  slug: string;
  title: string;
  year: number;
  description: string;
  medium: string[];
  image?: ImageMetadata;
}): JsonLd {
  return {
    '@type': 'VisualArtwork',
    '@id': abs(`/works/${w.slug}/#work`),
    name: w.title,
    url: abs(`/works/${w.slug}/`),
    description: w.description,
    dateCreated: String(w.year),
    artMedium: w.medium.length ? w.medium.join(', ') : undefined,
    image: img(w.image),
    creator: { '@id': ORG_ID },
  };
}

/** A date as precise as we know it: "2024", "2025-05" or "2025-05-03". */
const isoDate = (d: Date, p: DatePrecision) =>
  d.toISOString().slice(0, p === 'year' ? 4 : p === 'month' ? 7 : 10);

export function eventLd(e: {
  slug: string;
  title: string;
  description: string;
  startDate: Date;
  endDate?: Date;
  precision: DatePrecision;
  venue: string;
  city?: string;
  image?: ImageMetadata;
  works: { slug: string }[];
}): JsonLd {
  return {
    '@type': 'Event',
    name: e.title,
    url: abs(`/events/${e.slug}/`),
    description: e.description,
    startDate: isoDate(e.startDate, e.precision),
    endDate: e.endDate ? isoDate(e.endDate, e.precision) : undefined,
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: {
      '@type': 'Place',
      name: e.venue,
      address: e.city ? { '@type': 'PostalAddress', addressLocality: e.city, addressCountry: 'GB' } : undefined,
    },
    image: img(e.image),
    performer: { '@id': ORG_ID },
    workPerformed: e.works.length ? e.works.map((w) => ({ '@id': abs(`/works/${w.slug}/#work`) })) : undefined,
  };
}

export function commissionLd(c: {
  slug: string;
  title: string;
  year: number;
  description: string;
  client: string;
  image?: ImageMetadata;
}): JsonLd {
  return {
    '@type': 'CreativeWork',
    name: c.title,
    url: abs(`/commissions/${c.slug}/`),
    description: c.description,
    dateCreated: String(c.year),
    image: img(c.image),
    creator: { '@id': ORG_ID },
    sponsor: { '@type': 'Organization', name: c.client },
  };
}
