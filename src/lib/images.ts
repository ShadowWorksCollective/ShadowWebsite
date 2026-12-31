import type { ImageMetadata } from 'astro';
import { statSync } from 'node:fs';

/**
 * Resolves co-located content images (stored in frontmatter as bare filenames)
 * to optimizable astro:assets ImageMetadata. Eagerly globs every image under
 * src/content so lookups are synchronous in .astro components.
 */
const images = import.meta.glob<{ default: ImageMetadata }>(
  '/src/content/**/*.{jpg,jpeg,png,webp,avif,gif}',
  { eager: true },
);

/** Look up an image by its project-root path, e.g. "/src/content/works/iris/cover.jpg". */
export function resolveImage(path: string): ImageMetadata {
  const mod = images[path];
  if (!mod) {
    throw new Error(
      `[images] No image found at "${path}".\nKnown images:\n  ${Object.keys(images).join('\n  ')}`,
    );
  }
  return mod.default;
}

/**
 * Video files kept next to an entry (mp4, webm, mov, m4v). The build copies each one to
 * /_astro/ and these give its URL. Cloudflare serves files up to 25 MiB, so anything
 * bigger should go on YouTube or Vimeo (or be compressed first).
 */
const videos = import.meta.glob<string>('/src/content/**/*.{mp4,webm,mov,m4v,MP4,MOV}', {
  eager: true,
  query: '?url',
  import: 'default',
});
const MAX_VIDEO = 25 * 1024 * 1024;

/** Look up a video file by its project-root path; returns the URL it is served at. */
export function resolveVideo(path: string): string {
  const url = videos[path];
  if (!url) throw new Error(`[images] No video file found at "${path}".`);
  let size = 0;
  try {
    size = statSync(`.${path}`).size;
  } catch {
    /* not on disk where expected: let the build carry on */
  }
  if (size > MAX_VIDEO) {
    const msg = `[images] ${path} is ${(size / 1048576).toFixed(0)} MB. Cloudflare serves files up to 25 MB: compress it, or put it on YouTube or Vimeo and use a video link instead.`;
    if (import.meta.env.PROD) throw new Error(msg);
    console.warn(msg);
  }
  return url;
}

/** Every image and video file under src/content, as paths like "works/iris/cover.jpg". */
export const mediaFiles = () =>
  [...Object.keys(images), ...Object.keys(videos)].map((k) => k.replace('/src/content/', '')).sort();

/** A YouTube or Vimeo link (or a bare id) as provider + id. */
export function parseVideoLink(
  input: string,
  provider?: 'youtube' | 'vimeo' | 'file',
): { provider: 'youtube' | 'vimeo'; videoId: string } | undefined {
  const s = input.trim();
  if (!s) return undefined;
  const yt = s.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{6,})/);
  if (yt) return { provider: 'youtube', videoId: yt[1] };
  const vm = s.match(/vimeo\.com\/(?:.*\/)?(\d+)(?:\/([0-9a-f]+))?/);
  if (vm) return { provider: 'vimeo', videoId: vm[2] ? `${vm[1]}?h=${vm[2]}` : vm[1] };
  if (/^https?:/.test(s)) return undefined;
  return { provider: provider === 'vimeo' ? 'vimeo' : 'youtube', videoId: s };
}

type AnyEntry = { filePath?: string };

/**
 * Resolve a file co-located in an entry's folder (the folder containing
 * index.mdoc / site.yaml) to its ImageMetadata.
 */
export function entryAsset(entry: AnyEntry, filename: string): ImageMetadata {
  if (!entry.filePath) {
    throw new Error('[images] entry has no filePath; cannot resolve co-located asset.');
  }
  const dir = entry.filePath.replace(/\/[^/]+$/, ''); // strip "/index.mdoc" or "/site.yaml"
  const rooted = dir.startsWith('/') ? dir : `/${dir}`;
  return resolveImage(`${rooted}/${filename}`);
}

/** The URL of a video file co-located in an entry's folder. */
export function entryVideo(entry: AnyEntry, filename: string): string {
  const dir = (entry.filePath ?? '').replace(/\/[^/]+$/, '');
  return resolveVideo(`${dir.startsWith('/') ? dir : `/${dir}`}/${filename}`);
}

export type Layout = 'auto' | 'large' | 'half' | 'trio' | 'feature' | 'grid' | 'carousel';
export type Shape = 'auto' | 'wide' | 'cinema' | 'classic' | 'square' | 'tall' | 'vertical' | 'natural';
export type Side = 'auto' | 'left' | 'right';

type GalleryItem = {
  type: 'image' | 'video' | 'text';
  layout?: Layout;
  shape?: Shape;
  side?: Side;
  src?: string;
  alt?: string;
  provider?: 'youtube' | 'vimeo' | 'file';
  videoId?: string;
  file?: string;
  /** A photo or video file from another page, e.g. "events/iris-origin-festival-2026/crew.jpg". */
  media?: string;
  loop?: boolean;
  caption?: string;
  heading?: string;
  text?: string;
};

/** `href` makes the caption a link (the site-wide gallery links each item to its page). */
type Common = { layout: Layout; shape?: Shape; side?: Side; caption?: string; href?: string };
export type Media =
  | (Common & { type: 'image'; image: ImageMetadata; alt: string })
  /** A YouTube or Vimeo embed. */
  | (Common & { type: 'video'; provider: 'youtube' | 'vimeo'; videoId: string })
  /** A video file served by the site. `loop`: plays silently on a loop, like a moving photo. */
  | (Common & { type: 'video'; provider: 'file'; src: string; loop: boolean })
  | { type: 'text'; heading?: string; text?: string };

/** Pages that gallery items can borrow from: see sharedMedia() in queries.ts. */
type Sources = {
  pages: Map<string, { title: string; label: string; href: string; draft: boolean }>;
  alts: Map<string, string>;
};
const VIDEO_FILE = /\.(mp4|webm|mov|m4v)$/i;

/**
 * A gallery item that shows a file from another page (`media`), e.g. a linked event's photo on a
 * work page. Its caption (default: that page's title and year) links to that page. Skipped, with a warning,
 * when the page or file is gone; left out of the live site when that page is a draft.
 */
function borrowed(g: GalleryItem, layout: Layout, from: Sources | undefined): Media | undefined {
  const path = g.media!;
  if (!from) return undefined; // e.g. the index's mini strips: own photos only
  const page = from?.pages.get(path.split('/').slice(0, 2).join('/'));
  if (!page) {
    console.warn(`[gallery] Skipping "${path}": its page is no longer on the site.`);
    return undefined;
  }
  if (page.draft) return undefined;
  const common = { layout, shape: g.shape, side: g.side, caption: g.caption || page.label, href: page.href };
  try {
    if (VIDEO_FILE.test(path))
      return { ...common, type: 'video', provider: 'file', src: resolveVideo(`/src/content/${path}`), loop: !!g.loop };
    return { ...common, type: 'image', image: resolveImage(`/src/content/${path}`), alt: g.alt || from.alts.get(path) || page.title };
  } catch {
    console.warn(`[gallery] Skipping "${path}": the file is no longer on the site.`);
    return undefined;
  }
}

/**
 * An entry's lead image (if any) followed by its gallery, resolved for rendering. `from` lets
 * gallery items show photos from other pages (see sharedMedia() in queries.ts).
 */
export function entryMedia(
  entry: AnyEntry,
  lead?: { src?: string; alt?: string; caption?: string },
  gallery: GalleryItem[] = [],
  from?: Sources,
): Media[] {
  const out: Media[] = [];
  if (lead?.src)
    out.push({
      type: 'image',
      layout: 'large',
      image: entryAsset(entry, lead.src),
      alt: lead.alt ?? '',
      caption: lead.caption,
    });
  for (const g of gallery) {
    const layout = g.layout ?? 'auto';
    if (g.type !== 'text' && g.media) {
      const m = borrowed(g, layout, from);
      if (m) out.push(m);
    } else if (g.type === 'image' && g.src)
      out.push({ type: 'image', layout, shape: g.shape, side: g.side, image: entryAsset(entry, g.src), alt: g.alt ?? '', caption: g.caption });
    else if (g.type === 'video' && g.provider === 'file' && g.file)
      out.push({ type: 'video', layout, shape: g.shape, side: g.side, provider: 'file', src: entryVideo(entry, g.file), loop: !!g.loop, caption: g.caption });
    else if (g.type === 'video' && g.videoId) {
      const v = parseVideoLink(g.videoId, g.provider);
      if (v) out.push({ type: 'video', layout, shape: g.shape, side: g.side, ...v, caption: g.caption });
    }
    else if (g.type === 'text' && (g.heading || g.text))
      out.push({ type: 'text', heading: g.heading, text: g.text });
  }
  return out;
}
