# ShadowWorks website — project guide

Audiovisual artist collective site + self-archiving content store. **Astro 6** (static) +
**Keystatic** (local mode) CMS, deployed on **Cloudflare Workers**. Minimal, black & white ("Index" design), image-forward: colour comes only from the photos.

## Run it

```bash
npm install
npm run dev      # site at http://localhost:4321 , CMS admin at http://localhost:4321/keystatic
npm run build    # static output to ./dist
npm run preview  # serve the built ./dist
npm run check    # astro check (type + content validation)
```

Requires **Node ≥ 22.12**. (Note: at build time no Node was installed system-wide on this
machine — Zed's bundled Node was used. Install Node via Homebrew/nvm for normal dev, and
`.claude/launch.json` assumes `npm` is on your PATH.)

## How content works

Three collections + three singletons, all under `src/content/`, **folder-per-entry**
(`<kind>/<slug>/index.mdoc` + co-located images). The folder name is the URL slug, and
the folder structure doubles as the archive.

- `works/`, `events/`, `commissions/` — Markdoc body + frontmatter.
- `settings/site.yaml` — global site settings (hero, contact, socials). No body.
- `settings/design.yaml` — the site-wide look and its presets (see Design settings). No body.
- `about/index.mdoc` — the About page.

### ⚠️ The two-schema contract (read before editing schemas)
`src/content.config.ts` (Zod, what Astro reads/validates) and `keystatic.config.ts`
(what the CMS writes) describe the **same files**. Change one → change the other in the
same commit, or the build fails with `InvalidContentEntryFrontmatter`.

### Authoring rules (Keystatic-first)
- **Edit content in the Keystatic admin** (`/keystatic`) — forms + a Markdoc rich-text body.
- **Do NOT hand-edit a body in Obsidian/another editor and then re-save that entry in
  Keystatic.** Keystatic re-serializes bodies on save and will mangle anything outside its
  schema. There are **no `[[wikilinks]]`** — cross-link with the **Relevant works** picker
  (typed relationship) and standard `[label](/works/slug)` Markdown links in bodies.
- **Don't rename a work's title/slug after events link to it.** Relationship fields store
  the slug as plain text and won't auto-update; renaming silently breaks the link.

### Galleries, carousels and chapters
Works, events and commissions all have a `gallery`: a flat list of Image, Video and Text
items shown top to bottom in the right-hand column of the detail page, grouped into **row
presets** by `buildRows` in `src/lib/gallery.ts` (the visual editor's preview should call it too,
so both agree; full spec: project files `gallery/gallery-layout-spec.md`). Each image/video has a
Size, `layout`: `large` ("Full width"), `half` ("Pair", 4:5), `trio` (square), `feature` (three
Feature items: the first large, the next two stacked beside it), `grid` (contact sheet), `carousel`
(swipeable strip, own shapes) or `auto` (the page picks a rhythm). Consecutive items with the same
Size share a row; a short row drops to the next size down, so there are no holes. A row's
**Shape** (`shape`: wide 16:9, cinema 21:9, classic 3:2, square, tall 4:5, vertical 2:3, natural) and
a feature's **Side** (`side`: auto alternates, left, right) come from its first item; the Shape sets
every photo in the row, so it is the row's height. Full width with no Shape: 16:9, the first image
3:2, portraits too; `natural` = uncropped (a natural Pair/Trio keeps each photo's shape at one shared
height). The focus point (`crop.focus`, set in the visual editor) decides what stays in frame. On
phones a trio becomes one photo then a pair (a trio with a Shape set stays three across), and a
feature its large photo then a pair. No numbers under photos: a caption shows only when written.
Any photo opens full screen in
`Lightbox` (whole photo first; scroll, pinch or double-click to zoom, drag to pan; ← →, Esc, click outside to close).
A Text item with a `heading` starts
a **chapter**: the text column moves in step with the images as the page scrolls, and if a heading
in the body has the same words the two line up at that chapter. 2+ chapters get a chapter list. See
`works/a-moment-of-reflection` for an example. Covers/posters take a `coverCaption` /
`posterCaption`.

A gallery item can also show a photo or video file from **another page** without uploading it
again: set `media` to its path under `src/content` (e.g.
`events/iris-origin-festival-2026/crew-w-iris-origin.jpg`) and leave `src` empty. Meant for a
work page borrowing photos from the events that show it (events whose `relevantWorks` list the
work). Its caption (default: that page's title and year, e.g. "Iris, 2026") links to that page; the photo still opens full
screen. Its focus point is the one set on its own page. A missing page or file is skipped with a
build warning; a draft page's photos are left out of the live site. Data: `sharedMedia()` in
`src/lib/queries.ts`, passed to `entryMedia`.

### Videos
Gallery Video items take a YouTube/Vimeo **link** (pasted whole; a bare id works too) or, with
Video source = "Video file on this site", a video **file** stored next to the entry (`file`). The
build copies files to `/_astro/`. Cloudflare serves files up to **25 MB** each, so the build stops on
a bigger one (dev only warns): compress it or use YouTube/Vimeo. A file with `loop` plays silently on
a loop like a moving photo and takes any Size like a photo; without it, it's a normal player. Embeds
always sit full width (or in a carousel/grid).

### Gallery page
`/gallery` (plus `/gallery/<tab>`, e.g. `/gallery/event-lighting`) is a quick visual overview across
the site. Keystatic > **Gallery page** (`src/content/gallery/index.yaml`) holds its `tabs` and an
ordered list of `items`. Each item picks a photo/video file **already on a page** (`media`, a path like
`works/iris/cover.jpg`, listed from disk by `import.meta.glob` in `keystatic.config.ts`) or a
YouTube/Vimeo link (`video`), and sets its Size like any gallery, the tabs it's in (comma-separated
names) and an optional caption. The caption is the page's title and year ("Helical, 2024"; an event's start year, not repeated when the title already has it) and links to that page (`page`
overrides it); clicking a photo opens it full screen. Items from draft pages are left out of the live
site, and an item whose file was renamed or deleted is skipped with a build warning (rename it in the
item too, or Keystatic will refuse the stale value). Data: `getGallery` in `src/lib/queries.ts`; the
page reuses `DetailLayout`.

### About and Contact
About's text is one normal Markdoc body: each `##` heading starts a section ("Who we are",
"Approach", "What we do") and each `###` heading an item in it. Items are numbered unless their
heading is a link (the What we do items link to `/events`, `/works`, `/commissions`). Only the
`intro` (also used on the homepage), lead `image` and pull `quote` are separate fields. Contact
reads Site settings (email, intro, socials, `faq`) and has one plain form: name, email, message.
The form only shows when `contactForm` is on (Site settings > Show the contact form); until the
Worker can send email it stays off and an "Email us" mailto button stands in for it.

### Event dates
Archive events ported from the old WordPress site often only have a year. Events carry a
`datePrecision` (`day` | `month` | `year`): set `startDate` to the first day of the
month/year and the precision accordingly; it displays as "2024" / "May 2025" and counts
as current until the end of that period.

### Relationships (single source of truth)
The works↔events link lives **only on the event** (`relevantWorks`). A work's "Where it's
been shown" list is **derived at build time** by reverse-filtering events
(`getEventsForWork` in `src/lib/queries.ts`) — never stored on the work.

## Architecture

- `src/lib/queries.ts` — the data layer. ALL filtering/sorting lives here
  (`getIndexRows`, `getFeaturedRows`, `getIndexPage`, `getEventsForWork`, …).
  Components never call `getCollection`.
- `src/lib/images.ts` — resolves co-located image filenames to optimized `astro:assets`
  metadata via `import.meta.glob`; `entryMedia()` builds an entry's cover + gallery list.
- `src/components/` — dumb, typed presentation:
  - `IndexTable` — the archive table (works + events + commissions in one list) with the
    All / Works / Events / Commissions tabs. Live in-place filtering on the homepage;
    links to `/works`, `/events`, `/commissions` elsewhere.
  - `FeaturedCarousel` — homepage infinite strip of everything with `featured: true`
    (works, events and commissions, ordered by `order`). Endless loop both ways: native swipe, mouse drag, slow auto-drift on desktop; no arrows.
  - `DetailLayout` — the one detail page layout for works, events and commissions
    (left column of facts + body + "Shown at"; stacked media on the right).
- `src/pages/` — routes; `[slug].astro` pages use `getStaticPaths` + `render()`.
- `markdoc.config.mjs` — custom body tags: `{% video %}` and `{% callout %}`.

## Design settings
`src/content/settings/design.yaml` holds the site-wide look (font, theme, sizes, carousel,
captions…) plus named `presets`, all in git. Edit it in the **Design** tab of the on-page visual
editor (astro-visual-editor; needs the editor added to your checkout): live preview, one Save, and
presets you can load, add, rename and remove. Without the editor, use **Design** in `/keystatic`
(no preview, no presets) or edit the file; `npm run dev` picks it up.

`BaseLayout` puts the values on `<html>` as data attributes and CSS variables (`src/lib/design.ts`).
To add a setting: `design.yaml`, the `look` schema in `src/content.config.ts` (its min/max become the
slider's limits), the `design` singleton in `keystatic.config.ts`, `src/lib/design.ts`, and
`cms.config.ts` (label, hint, `where` selector to outline, `preview` name). Only the editor reads
`cms.config.ts`.

## Media
- **Images:** co-located in each entry folder, optimized to AVIF/WebP automatically. Keep
  them in `src/content/` (NOT `public/`, which is served unoptimized).
- **Video:** embed YouTube/Vimeo via gallery "Video" items or the `{% video %}` body tag.
  (The Site settings hero video fields are currently unused by the Index design; the hero
  poster is used as the homepage share image.)
- `scripts/gen-placeholders.mjs` generated the current placeholder images — replace them
  with real artwork (same filenames, or re-point frontmatter).

## Deploy (Cloudflare Workers, free plan)
- `wrangler.jsonc` + `worker/index.ts`: a Worker serves the static `./dist` build and
  handles the contact form at `POST /api/contact`, emailing the collective's inbox via
  Cloudflare Email Service (`send_email` binding, free for a verified destination address).
- Deploy: `npm run deploy` (= `astro build && wrangler deploy`). First time: `npx wrangler login`.
- Test the Worker + form locally: `npm run preview:cf` (emails are written to `.wrangler/tmp`).
  On `npm run dev` the form has no backend and offers a mailto link instead.
- Requires the domain's DNS on Cloudflare, Email Routing/Email Service enabled for it,
  and the destination address verified (Cloudflare dashboard > Email).
- **Search and AI visibility:** `src/lib/schema.ts` adds schema.org JSON-LD (the collective on
  every page; VisualArtwork / Event / CreativeWork on detail pages), `/llms.txt` is generated from
  the content, and `BaseLayout`'s `noindex` keeps a page out of search.
  The Worker 301s `www.` and any other host (e.g. the old intheshadow.works, once it's re-registered
  and added as a Custom Domain) to `https://shadowworks.studio`, mapping old WordPress paths via
  `OLD_PATHS` in `worker/index.ts`. Pages run the Worker first; `/_astro/*` assets don't.
- The site is **fully static** apart from that one route — the `/keystatic` admin is
  dev-only (gated to `astro dev` in `astro.config.mjs`).
- **Upcoming vs past events** needs no rebuild: date-dependent bits (an event's "Upcoming" label
  and ticket link) carry `data-until` (the event's end, ms) and a tiny script in `BaseLayout` shows
  or hides them by today's date. Without JavaScript they stay as of the last build.

## TODO before launch
- Real photos from the old site are in place (see `docs/live-site-media.md`). Still to do:
  the Airspace Edison cover, more event photos, and a hero video if wanted.
