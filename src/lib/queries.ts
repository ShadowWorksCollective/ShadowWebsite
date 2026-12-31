import { getCollection, type CollectionEntry } from 'astro:content';
import type { ImageMetadata } from 'astro';
import { chapterId, eventEnd, formatEventDate } from './format';
import { entryAsset, entryMedia, parseVideoLink, resolveImage, resolveVideo, type Media } from './images';

/**
 * The data layer. ALL filtering/sorting lives here so the presentation
 * components stay dumb and the same <IndexTable> can be reused everywhere.
 * getCollection() runs at BUILD time, so anything that depends on today's date
 * (an event's "Upcoming" label and ticket link) carries its end time in
 * `until` and is shown or hidden in the browser (see BaseLayout).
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

// ---- Photos shared between pages -------------------------------------------

export interface MediaSource {
  /** `label`: the title with the page's year, used as a photo's caption when none is written. */
  pages: Map<string, { title: string; label: string; href: string; draft: boolean }>;
  /** "works/iris/cover.jpg" → the alt text that photo has on its own page. */
  alts: Map<string, string>;
}

/**
 * Every page a photo can be borrowed from ("events/iris-origin-festival-2026"): its title, link,
 * draft state, and its photos' alt text. Used by the Gallery page and by gallery items that show
 * a photo from another page (`media`, e.g. a linked event's photo on a work page).
 */
/** "Iris" + 2026 → "Iris, 2026"; a title that already holds its year stays as it is. */
export const withYear = (title: string, year: number) =>
  new RegExp(`\\b${year}\\b`).test(title) ? title : `${title}, ${year}`;

export async function sharedMedia(): Promise<MediaSource> {
  const pages: MediaSource['pages'] = new Map();
  const alts = new Map<string, string>();
  const addPage = (kind: 'works' | 'events' | 'commissions', e: Work | Event | Commission) => {
    const key = `${kind}/${e.id}`;
    // Works and commissions have a year; an event's is the year it starts.
    const year = 'year' in e.data ? e.data.year : e.data.startDate.getUTCFullYear();
    pages.set(key, { title: e.data.title, label: withYear(e.data.title, year), href: `/${key}`, draft: !published(e) });
    const d = e.data as { cover?: string; coverAlt?: string; poster?: string; posterAlt?: string; gallery: { src?: string; alt?: string }[] };
    if (d.cover && d.coverAlt) alts.set(`${key}/${d.cover}`, d.coverAlt);
    if (d.poster && d.posterAlt) alts.set(`${key}/${d.poster}`, d.posterAlt);
    for (const g of d.gallery) if (g.src && g.alt) alts.set(`${key}/${g.src}`, g.alt);
  };
  (await getCollection('works')).forEach((e) => addPage('works', e));
  (await getCollection('events')).forEach((e) => addPage('events', e));
  (await getCollection('commissions')).forEach((e) => addPage('commissions', e));
  return { pages, alts };
}

// ---- The site-wide gallery page -------------------------------------------

export interface GalleryTab {
  name: string;
  /** '' for All; else the tab's URL part, e.g. "event-lighting" (/gallery/event-lighting). */
  slug: string;
  intro?: string;
  media: Media[];
}

/** "Event Lighting" → "event-lighting". */
export const tabSlug = (name: string) => chapterId(name).slice(3);
const VIDEO_FILE = /\.(mp4|webm|mov|m4v)$/i;

/**
 * The gallery page's items, resolved, and its tabs: All first, then the tabs in their set order,
 * each holding the items tagged with its name. An item from a draft page is left out of the
 * live site; a file that has gone missing is skipped with a warning rather than failing the build.
 */
export async function getGallery(): Promise<{ title: string; intro?: string; tabs: GalleryTab[] } | null> {
  const entry = (await getCollection('gallery'))[0];
  if (!entry) return null;
  const { title, intro, tabs, items } = entry.data;

  const { pages, alts } = await sharedMedia();

  const all: { media: Media; tags: string[] }[] = [];
  for (const it of items) {
    // "works/iris/photo.jpg" belongs to the page "works/iris".
    const own = it.media?.split('/').slice(0, 2).join('/');
    const page = pages.get(it.page || own || '') ?? (it.media?.startsWith('about/') ? { title: 'About', label: 'About', href: '/about', draft: false } : undefined);
    if (page?.draft) continue;
    const common = { layout: it.layout, shape: it.shape, side: it.side, caption: it.caption || page?.label, href: page?.href };
    let media: Media | undefined;
    try {
      if (it.media && VIDEO_FILE.test(it.media))
        media = { ...common, type: 'video', provider: 'file', src: resolveVideo(`/src/content/${it.media}`), loop: it.loop };
      else if (it.media)
        media = { ...common, type: 'image', image: resolveImage(`/src/content/${it.media}`), alt: alts.get(it.media) ?? page?.title ?? '' };
      else if (it.video) {
        const v = parseVideoLink(it.video);
        if (v) media = { ...common, type: 'video', ...v };
      }
    } catch {
      console.warn(`[gallery] Skipping "${it.media}": the file is no longer on the site.`);
    }
    if (media) all.push({ media, tags: (it.tabs ?? '').split(',').map(tabSlug).filter(Boolean) });
  }

  return {
    title,
    intro,
    tabs: [
      { name: 'All', slug: '', media: all.map((x) => x.media) },
      ...tabs.map((t) => {
        const slug = tabSlug(t.name);
        return { name: t.name, slug, intro: t.intro, media: all.filter((x) => x.tags.includes(slug)).map((x) => x.media) };
      }),
    ],
  };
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
  /** Ticket link, shown only while an event is upcoming. */
  ticketUrl?: string;
  image?: ImageMetadata;
  imageAlt: string;
  /** Events: when it's over (ms). The "Upcoming" label and ticket link show until then. */
  until?: number;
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

function eventRow(e: Event, titles: Titles): IndexRow {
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
    ticketUrl: d.ticketUrl,
    image: d.poster ? entryAsset(e, d.poster) : undefined,
    imageAlt: d.posterAlt ?? '',
    until: eventEndTime(e),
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
    featured: c.data.featured,
    order: c.data.order,
    time: 0,
  };
}

const byIndexOrder = (a: IndexRow, b: IndexRow): number =>
  b.year - a.year || b.time - a.time || a.title.localeCompare(b.title);

/** Every published entry as one archive, newest first. Optionally one kind only. */
export async function getIndexRows(kind?: IndexKind): Promise<IndexRow[]> {
  const rows: IndexRow[] = [];
  const titles: Titles = new Map((await getAllWorks()).map((w) => [w.id, w.data.title]));
  if (!kind || kind === 'work') rows.push(...(await Promise.all((await getAllWorks()).map(workRow))));
  if (!kind || kind === 'event') rows.push(...(await getAllEvents()).map((e) => eventRow(e, titles)));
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
