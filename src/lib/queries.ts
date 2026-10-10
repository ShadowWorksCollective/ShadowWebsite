import { getCollection, type CollectionEntry } from 'astro:content';
import type { ImageMetadata } from 'astro';
import { eventEnd } from './format';
import { entryAsset } from './images';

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
  /** Event venue/city, commission client, or a work's debut venue. */
  place: string;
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

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function eventRow(e: Event, now: number): IndexRow {
  const d = e.data;
  return {
    kind: 'event',
    href: `${KIND_BASE.event}/${e.id}`,
    title: d.title,
    year: d.startDate.getUTCFullYear(),
    place: d.city ?? d.venue,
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
  const debut = shown.at(-1);
  return {
    kind: 'work',
    href: `${KIND_BASE.work}/${w.id}`,
    title: w.data.title,
    year: w.data.year,
    place: debut ? debut.data.venue : w.data.medium.slice(0, 1).map(cap).join(''),
    image: entryAsset(w, w.data.cover),
    imageAlt: w.data.coverAlt,
    upcoming: false,
    featured: w.data.featured,
    order: w.data.order,
    time: 0,
  };
}

function commissionRow(c: Commission): IndexRow {
  return {
    kind: 'commission',
    href: `${KIND_BASE.commission}/${c.id}`,
    title: c.data.title,
    year: c.data.year,
    place: c.data.client,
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
  if (!kind || kind === 'work') rows.push(...(await Promise.all((await getAllWorks()).map(workRow))));
  if (!kind || kind === 'event') rows.push(...(await getAllEvents()).map((e) => eventRow(e, now)));
  if (!kind || kind === 'commission') rows.push(...(await getAllCommissions()).map(commissionRow));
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
