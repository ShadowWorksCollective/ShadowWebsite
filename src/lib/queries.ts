import { getCollection, type CollectionEntry } from 'astro:content';
import type { ImageMetadata } from 'astro';
import { eventEnd, formatEventDate } from './format';
import { entryAsset, entryMedia } from './images';

/**
 * The data layer. ALL filtering/sorting lives here so the presentation
 * components stay dumb and the same <IndexTable> can be reused everywhere.
 * Note: getCollection() runs at BUILD time, so "now" is frozen at deploy —
 * schedule a periodic rebuild so the upcoming/past split stays current.
 */

const isProd = import.meta.env.PROD;
const published = <T extends { data: { draft?: boolean } }>(entry: T): boolean =>
  isProd ? !entry.data.draft : true;

type Work = CollectionEntry<'works'>;
type Event = CollectionEntry<'events'>;
type Commission = CollectionEntry<'commissions'>;

const eventEndTime = (e: Event): number =>
  eventEnd(e.data.startDate, e.data.endDate, e.data.datePrecision).getTime();

const byFeaturedOrder = (a: Work | Commission, b: Work | Commission): number =>
  (a.data.order ?? Infinity) - (b.data.order ?? Infinity) ||
  b.data.year - a.data.year ||
  a.data.title.localeCompare(b.data.title);

const byYearDesc = (a: Work | Commission, b: Work | Commission): number =>
  b.data.year - a.data.year || a.data.title.localeCompare(b.data.title);

// ---- Works -----------------------------------------------------------------

export async function getAllWorks(): Promise<Work[]> {
  return (await getCollection('works')).filter(published).sort(byYearDesc);
}

export async function getFeaturedWorks(limit?: number): Promise<Work[]> {
  const works = (await getCollection('works'))
    .filter(published)
    .filter((w) => w.data.featured)
    .sort(byFeaturedOrder);
  return typeof limit === 'number' ? works.slice(0, limit) : works;
}

// ---- Events ----------------------------------------------------------------

export async function getUpcomingEvents(limit?: number): Promise<Event[]> {
  const now = Date.now();
  const events = (await getCollection('events'))
    .filter(published)
    .filter((e) => eventEndTime(e) >= now)
    .sort((a, b) => a.data.startDate.getTime() - b.data.startDate.getTime());
  return typeof limit === 'number' ? events.slice(0, limit) : events;
}

export async function getPastEvents(limit?: number): Promise<Event[]> {
  const now = Date.now();
  const events = (await getCollection('events'))
    .filter(published)
    .filter((e) => eventEndTime(e) < now)
    .sort((a, b) => b.data.startDate.getTime() - a.data.startDate.getTime());
  return typeof limit === 'number' ? events.slice(0, limit) : events;
}

export async function getAllEvents(): Promise<Event[]> {
  return (await getCollection('events'))
    .filter(published)
    .sort((a, b) => b.data.startDate.getTime() - a.data.startDate.getTime());
}

/** Reverse lookup: events whose relevantWorks references this work id. */
export async function getEventsForWork(workId: string): Promise<Event[]> {
  return (await getCollection('events'))
    .filter(published)
    .filter((e) => e.data.relevantWorks.some((ref) => ref.id === workId))
    .sort((a, b) => b.data.startDate.getTime() - a.data.startDate.getTime());
}

// ---- Commissions -----------------------------------------------------------

export async function getAllCommissions(): Promise<Commission[]> {
  return (await getCollection('commissions')).filter(published).sort(byYearDesc);
}

export async function getFeaturedCommissions(limit?: number): Promise<Commission[]> {
  const c = (await getCollection('commissions'))
    .filter(published)
    .filter((x) => x.data.featured)
    .sort(byFeaturedOrder);
  return typeof limit === 'number' ? c.slice(0, limit) : c;
}

// ---- Singletons ------------------------------------------------------------

export async function getSettings() {
  const all = await getCollection('settings');
  if (!all[0]) throw new Error('[queries] Missing site settings (src/content/settings/site.yaml).');
  return all[0];
}

export async function getDesign() {
  const all = await getCollection('design');
  if (!all[0]) throw new Error('[queries] Missing design settings (src/content/settings/design.yaml).');
  return all[0].data;
}

export async function getAbout() {
  const all = await getCollection('about');
  return all[0] ?? null;
}

// ---- The index (works + events + commissions as one archive) --------------

export type IndexKind = 'work' | 'event' | 'commission';

export interface IndexRow {
  kind: IndexKind;
  href: string;
  title: string;
  year: number;
  /** Event city/venue, or a site-specific work's location; '' otherwise. */
  place: string;
  /** Short description, shown when a row is expanded in the index. */
  blurb: string;
  /** Display date: "15 Aug 2025", "May 2025" or the year. */
  dateLabel: string;
  /** Extra facts shown when a row is expanded (empty values left out). */
  facts: Fact[];
  /** A few gallery images (not the cover) for the expanded row's mini strip. */
  strip: { image: ImageMetadata; alt: string }[];
  /** Ticket link, only while an event is upcoming. */
  ticketUrl?: string;
  image?: ImageMetadata;
  imageAlt: string;
  upcoming: boolean;
  featured: boolean;
  order?: number;
  /** Sort key within a year: event start date, else 0. */
  time: number;
}

const KIND_BASE: Record<IndexKind, string> = {
  work: '/works',
  event: '/events',
  commission: '/commissions',
};


export interface Fact {
  label: string;
  value?: string;
  links?: { label: string; href: string }[];
}
type Titles = Map<string, string>;
const workLinks = (refs: { id: string }[], titles: Titles) =>
  refs
    .filter((r) => titles.has(r.id))
    .map((r) => ({ label: titles.get(r.id)!, href: `${KIND_BASE.work}/${r.id}` }));
const facts = (list: Fact[]) => list.filter((f) => f.value || f.links?.length);
const STRIP = 4;
const stripOf = (entry: Parameters<typeof entryMedia>[0], gallery: Parameters<typeof entryMedia>[2]) =>
  entryMedia(entry, undefined, gallery)
    .flatMap((m) => (m.type === 'image' ? [{ image: m.image, alt: m.alt }] : []))
    .slice(0, STRIP);

function eventRow(e: Event, now: number, titles: Titles): IndexRow {
  const d = e.data;
  const dateLabel = formatEventDate(d.startDate, d.endDate, d.datePrecision);
  return {
    kind: 'event',
    href: `${KIND_BASE.event}/${e.id}`,
    title: d.title,
    year: d.startDate.getUTCFullYear(),
    place: d.city ?? d.venue,
    blurb: d.shortDescription,
    dateLabel,
    facts: facts([
      { label: 'Date', value: dateLabel },
      { label: 'Venue', value: [d.venue, d.city].filter(Boolean).join(', ') },
      { label: 'Works', links: workLinks(d.relevantWorks, titles) },
      { label: 'Artists', value: d.artists.join(', ') },
    ]),
    strip: stripOf(e, d.gallery),
    ticketUrl: eventEndTime(e) >= now ? d.ticketUrl : undefined,
    image: d.poster ? entryAsset(e, d.poster) : undefined,
    imageAlt: d.posterAlt ?? '',
    upcoming: eventEndTime(e) >= now,
    featured: d.featured,
    order: d.order,
    time: d.startDate.getTime(),
  };
}

async function workRow(w: Work): Promise<IndexRow> {
  const shown = await getEventsForWork(w.id);
  return {
    kind: 'work',
    href: `${KIND_BASE.work}/${w.id}`,
    title: w.data.title,
    year: w.data.year,
    place: w.data.location ?? '',
    blurb: w.data.shortDescription,
    dateLabel: String(w.data.year),
    facts: facts([
      { label: 'Medium', value: w.data.medium.join(', ') },
      { label: 'Location', value: w.data.location },
      {
        label: 'Shown at',
        links: shown.map((e) => ({ label: e.data.title, href: `${KIND_BASE.event}/${e.id}` })),
      },
      { label: 'Artists', value: w.data.artists.join(', ') },
    ]),
    strip: stripOf(w, w.data.gallery),
    image: entryAsset(w, w.data.cover),
    imageAlt: w.data.coverAlt,
    upcoming: false,
    featured: w.data.featured,
    order: w.data.order,
    time: 0,
  };
}

function commissionRow(c: Commission, titles: Titles): IndexRow {
  return {
    kind: 'commission',
    href: `${KIND_BASE.commission}/${c.id}`,
    title: c.data.title,
    year: c.data.year,
    place: '',
    blurb: c.data.shortDescription,
    dateLabel: String(c.data.year),
    facts: facts([
      { label: 'Client', value: c.data.client },
      { label: 'Works', links: workLinks(c.data.relevantWorks, titles) },
    ]),
    strip: stripOf(c, c.data.gallery),
    image: entryAsset(c, c.data.cover),
    imageAlt: c.data.coverAlt,
    upcoming: false,
    featured: c.data.featured,
    order: c.data.order,
    time: 0,
  };
}

const byIndexOrder = (a: IndexRow, b: IndexRow): number =>
  b.year - a.year || b.time - a.time || a.title.localeCompare(b.title);

/** Every published entry as one archive, newest first. Optionally one kind only. */
export async function getIndexRows(kind?: IndexKind): Promise<IndexRow[]> {
  const now = Date.now();
  const rows: IndexRow[] = [];
  const titles: Titles = new Map((await getAllWorks()).map((w) => [w.id, w.data.title]));
  if (!kind || kind === 'work') rows.push(...(await Promise.all((await getAllWorks()).map(workRow))));
  if (!kind || kind === 'event') rows.push(...(await getAllEvents()).map((e) => eventRow(e, now, titles)));
  if (!kind || kind === 'commission') rows.push(...(await getAllCommissions()).map((c) => commissionRow(c, titles)));
  return rows.sort(byIndexOrder);
}

/** Featured entries of any kind that have an image, for the homepage carousel. */
export async function getFeaturedRows(): Promise<IndexRow[]> {
  return (await getIndexRows())
    .filter((r) => r.featured && r.image)
    .sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity) || byIndexOrder(a, b));
}

/** Rows of one kind plus the counts every filter tab shows (/works, /events, /commissions). */
export async function getIndexPage(kind: IndexKind) {
  const all = await getIndexRows();
  const n = (k: IndexKind) => all.filter((r) => r.kind === k).length;
  return {
    rows: all.filter((r) => r.kind === kind),
    counts: { all: all.length, work: n('work'), event: n('event'), commission: n('commission') },
  };
}
