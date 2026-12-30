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
        { label: 'Video embed', value: 'video' },
        { label: 'Text / chapter heading', value: 'text' },
      ],
      defaultValue: 'image',
    }),
    layout: fields.select({
      label: 'Size (for Image / Video items)',
      description:
        'Items next to each other with the same Size share a row. Full width = one item. Pair = two side by side (4:5). Trio = three in a row (square). Feature = this one large with the next two stacked beside it. Grid = a contact sheet of every Grid item in a row. Carousel = a sideways strip. Auto = the page picks a rhythm. A row that runs short drops to the next size down.',
      options: [
        { label: 'Auto', value: 'auto' },
        { label: 'Full width', value: 'large' },
        { label: 'Pair', value: 'half' },
        { label: 'Trio', value: 'trio' },
        { label: 'Feature + 2 stacked', value: 'feature' },
        { label: 'Grid (contact sheet)', value: 'grid' },
        { label: 'Carousel', value: 'carousel' },
      ],
      defaultValue: 'auto',
    }),
    shape: fields.select({
      label: 'Crop (for Full width images)',
      description: 'Auto = 16:9 (the first image 3:2, portraits keep their shape). Drag the focus point in the visual editor to choose what stays in frame.',
      options: [
        { label: 'Auto', value: 'auto' },
        { label: 'Wide 16:9', value: 'wide' },
        { label: 'Cinema 21:9', value: 'cinema' },
        { label: 'Photo 3:2', value: 'classic' },
        { label: 'Tall 4:5', value: 'tall' },
        { label: 'Uncropped', value: 'natural' },
      ],
      defaultValue: 'auto',
    }),
    src: fields.image({
      label: 'Image (for Image items)',
      description: 'Used when Type = Image. Stored next to the entry.',
      // no `directory` => co-located with the entry; value is just the filename.
    }),
    alt: fields.text({ label: 'Alt text (for Image items)' }),
    provider: fields.select({
      label: 'Provider (for Video items)',
      options: [
        { label: 'YouTube', value: 'youtube' },
        { label: 'Vimeo', value: 'vimeo' },
      ],
      defaultValue: 'youtube',
    }),
    videoId: fields.text({
      label: 'Video ID (for Video items)',
      description: 'e.g. the part after watch?v= (YouTube) or vimeo.com/ (Vimeo).',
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
      return `${t}${size}${p.fields.src?.value?.filename ? ` — ${p.fields.src.value.filename}` : ''}${p.fields.caption.value ? ` — ${p.fields.caption.value}` : ''}`;
    },
  }
);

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
      Pages: ['about'],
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
        heroPosterAlt: fields.text({ label: 'Hero poster alt text', validation: { length: { min: 1 } } }),
        heroVideoSrc: fields.text({
          label: 'Hero video (mp4) path',
          description: 'Optional. Path to a compressed loop placed in /public, e.g. /media/hero.mp4',
        }),
        heroVideoWebm: fields.text({ label: 'Hero video (webm) path', description: 'Optional.' }),
        contactEmail: fields.text({ label: 'Contact email' }),
        contactText: fields.text({ label: 'Contact intro text', multiline: true }),
        location: fields.text({ label: 'Location' }),
        enquiries: fields.array(
          fields.object({
            title: fields.text({ label: 'Title' }),
            text: fields.text({ label: 'Short description', multiline: true }),
            subject: fields.text({ label: 'Email subject' }),
            prompt: fields.text({
              label: 'Email template',
              description: 'Pre-filled into the email so people know what to tell you.',
              multiline: true,
            }),
          }),
          {
            label: 'Enquiry types (Contact page)',
            itemLabel: (p) => p.fields.title.value,
          }
        ),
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
        imageAlt: fields.text({ label: 'Lead image alt text' }),
        imageCaption: fields.text({ label: 'Lead image caption (optional)' }),
        pillars: fields.array(
          fields.object({
            title: fields.text({ label: 'Title' }),
            text: fields.text({ label: 'Text', multiline: true }),
          }),
          {
            label: 'Approach',
            description: 'Short numbered points shown side by side (three works best).',
            itemLabel: (p) => p.fields.title.value,
          }
        ),
        quoteTitle: fields.text({ label: 'Pull quote heading (optional)' }),
        quote: fields.text({ label: 'Pull quote (optional)', multiline: true }),
        practices: fields.array(
          fields.object({
            kind: fields.select({
              label: 'Links to',
              description: 'Shows that part of the archive: a count, a link and a few images.',
              options: [
                { label: 'Events', value: 'event' },
                { label: 'Works', value: 'work' },
                { label: 'Commissions', value: 'commission' },
              ],
              defaultValue: 'event',
            }),
            title: fields.text({ label: 'Title' }),
            text: fields.text({ label: 'Text', multiline: true }),
          }),
          { label: 'What we do', itemLabel: (p) => p.fields.title.value }
        ),
        body: fields.markdoc({ label: 'Body ("Who we are")' }),
      },
    }),
  },
});
