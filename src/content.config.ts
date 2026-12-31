import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/**
 * The schemas below are HALF of a two-part contract: keystatic.config.ts must
 * stay in lockstep with these Zod schemas, since both describe the same files.
 * A mismatch fails the build with InvalidContentEntryFrontmatter. See CLAUDE.md.
 *
 * Images are stored as plain co-located FILENAMES (e.g. "cover.jpg") and resolved
 * to optimizable ImageMetadata at render time via src/lib/images.ts. This keeps
 * the folder-per-entry archive self-contained and sidesteps the Keystatic <-> the
 * astro `image()` helper relative-path friction, while still getting astro:assets
 * optimization (AVIF/WebP, responsive srcset).
 */

// Keystatic writes empty optional fields as null or "" — normalize those to
// "absent" so plain .optional() Zod fields don't reject them.
const opt = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess((v) => (v === null || v === '' ? undefined : v), schema.optional());

// A gallery item is a co-located image, an embedded provider video, or a block
// of text (optionally a chapter heading) shown between them.
// Gallery Size, Shape and feature Side; shared by page galleries and the Gallery page (see src/lib/gallery.ts).
const layoutField = z.enum(['auto', 'large', 'half', 'trio', 'feature', 'grid', 'carousel']).default('auto');
const shapeField = z.enum(['auto', 'wide', 'cinema', 'classic', 'square', 'tall', 'vertical', 'natural']).default('auto');
const sideField = z.enum(['auto', 'left', 'right']).default('auto');

const galleryItem = z.object({
  type: z.enum(['image', 'video', 'text']),
  // How an image/video sits in the media column (row presets, see src/lib/gallery.ts):
  // large = full width, half = pair, trio, feature (three Feature items: one large, two stacked),
  // grid = contact sheet, carousel = swipeable strip, auto = the page picks.
  layout: layoutField,
  // The row's photo shape (its height), read from the row's first item. auto = the Size's own.
  shape: shapeField,
  // Feature rows: which side the large photo sits on (first item). auto = alternate.
  side: sideField,
  src: opt(z.string()), // co-located filename, e.g. "gallery-1.jpg"
  crop: z.any().optional(), // crop set by the visual editor
  alt: opt(z.string()),
  // Video: a YouTube/Vimeo link (or id) in videoId, or provider "file" and a co-located video file.
  provider: opt(z.enum(['youtube', 'vimeo', 'file'])),
  videoId: opt(z.string()),
  file: opt(z.string()), // co-located video filename, e.g. "loop.mp4" (25 MB at most)
  // Or a photo/video file from another page, e.g. a linked event's photo on a work page:
  // "events/iris-origin-festival-2026/crew.jpg". Its caption links to that page.
  media: opt(z.string()),
  loop: z.boolean().default(false), // video file: plays silently on a loop, no controls
  caption: opt(z.string()),
  heading: opt(z.string()),
  text: opt(z.string()),
});

const works = defineCollection({
  loader: glob({ pattern: '**/index.mdoc', base: './src/content/works' }),
  schema: z.object({
    title: z.string(),
    year: z.coerce.number(),
    shortDescription: z.string(), // explicit field — NOT parsed from a heading
    cover: z.string(), // co-located filename, resolved via lib/images.ts
    coverCrop: z.any().optional(), // crop set by the visual editor
    coverAlt: z.string().min(1, { error: 'Cover alt text is required.' }),
    coverCaption: opt(z.string()),
    gallery: z.array(galleryItem).default([]),
    artists: z.array(z.string()).default([]),
    medium: z.array(z.string()).default([]),
    // Only for site-specific works; shown in the index "Place" column.
    location: opt(z.string()),
    featured: z.boolean().default(false), // homepage selection
    order: opt(z.coerce.number()), // manual ordering of featured works
    draft: z.boolean().default(false),
  }),
});

const events = defineCollection({
  loader: glob({ pattern: '**/index.mdoc', base: './src/content/events' }),
  schema: z.object({
    title: z.string(),
    startDate: z.coerce.date(),
    endDate: opt(z.coerce.date()), // multi-day runs: counts as "current" until endDate
    // How precisely the date is known. Archive entries ported from the old site
    // often only have a year; "year"/"month" display as "2024" / "May 2025".
    datePrecision: z.enum(['day', 'month', 'year']).default('day'),
    kind: z.enum(['music', 'exhibition', 'both']).default('exhibition'),
    venue: z.string(),
    city: opt(z.string()),
    shortDescription: z.string(),
    // SINGLE source of truth for the works <-> events relationship.
    relevantWorks: z.array(reference('works')).default([]),
    poster: opt(z.string()),
    posterCrop: z.any().optional(), // crop set by the visual editor
    posterAlt: opt(z.string()),
    posterCaption: opt(z.string()),
    gallery: z.array(galleryItem).default([]),
    artists: z.array(z.string()).default([]),
    ticketUrl: opt(z.url()),
    featured: z.boolean().default(false), // homepage carousel
    order: opt(z.coerce.number()), // manual ordering of featured items
    draft: z.boolean().default(false),
  }),
});

const commissions = defineCollection({
  loader: glob({ pattern: '**/index.mdoc', base: './src/content/commissions' }),
  schema: z.object({
    title: z.string(),
    client: z.string(),
    year: z.coerce.number(),
    shortDescription: z.string(),
    cover: z.string(),
    coverCrop: z.any().optional(), // crop set by the visual editor
    coverAlt: z.string().min(1, { error: 'Cover alt text is required.' }),
    coverCaption: opt(z.string()),
    gallery: z.array(galleryItem).default([]),
    relevantWorks: z.array(reference('works')).default([]), // optional cross-link
    featured: z.boolean().default(false),
    order: opt(z.coerce.number()),
    draft: z.boolean().default(false),
  }),
});

// Global site settings — a Keystatic singleton stored as a body-less YAML file.
const settings = defineCollection({
  loader: glob({ pattern: 'site.yaml', base: './src/content/settings' }),
  schema: z.object({
    homeTitle: opt(z.string()), // homepage <title>; other pages are "Page — ShadowWorks"
    heroHeadline: z.string(),
    heroTagline: opt(z.string()),
    heroPoster: z.string(), // co-located filename in src/content/settings/
    heroPosterCrop: z.any().optional(), // crop set by the visual editor
    heroPosterAlt: z.string().min(1, { error: 'Hero poster alt text is required.' }),
    heroVideoSrc: opt(z.string()), // optional self-hosted loop in public/ (mp4)
    heroVideoWebm: opt(z.string()), // optional webm source in public/
    contactEmail: opt(z.email()),
    contactForm: z.boolean().default(false), // off until the Worker can send email
    contactText: opt(z.string()),
    location: opt(z.string()),
    faq: z
      .array(z.object({ question: z.string(), answer: z.string() }))
      .default([]),
    socials: z
      .array(z.object({ label: z.string(), url: z.url() }))
      .default([]),
  }),
});

// Site-wide look (fonts, sizes, spacing, switches), applied to <html> by BaseLayout via
// src/lib/design.ts. Edited in the visual editor's Design tab, which takes its slider limits and
// choices from here, or in Keystatic. cms.config.ts holds the Design tab's labels and hints.
const look = z.object({
  font: z.enum(['plex', 'geist', 'azeret']),
  textCase: z.enum(['none', 'lower', 'upper']),
  tracking: z.number().min(-0.02).max(0.12), // em
  fontSize: z.number().int().min(10).max(16),
  introSize: z.number().int().min(16).max(56),
  introWeight: z.number().int().min(200).max(500),
  theme: z.enum(['light', 'dark']),
  gutter: z.number().int().min(16).max(96),
  carouselHeight: z.number().int().min(200).max(640),
  carouselGap: z.number().int().min(0).max(40),
  carouselSpeed: z.number().min(0).max(2),
  captions: z.enum(['below', 'overlay', 'none']),
  counts: z.enum(['inline', 'sup']),
  thumbs: z.boolean(),
  detailFont: z.enum(['site', 'sans']),
  detailTitleSize: z.number().int().min(24).max(104),
  media: z.enum(['crop', 'natural']),
});
const design = defineCollection({
  loader: glob({ pattern: 'design.yaml', base: './src/content/settings' }),
  schema: look.extend({
    // Saved looks. Each may hold only some of the values; the site itself never reads them.
    presets: z.array(z.object({ name: z.string(), values: look.partial() })).default([]),
  }),
});

// "About" page — a Keystatic singleton with a Markdoc body (Keystatic-owned rich text).
const about = defineCollection({
  loader: glob({ pattern: 'index.mdoc', base: './src/content/about' }),
  schema: z.object({
    title: z.string().default('About'),
    intro: opt(z.string()),
    image: opt(z.string()), // co-located filename in src/content/about/
    imageCrop: z.any().optional(), // crop set by the visual editor
    imageAlt: opt(z.string()),
    imageCaption: opt(z.string()),
    quoteTitle: opt(z.string()),
    quote: opt(z.string()),
  }),
});

// The site-wide gallery page (/gallery and one page per tab) — a Keystatic singleton, YAML only.
// Each item points at a photo/video file already on the site ("works/iris/cover.jpg") or a
// YouTube/Vimeo link. See getGallery in src/lib/queries.ts.
const gallery = defineCollection({
  loader: glob({ pattern: 'index.yaml', base: './src/content/gallery' }),
  schema: z.object({
    title: z.string().default('Gallery'),
    intro: opt(z.string()),
    tabs: z.array(z.object({ name: z.string(), intro: opt(z.string()) })).default([]),
    items: z
      .array(
        z.object({
          media: opt(z.string()), // path under src/content, e.g. "works/iris/cover.jpg"
          video: opt(z.string()), // YouTube / Vimeo link, when no file is picked
          page: opt(z.string()), // "works/iris": where the caption links (default: the file's page)
          tabs: opt(z.string()), // comma-separated tab names
          caption: opt(z.string()),
          layout: layoutField,
          shape: shapeField,
          side: sideField,
          loop: z.boolean().default(true),
        }),
      )
      .default([]),
  }),
});

export const collections = { works, events, commissions, settings, design, about, gallery };
