import { config, collection, singleton, fields } from '@keystatic/core';

/**
 * Keystatic CMS config — the editing UI half of the content contract.
 * MUST stay in lockstep with src/content.config.ts (same files, two schemas).
 *
 * Storage is LOCAL: the /keystatic admin only runs on the local dev server
 * (`npm run dev`). Workflow is git: pull -> edit -> push. Cloudflare builds the
 * static site on push; nothing server-side ships to production.
 *
 * Authoring model is KEYSTATIC-FIRST: bodies are Markdoc rich text edited here.
 * Do NOT hand-edit bodies in Obsidian and re-save them in Keystatic — the editor
 * normalizes/strips non-Markdoc syntax. Cross-links use the relationship field
 * (below) and standard [label](/works/slug) Markdown links, not [[wikilinks]].
 */

// Gallery Size, Shape and feature Side, shared by page galleries and the Gallery page.
// The rules and exact shapes are in src/lib/gallery.ts (buildRows).
const SIZE_OPTIONS = [
  { label: 'Auto', value: 'auto' },
  { label: 'Full width', value: 'large' },
  { label: 'Pair', value: 'half' },
  { label: 'Trio', value: 'trio' },
  { label: 'Feature: 1 large + 2 stacked', value: 'feature' },
  { label: 'Grid (contact sheet)', value: 'grid' },
  { label: 'Carousel', value: 'carousel' },
] as const;
const shapeField = fields.select({
  label: 'Shape (row height)',
  description:
    'Set on the first item of a row: every photo in the row takes this shape, so a taller shape makes a taller row. Default: Full width 16:9 (the first photo 3:2), Pair 4:5, Trio and Grid square, Feature 3:2 for the stacked two, Carousel each photo its own. Uncropped: Full width keeps the photo\'s shape; a Pair or Trio keeps every photo\'s shape at one shared height. Drag the focus point in the visual editor to choose what stays in frame.',
  options: [
    { label: 'Default for the Size', value: 'auto' },
    { label: 'Wide 16:9', value: 'wide' },
    { label: 'Cinema 21:9', value: 'cinema' },
    { label: 'Photo 3:2', value: 'classic' },
    { label: 'Square 1:1', value: 'square' },
    { label: 'Portrait 4:5', value: 'tall' },
    { label: 'Tall 2:3', value: 'vertical' },
    { label: 'Uncropped', value: 'natural' },
  ],
  defaultValue: 'auto',
});
const sideField = fields.select({
  label: 'Large photo side (Feature rows)',
  description: 'Set on the first Feature item of a row. Alternate = opposite side to the previous feature row.',
  options: [
    { label: 'Alternate', value: 'auto' },
    { label: 'Left', value: 'left' },
    { label: 'Right', value: 'right' },
  ],
  defaultValue: 'auto',
});

// ---- The site-wide gallery page (/gallery) ----
// Its items pick from every photo and video file already on the site. Vite lists the files when the
// admin loads, so a photo added to any page shows up here after a reload. (Outside Vite there is no
// list, and the pickers are empty.)
const listFiles = (): string[] => {
  try {
    return Object.keys(
      import.meta.glob('/src/content/{works,events,commissions,about}/**/*.{jpg,jpeg,png,webp,avif,gif,mp4,webm,mov,m4v,JPG,PNG,MP4,MOV}', { query: '?url' }),
    ).map((k) => k.replace('/src/content/', ''));
  } catch {
    return [];
  }
};
const listPages = (): string[] => {
  try {
    return Object.keys(import.meta.glob('/src/content/{works,events,commissions}/*/index.mdoc', { query: '?url' })).map((k) =>
      k.replace('/src/content/', '').replace('/index.mdoc', ''),
    );
  } catch {
    return [];
  }
};
const pretty = (path: string) => path.replace(/^(\w+)\//, (_, kind) => `${kind[0].toUpperCase()}${kind.slice(1)} · `).replaceAll('/', ' · ');

// Reusable gallery field: a flat array where each item is an image, a video
// embed or a block of text. Kept flat (not fields.conditional) so it serializes
// to the simple shape the Astro galleryItem schema expects; fields that don't
// apply to an item's type are ignored.
const gallery = fields.array(
  fields.object({
    type: fields.select({
      label: 'Type',
      options: [
        { label: 'Image', value: 'image' },
        { label: 'Video', value: 'video' },
        { label: 'Text / chapter heading', value: 'text' },
      ],
      defaultValue: 'image',
    }),
    layout: fields.select({
      label: 'Size (for Image / Video items)',
      description:
        'Items next to each other with the same Size share a row. Full width = one item. Pair = two side by side (4:5). Trio = three in a row (square). Feature = three Feature items: the first large, the next two stacked beside it. Grid = a contact sheet of every Grid item in a row. Carousel = a sideways strip. Auto = the page picks a rhythm. A row that runs short drops to the next size down. The row\'s Shape and Large photo side come from its first item.',
      options: SIZE_OPTIONS,
      defaultValue: 'auto',
    }),
    shape: shapeField,
    side: sideField,
    src: fields.image({
      label: 'Image (for Image items)',
      description: 'Used when Type = Image. Stored next to the entry.',
      // no `directory` => co-located with the entry; value is just the filename.
    }),
    crop: fields.ignored(), // crop set by the visual editor; kept as-is on save
    media: fields.select({
      label: 'Or a photo from another page (e.g. a linked event)',
      description:
        'Shows a photo or video file that is already on another page, without uploading it again: on a work page, pick one from an event that shows the work. Leave Image empty. The caption (default: that page\'s title) links to that page. Its focus point is the one set on its own page.',
      options: [
        { label: '— none: this item\'s own file —', value: '' },
        ...listFiles()
          .filter((f) => !f.startsWith('about/'))
          .map((f) => ({ label: pretty(f), value: f })),
      ],
      defaultValue: '',
    }),
    alt: fields.text({ label: 'Alt text (for Image items)' }),
    provider: fields.select({
      label: 'Video source (for Video items)',
      options: [
        { label: 'YouTube', value: 'youtube' },
        { label: 'Vimeo', value: 'vimeo' },
        { label: 'Video file on this site', value: 'file' },
      ],
      defaultValue: 'youtube',
    }),
    videoId: fields.text({
      label: 'Video link (for YouTube / Vimeo)',
      description: 'Paste the video\'s link (an id on its own works too).',
    }),
    file: fields.text({
      label: 'Video file name (for "Video file on this site")',
      description: 'Put the video (mp4 is safest, at most 25 MB) in this page\'s folder next to its photos, then type its file name here, e.g. loop.mp4. Longer films go on YouTube or Vimeo.',
    }),
    loop: fields.checkbox({
      label: 'Play silently on a loop (video files)',
      description: 'Like a moving photo: starts by itself, no sound, no controls. Off = a normal player with sound and controls.',
    }),
    caption: fields.text({ label: 'Caption (optional, for Image / Video items)' }),
    heading: fields.text({
      label: 'Heading (for Text items)',
      description:
        'Starts a chapter. If a heading in the body text has the same words, the text column scrolls along with the images.',
    }),
    text: fields.text({ label: 'Text (for Text items)', multiline: true }),
  }),
  {
    label: 'Gallery',
    description: 'Images, videos and text shown in the right-hand column, top to bottom.',
    itemLabel: (p) => {
      const t = p.fields.type.value;
      if (t === 'text') return `Text — ${p.fields.heading.value || p.fields.text.value.slice(0, 40) || '…'}`;
      const names: Record<string, string> = { large: 'full', half: 'pair', feature: 'feature' };
      const l = p.fields.layout.value;
      const size = l === 'auto' ? '' : ` · ${names[l] ?? l}`;
      const file = p.fields.src?.value?.filename || p.fields.file?.value || (p.fields.media.value && pretty(p.fields.media.value));
      return `${t}${size}${file ? ` — ${file}` : ''}${p.fields.caption.value ? ` — ${p.fields.caption.value}` : ''}`;
    },
  }
);

const galleryPage = singleton({
  label: 'Gallery page',
  path: 'src/content/gallery/index',
  format: { data: 'yaml' },
  schema: {
    title: fields.text({ label: 'Page title', defaultValue: 'Gallery' }),
    intro: fields.text({ label: 'Intro (optional)', multiline: true }),
    tabs: fields.array(
      fields.object({
        name: fields.text({ label: 'Tab name', validation: { length: { min: 1 } } }),
        intro: fields.text({ label: 'Intro for this tab (optional)', multiline: true }),
      }),
      {
        label: 'Tabs',
        description: 'Shown after "All", in this order. Each tab is its own page, e.g. /gallery/event-lighting. Put items in a tab with their Tabs field.',
        itemLabel: (p) => p.fields.name.value || 'Tab',
      },
    ),
    items: fields.array(
      fields.object({
        media: fields.select({
          label: 'Photo or video file',
          description: 'Any photo or video file already on a work, event or commission page (Kind · page · file).',
          options: [{ label: '— none: use the video link below —', value: '' }, ...listFiles().map((f) => ({ label: pretty(f), value: f }))],
          defaultValue: '',
        }),
        video: fields.text({
          label: 'Or a YouTube / Vimeo link',
          description: 'Used when no file is picked above.',
        }),
        page: fields.select({
          label: 'Links to',
          description: 'The page the caption opens. Default: the page the file belongs to.',
          options: [{ label: 'The file\'s own page', value: '' }, ...listPages().map((f) => ({ label: pretty(f), value: f }))],
          defaultValue: '',
        }),
        tabs: fields.text({
          label: 'Tabs',
          description: 'Which tabs it shows in, separated by commas, e.g. "Event Lighting, Interactive". Every item is in All.',
        }),
        caption: fields.text({ label: 'Caption (optional)', description: 'Default: the page\'s title.' }),
        layout: fields.select({
          label: 'Size',
          description: 'Same Sizes as the galleries on work pages: items next to each other with the same Size share a row.',
          options: SIZE_OPTIONS,
          defaultValue: 'auto',
        }),
        shape: shapeField,
        side: sideField,
        loop: fields.checkbox({
          label: 'Play silently on a loop (video files)',
          description: 'Off = a normal player with sound and controls.',
          defaultValue: true,
        }),
      }),
      {
        label: 'Items',
        description: 'Top to bottom, as on the page. Drag to reorder.',
        itemLabel: (p) =>
          [p.fields.media.value ? pretty(p.fields.media.value) : p.fields.video.value || 'Empty item', p.fields.tabs.value && `[${p.fields.tabs.value}]`]
            .filter(Boolean)
            .join(' '),
      },
    ),
  },
});

const relevantWorks = fields.array(
  fields.relationship({ label: 'Work', collection: 'works' }),
  {
    label: 'Relevant works',
    description: 'Pick works shown / related. The work pages list this automatically.',
    itemLabel: (p) => p.value ?? 'Work',
  }
);

export default config({
  storage: { kind: 'local' },
  ui: {
    brand: { name: 'ShadowWorks' },
    navigation: {
      Content: ['works', 'events', 'commissions'],
      Pages: ['about', 'gallery'],
      Settings: ['settings', 'design'],
    },
  },
  collections: {
    works: collection({
      label: 'Works',
      slugField: 'title',
      path: 'src/content/works/*/',
      format: { contentField: 'body' },
      columns: ['title', 'year'],
      entryLayout: 'content',
      schema: {
        title: fields.slug({ name: { label: 'Title' } }),
        year: fields.integer({ label: 'Year', validation: { isRequired: true } }),
        shortDescription: fields.text({
          label: 'Short description',
          description: 'One or two lines, shown on cards and as the meta description.',
          multiline: true,
          validation: { length: { min: 1 } },
        }),
        cover: fields.image({
          label: 'Cover image',
          validation: { isRequired: true },
        }),
        coverCrop: fields.ignored(), // crop set by the visual editor; kept as-is on save
        coverAlt: fields.text({
          label: 'Cover alt text',
          validation: { length: { min: 1 } },
        }),
        coverCaption: fields.text({ label: 'Cover caption (optional)' }),
        gallery,
        artists: fields.array(fields.text({ label: 'Artist' }), {
          label: 'Artists',
          itemLabel: (p) => p.value,
        }),
        medium: fields.array(fields.text({ label: 'Medium / tag' }), {
          label: 'Medium',
          itemLabel: (p) => p.value,
        }),
        location: fields.text({
          label: 'Location (site-specific works only)',
          description: 'Shown in the index Place column. Leave empty for touring works.',
        }),
        featured: fields.checkbox({ label: 'Featured on home page' }),
        order: fields.integer({ label: 'Featured order (optional)' }),
        draft: fields.checkbox({ label: 'Draft (hidden from production)' }),
        body: fields.markdoc({ label: 'Description' }),
      },
    }),

    events: collection({
      label: 'Events',
      slugField: 'title',
      path: 'src/content/events/*/',
      format: { contentField: 'body' },
      columns: ['title', 'startDate'],
      entryLayout: 'content',
      schema: {
        title: fields.slug({ name: { label: 'Title' } }),
        startDate: fields.date({ label: 'Start date', validation: { isRequired: true } }),
        endDate: fields.date({ label: 'End date (optional, for multi-day runs)' }),
        datePrecision: fields.select({
          label: 'Date precision',
          description: 'If only the month or year is known, set the start date to its first day and pick Month or Year.',
          options: [
            { label: 'Exact day', value: 'day' },
            { label: 'Month only', value: 'month' },
            { label: 'Year only', value: 'year' },
          ],
          defaultValue: 'day',
        }),
        kind: fields.select({
          label: 'Kind',
          options: [
            { label: 'Music', value: 'music' },
            { label: 'Exhibition', value: 'exhibition' },
            { label: 'Both', value: 'both' },
          ],
          defaultValue: 'exhibition',
        }),
        venue: fields.text({ label: 'Venue', validation: { length: { min: 1 } } }),
        city: fields.text({ label: 'City (optional)' }),
        shortDescription: fields.text({
          label: 'Short description',
          multiline: true,
          validation: { length: { min: 1 } },
        }),
        relevantWorks,
        poster: fields.image({ label: 'Poster (optional)' }),
        posterCrop: fields.ignored(), // crop set by the visual editor; kept as-is on save
        posterAlt: fields.text({ label: 'Poster alt text (if poster set)' }),
        posterCaption: fields.text({ label: 'Poster caption (optional)' }),
        gallery,
        artists: fields.array(fields.text({ label: 'Artist' }), {
          label: 'Artists',
          itemLabel: (p) => p.value,
        }),
        ticketUrl: fields.url({ label: 'Ticket / RSVP link (optional)' }),
        featured: fields.checkbox({ label: 'Featured on home page' }),
        order: fields.integer({ label: 'Featured order (optional)' }),
        draft: fields.checkbox({ label: 'Draft (hidden from production)' }),
        body: fields.markdoc({ label: 'Details' }),
      },
    }),

    commissions: collection({
      label: 'Commissions',
      slugField: 'title',
      path: 'src/content/commissions/*/',
      format: { contentField: 'body' },
      columns: ['title', 'client', 'year'],
      entryLayout: 'content',
      schema: {
        title: fields.slug({ name: { label: 'Title' } }),
        client: fields.text({ label: 'Client', validation: { length: { min: 1 } } }),
        year: fields.integer({ label: 'Year', validation: { isRequired: true } }),
        shortDescription: fields.text({
          label: 'Short description',
          multiline: true,
          validation: { length: { min: 1 } },
        }),
        cover: fields.image({ label: 'Cover image', validation: { isRequired: true } }),
        coverCrop: fields.ignored(), // crop set by the visual editor; kept as-is on save
        coverAlt: fields.text({ label: 'Cover alt text', validation: { length: { min: 1 } } }),
        coverCaption: fields.text({ label: 'Cover caption (optional)' }),
        gallery,
        relevantWorks,
        featured: fields.checkbox({ label: 'Featured on home page' }),
        order: fields.integer({ label: 'Featured order (optional)' }),
        draft: fields.checkbox({ label: 'Draft (hidden from production)' }),
        body: fields.markdoc({ label: 'Description' }),
      },
    }),
  },

  singletons: {
    gallery: galleryPage,
    settings: singleton({
      label: 'Site settings',
      path: 'src/content/settings/site',
      format: { data: 'yaml' },
      schema: {
        homeTitle: fields.text({
          label: 'Homepage title (search engines)',
          description:
            'Shown in the browser tab and as the link in Google results. Other pages use "Page name — ShadowWorks". Put the most important words first: Google shows about 60 characters.',
        }),
        heroHeadline: fields.text({ label: 'Hero headline', validation: { length: { min: 1 } } }),
        heroTagline: fields.text({ label: 'Hero tagline', multiline: true }),
        heroPoster: fields.image({ label: 'Hero poster image', validation: { isRequired: true } }),
        heroPosterCrop: fields.ignored(), // crop set by the visual editor; kept as-is on save
        heroPosterAlt: fields.text({ label: 'Hero poster alt text', validation: { length: { min: 1 } } }),
        heroVideoSrc: fields.text({
          label: 'Hero video (mp4) path',
          description: 'Optional. Path to a compressed loop placed in /public, e.g. /media/hero.mp4',
        }),
        heroVideoWebm: fields.text({ label: 'Hero video (webm) path', description: 'Optional.' }),
        contactEmail: fields.text({ label: 'Contact email' }),
        contactForm: fields.checkbox({
          label: 'Show the contact form',
          description: 'Only once the site can send email. When off, the Contact page shows an "Email us" button instead.',
        }),
        contactText: fields.text({ label: 'Contact intro text', multiline: true }),
        location: fields.text({ label: 'Location' }),
        faq: fields.array(
          fields.object({
            question: fields.text({ label: 'Question' }),
            answer: fields.text({ label: 'Answer', multiline: true }),
          }),
          { label: 'FAQ', itemLabel: (p) => p.fields.question.value }
        ),
        socials: fields.array(
          fields.object({
            label: fields.text({ label: 'Label' }),
            url: fields.url({ label: 'URL' }),
          }),
          { label: 'Social links', itemLabel: (p) => p.fields.label.value }
        ),
      },
    }),

    // Site-wide look. The visual editor's Design tab edits the same file, with live preview.
    design: singleton({
      label: 'Design',
      path: 'src/content/settings/design',
      format: { data: 'yaml' },
      schema: {
        font: fields.select({
          label: 'Font',
          options: [
            { label: 'IBM Plex Mono', value: 'plex' },
            { label: 'Geist Mono', value: 'geist' },
            { label: 'Azeret Mono', value: 'azeret' },
          ],
          defaultValue: 'plex',
        }),
        textCase: fields.select({
          label: 'Letter case',
          options: [
            { label: 'As written', value: 'none' },
            { label: 'lowercase', value: 'lower' },
            { label: 'UPPERCASE', value: 'upper' },
          ],
          defaultValue: 'none',
        }),
        tracking: fields.number({ label: 'Letter spacing (em)', defaultValue: 0, step: 0.01, validation: { isRequired: true, min: -0.02, max: 0.12 } }),
        fontSize: fields.integer({ label: 'Base text size (px)', defaultValue: 12, validation: { isRequired: true, min: 10, max: 16 } }),
        introSize: fields.integer({ label: 'Intro size (px)', defaultValue: 36, validation: { isRequired: true, min: 16, max: 56 } }),
        introWeight: fields.integer({ label: 'Intro weight', defaultValue: 300, validation: { isRequired: true, min: 200, max: 500 } }),
        theme: fields.select({
          label: 'Default theme',
          options: [
            { label: 'Light', value: 'light' },
            { label: 'Dark', value: 'dark' },
          ],
          defaultValue: 'dark',
        }),
        gutter: fields.integer({ label: 'Page margin (px, desktop)', defaultValue: 40, validation: { isRequired: true, min: 16, max: 96 } }),
        carouselHeight: fields.integer({ label: 'Carousel height (px)', defaultValue: 440, validation: { isRequired: true, min: 200, max: 640 } }),
        carouselGap: fields.integer({ label: 'Carousel gap (px)', defaultValue: 6, validation: { isRequired: true, min: 0, max: 40 } }),
        carouselSpeed: fields.number({ label: 'Carousel auto-scroll speed (0 = off)', defaultValue: 0.5, step: 0.1, validation: { isRequired: true, min: 0, max: 2 } }),
        captions: fields.select({
          label: 'Carousel captions',
          options: [
            { label: 'Below image', value: 'below' },
            { label: 'On the image', value: 'overlay' },
            { label: 'Hidden', value: 'none' },
          ],
          defaultValue: 'below',
        }),
        counts: fields.select({
          label: 'Index tab counts',
          options: [
            { label: 'Beside the word', value: 'inline' },
            { label: 'Small and raised', value: 'sup' },
          ],
          defaultValue: 'inline',
        }),
        thumbs: fields.checkbox({ label: 'Index thumbnails', defaultValue: true }),
        detailFont: fields.select({
          label: 'Work / event pages: text font',
          options: [
            { label: 'Same as site', value: 'site' },
            { label: 'Sans (Instrument)', value: 'sans' },
          ],
          defaultValue: 'site',
        }),
        detailTitleSize: fields.integer({ label: 'Work / event pages: title size (px)', defaultValue: 44, validation: { isRequired: true, min: 24, max: 104 } }),
        media: fields.select({
          label: 'Work / event pages: image shape',
          options: [
            { label: 'Crop to grid', value: 'crop' },
            { label: 'Natural shape', value: 'natural' },
          ],
          defaultValue: 'crop',
        }),
        // Saved looks, managed in the Design tab. Declared so that Keystatic opens the file and keeps them.
        presets: fields.ignored(),
      },
    }),

    about: singleton({
      label: 'About page',
      path: 'src/content/about/index',
      format: { contentField: 'body' },
      entryLayout: 'content',
      schema: {
        title: fields.text({ label: 'Page title', defaultValue: 'About' }),
        intro: fields.text({
          label: 'Intro (optional)',
          description: 'The big opening statement. Also used on the homepage.',
          multiline: true,
        }),
        image: fields.image({ label: 'Lead image (optional)' }),
        imageCrop: fields.ignored(), // crop set by the visual editor; kept as-is on save
        imageAlt: fields.text({ label: 'Lead image alt text' }),
        imageCaption: fields.text({ label: 'Lead image caption (optional)' }),
        quoteTitle: fields.text({ label: 'Pull quote heading (optional)' }),
        quote: fields.text({ label: 'Pull quote (optional)', multiline: true }),
        body: fields.markdoc({
          label: 'Body',
          description:
            'The page text. Each ## heading starts a section (Who we are, Approach, What we do); ### headings are its items. Items in a section are numbered unless their heading is a link.',
        }),
      },
    }),
  },
});
