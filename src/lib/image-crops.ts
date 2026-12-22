// Added with the visual editor (@ave/astro docs/SPEC.md §6.4), but the site's own: it never imports the
// editor. Delete it (and FocusPoints) and images fall back to centre crops; nothing else changes.
//
// Finds every content image and its crop, by URL, so crops apply wherever an image appears
// without passing crop data through templates:
//   - the focus point (`coverCrop.focus`, gallery item `crop.focus`) applies EVERYWHERE the
//     image is shown with object-fit: cover, through <FocusPoints /> in your layout's <head>;
//   - a placement crop (`coverCrop.thumb: [x, y, w, h]`) applies only where the template
//     renders the image with <Img placement="thumb" aspect="11/6" />.
//
// Crops live in the entry file next to the image (plain YAML, hand-editable):
//   cover: cover.jpg
//   coverCrop:
//     focus: [0.42, 0.3]              # x, y (fractions 0-1 of the original image)
//     thumb: [0.1, 0.05, 0.8, 0.6]    # x, y, w, h for the "thumb" placement only
//   gallery:
//     - src: a.jpg
//       crop: { focus: [0.5, 0.2] }   # gallery item (or item.value.crop for Keystatic conditionals)
//
// Rule used to find them (no per-field config): a field with a sibling `<field>Crop` is an image
// (file name, URL, or astro:assets image()), and so is a `src` with a `crop` beside it.
import { getCollection } from 'astro:content';
import type { ImageMetadata } from 'astro';

// ---- Filled in for this site ---------------------------------------------------------------
/** Collections that hold images (entries, data and singleton collections alike). */
const COLLECTIONS: string[] = ['works', 'events', 'commissions', 'settings', 'design', 'about'];
/**
 * Every content image, exactly as your site already globs them (same pattern and options, so
 * Vite resolves the same URLs). ImageMetadata (astro:assets) or `?url` strings both work, as do
 * whole modules (no `import: 'default'`) and lazy globs (no `eager`).
 */
const FILES: Record<string, any> = import.meta.glob<any>('/src/content/**/*.{jpg,jpeg,png,webp,avif,gif}',
  { eager: true });
// --------------------------------------------------------------------------------------------

export type Point = [number, number];
export type Rect = [number, number, number, number];
export type Crop = { focus?: Point } & Record<string, Point | Rect | undefined>;
export type ImageSrc = ImageMetadata | string;

const num = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const clamp = (n: number) => Math.min(1, Math.max(0, n));

/** The URL an image is served from, without query (dev `?origWidth=…`). */
export const urlOf = (src: ImageSrc) => (typeof src === 'string' ? src : src.src).split('?')[0]!;

const isMeta = (v: unknown): v is ImageMetadata =>
  !!v && typeof v === 'object' && typeof (v as ImageMetadata).src === 'string' && num((v as ImageMetadata).width);

let cache: Promise<Map<string, Crop>> | undefined;
let cachedAt = 0;

/** URL → crop for every content image that has one. Built once per build (every 2 s in dev). */
export function allCrops(): Promise<Map<string, Crop>> {
  // In dev, content edits reload the page: read them fresh, but only once per page render.
  if (import.meta.env.DEV && Date.now() - cachedAt > 2000) cache = undefined;
  if (!cache) {
    cachedAt = Date.now();
    cache = collect();
  }
  return cache;
}

async function collect(): Promise<Map<string, Crop>> {
  const out = new Map<string, Crop>();
  const load = async (path: string): Promise<ImageSrc | undefined> => {
    const file = typeof FILES[path] === 'function' ? await FILES[path]() : FILES[path];
    return file?.default ?? file;
  };
  for (const name of COLLECTIONS) {
    let entries: { filePath?: string; data: unknown }[];
    try {
      entries = (await getCollection(name as any)) as any;
    } catch {
      continue; // a collection that doesn't exist (yet) is not an error here
    }
    for (const entry of entries) {
      const dir = entry.filePath ? `/${entry.filePath.replace(/^\/+/, '').replace(/\/[^/]+$/, '')}` : undefined;
      const found: [value: unknown, crop: unknown][] = [];
      walk(entry.data, (value, crop) => found.push([value, crop]));
      for (const [value, crop] of found) {
        if (!crop || typeof crop !== 'object') continue;
        let url: string | undefined;
        if (isMeta(value)) url = urlOf(value);
        else if (typeof value === 'string' && /^https?:\/\//i.test(value)) url = value;
        else if (typeof value === 'string' && dir) {
          const file = await load(value.startsWith('/') ? value : `${dir}/${value.replace(/^\.\//, '')}`);
          if (file) url = urlOf(file);
        }
        if (url && !out.has(url)) out.set(url, crop as Crop); // same file twice: first one wins
      }
    }
  }
  return out;
}

function walk(node: unknown, add: (value: unknown, crop: unknown) => void, depth = 0): void {
  if (!node || typeof node !== 'object' || depth > 8) return;
  if (Array.isArray(node)) {
    for (const item of node) walk(item, add, depth + 1);
    return;
  }
  const obj = node as Record<string, unknown>;
  for (const [key, value] of Object.entries(obj)) {
    const crop = obj[`${key}Crop`] ?? (key === 'src' ? obj.crop : undefined);
    if (crop && (typeof value === 'string' || isMeta(value))) {
      add(value, crop);
    } else if (value && typeof value === 'object' && !isMeta(value)) {
      walk(value, add, depth + 1);
    }
  }
}

/** The crop stored for an image (by its URL), or undefined. */
export async function cropFor(src: ImageSrc | null | undefined): Promise<Crop | undefined> {
  if (!src) return undefined;
  return (await allCrops()).get(urlOf(src));
}

/** A usable rect for `placement`: four numbers, w/h > 0, inside the image. */
export function placementRect(crop: Crop | undefined, placement?: string): Rect | undefined {
  const r = placement && placement !== 'focus' ? crop?.[placement] : undefined;
  if (!Array.isArray(r) || r.length !== 4 || !r.every(num)) return undefined;
  const x = clamp(r[0]);
  const y = clamp(r[1]);
  const w = Math.min(r[2], 1 - x);
  const h = Math.min(r[3], 1 - y);
  return w > 0 && h > 0 ? [x, y, w, h] : undefined;
}

/** The focus point (or a placement's own point), if well-formed. */
export function focusPoint(crop: Crop | undefined, placement?: string): Point | undefined {
  const own = placement && placement !== 'focus' ? crop?.[placement] : undefined;
  const p = Array.isArray(own) && own.length === 2 ? own : crop?.focus;
  return Array.isArray(p) && p.length === 2 && p.every(num) ? [clamp(p[0]), clamp(p[1])] : undefined;
}

const fmt = (n: number) => String(Math.round(n * 10000) / 10000);
const pct = (n: number) => `${fmt(n * 100)}%`;
const cssStr = (s: string) => `"${s.replace(/["\\]/g, '\\$&').replace(/\n/g, '')}"`;

/**
 * Selectors matching every <img> showing the file served at `url`, in dev and in builds:
 *  - build: `/_astro/cover.HASH.jpg` → its optimised copies are `/_astro/cover.HASH_xyz.webp`,
 *    so the URL without its extension matches the original and every resized version;
 *  - dev: `/@fs/…/cover.jpg` (or `/src/content/…`) appears as is, or URL-encoded inside
 *    `/_image?href=…` for astro:assets images.
 */
export function imgSelectors(url: string): string[] {
  const base = url.replace(/\.[a-z0-9]+$/i, '');
  const keys = /\/_astro\//.test(url) ? [base] : [url, encodeURIComponent(url)];
  return keys.map((k) => `img[src*=${cssStr(k)}]`);
}

/**
 * CSS for <FocusPoints />: each image with a focus point gets `object-position` wherever it is
 * shown (only visible with object-fit: cover). Zero specificity (`:where`), so any site rule
 * that sets object-position (a lightbox with object-fit: contain, say) still wins, and images
 * rendered by <Img> (data-img-crop) keep their own placement crop.
 */
export async function focusCss(): Promise<string> {
  const rules: string[] = [];
  for (const [url, crop] of await allCrops()) {
    const f = focusPoint(crop);
    if (!f || (f[0] === 0.5 && f[1] === 0.5)) continue;
    const sel = imgSelectors(url).map((s) => `${s}:not([data-img-crop])`).join(',');
    rules.push(`:where(${sel}){object-position:${pct(f[0])} ${pct(f[1])}}`);
  }
  return rules.join('\n');
}

/**
 * Inline CSS custom properties that show a crop in an object-fit: cover frame of aspect
 * `frameAspect` (width / height), for an image of aspect `imageAspect`. A rect is shown as fully
 * as the frame allows (zoomed with `scale`, never below cover); a point is used as the
 * object-position. Rect math mirrors cropToObjectPosition in @ave/core (copied: sites don't
 * import the editor).
 */
export function cropVars(crop: Rect | Point, imageAspect: number | undefined, frameAspect: number | undefined) {
  // A point is a plain object-position (as in <FocusPoints /> and the editor's preview).
  if (crop.length === 2) return { pos: `${pct(crop[0])} ${pct(crop[1])}`, scale: 1, origin: undefined };
  let s = 1;
  const cx = crop[0] + crop[2] / 2;
  const cy = crop[1] + crop[3] / 2;
  if (!imageAspect || !frameAspect) return { pos: `${pct(cx)} ${pct(cy)}`, scale: 1, origin: undefined };
  const vw = imageAspect > frameAspect ? frameAspect / imageAspect : 1; // visible part under cover
  const vh = imageAspect > frameAspect ? 1 : imageAspect / frameAspect;
  s = Math.max(1, Math.min(vw / crop[2], vh / crop[3]));
  const lim = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
  const axis = (v: number, c: number) => {
    const VW = v / s;
    const u0 = lim(c - VW / 2, 0, 1 - VW);
    const p = v >= 1 ? 0.5 : lim(u0 / (1 - v), 0, 1);
    const I = 1 / v;
    const A = (1 - I) * p + u0 * I;
    return { p, o: s > 1 ? (s * A) / (s - 1) : 0.5 };
  };
  const ax = axis(vw, cx);
  const ay = axis(vh, cy);
  return {
    pos: `${pct(ax.p)} ${pct(ay.p)}`,
    scale: Math.round(s * 10000) / 10000,
    origin: s > 1 ? `${pct(ax.o)} ${pct(ay.o)}` : undefined,
  };
}

/** `'3/2'`, `'4 / 5'`, `'1.5'`, 1.5 → width / height. */
export function parseAspect(a: string | number | undefined): number | undefined {
  if (typeof a === 'number') return a > 0 && Number.isFinite(a) ? a : undefined;
  const m = a?.trim().match(/^(\d+(?:\.\d+)?)\s*(?:[/:]\s*(\d+(?:\.\d+)?))?$/);
  if (!m) return undefined;
  const v = Number(m[1]) / (m[2] ? Number(m[2]) : 1);
  return Number.isFinite(v) && v > 0 ? v : undefined;
}
