import { FONT_URLS } from './src/lib/design';

/**
 * Settings for the on-page visual editor (astro-visual-editor), used only while it is installed.
 * The site itself never loads this file. `design` describes src/content/settings/design.yaml for the
 * editor's Design tab: names, hints, what each setting changes (`where`) and how to preview it live
 * (`preview`: the same data attributes and CSS variables as src/lib/design.ts). Slider limits and
 * choices come from the schema in src/content.config.ts; everything else the editor needs (collections,
 * labels, galleries) it reads from keystatic.config.ts.
 */
export default {
  design: {
    singleton: 'design', // in keystatic.config.ts
    groups: [
      { title: 'Type', fields: ['font', 'textCase', 'tracking', 'fontSize', 'introSize', 'introWeight'] },
      { title: 'Colour & space', fields: ['theme', 'gutter'] },
      { title: 'Homepage carousel', fields: ['carouselHeight', 'carouselGap', 'carouselSpeed', 'captions'] },
      { title: 'Index table', fields: ['counts', 'thumbs'] },
      { title: 'Work / event pages', fields: ['detailFont', 'detailTitleSize', 'media'] },
    ],
    fields: {
      font: {
        label: 'Font',
        hint: 'The typeface used across the whole site.',
        options: [
          { label: 'IBM Plex Mono', value: 'plex' },
          { label: 'Geist Mono', value: 'geist' },
          { label: 'Azeret Mono', value: 'azeret' },
        ],
        preview: { attr: 'data-font' },
        fonts: { plex: { url: FONT_URLS.plex }, geist: { url: FONT_URLS.geist }, azeret: { url: FONT_URLS.azeret } },
      },
      textCase: {
        label: 'Letter case',
        hint: 'Forces menus, labels and titles to lower or UPPER case. Long-form text is never changed.',
        options: [
          { label: 'As written', value: 'none' },
          { label: 'lowercase', value: 'lower' },
          { label: 'UPPERCASE', value: 'upper' },
        ],
        preview: { attr: 'data-case' },
      },
      tracking: {
        label: 'Letter spacing',
        hint: "Space between letters. 0 is the font's natural spacing.",
        unit: 'em',
        step: 0.01,
        preview: { css: '--track' },
      },
      fontSize: { label: 'Base text size', hint: 'Size of menus, the index table and labels.', unit: 'px', preview: { css: '--fs' } },
      introSize: {
        label: 'Intro size',
        hint: 'The big statement at the top of the homepage.',
        where: '.intro',
        unit: 'px',
        preview: { css: '--intro' },
      },
      introWeight: {
        label: 'Intro weight',
        hint: 'How thin or bold that statement is, and the big headings on the About, Contact and 404 pages.',
        where: '.intro, .opener-text, .essay-text .blk > h2.label, .contact .title, .contact .h2, .nf h1',
        step: 100,
        preview: { css: '--intro-w' },
      },
      theme: {
        label: 'Default theme',
        hint: 'Light or dark for first-time visitors. They can still flip it with the Dark/Light button in the header.',
        options: [
          { label: 'Light', value: 'light' },
          { label: 'Dark', value: 'dark' },
        ],
        preview: { attr: 'data-theme' },
      },
      gutter: {
        label: 'Page margin',
        hint: 'Empty space at the left and right edges of the page (desktop only).',
        unit: 'px',
        step: 4,
        preview: { css: '--gutter' },
      },
      carouselHeight: {
        label: 'Height',
        hint: 'How tall the featured image strip is.',
        where: '[data-carousel]',
        unit: 'px',
        step: 10,
        preview: { css: '--car-h' },
      },
      carouselGap: {
        label: 'Gap',
        hint: 'Space between images in the strip.',
        where: '[data-carousel]',
        unit: 'px',
        preview: { css: '--car-gap' },
      },
      carouselSpeed: {
        label: 'Auto-scroll speed',
        hint: 'How fast the strip drifts on its own. 0 turns auto-scroll off.',
        where: '[data-carousel]',
        step: 0.1,
        preview: { attr: 'data-car-speed' },
      },
      captions: {
        label: 'Captions',
        hint: "Where each image's title and year go: under the image, on top of it, or hidden.",
        where: '[data-carousel] .car-cap, [data-carousel] .car-tag',
        options: [
          { label: 'Below image', value: 'below' },
          { label: 'On the image', value: 'overlay' },
          { label: 'Hidden', value: 'none' },
        ],
        preview: { attr: 'data-captions' },
      },
      counts: {
        label: 'Tab counts',
        hint: 'How the number of entries shows on the All / Works / Events tabs: beside the word, or small and raised.',
        where: '.tabs',
        options: [
          { label: 'Beside: Works 3', value: 'inline' },
          { label: 'Raised: Works³', value: 'sup' },
        ],
        preview: { attr: 'data-counts' },
      },
      thumbs: {
        label: 'Thumbnails',
        hint: 'Shows a small image at the end of each row.',
        where: '.th-col',
        preview: { attr: 'data-thumbs' },
      },
      detailFont: {
        label: 'Text font',
        hint: 'Use the site font on detail pages, or switch them to a proportional sans for easier reading.',
        where: '.detail .side',
        options: [
          { label: 'Same as site', value: 'site' },
          { label: 'Sans (Instrument)', value: 'sans' },
        ],
        preview: { attr: 'data-detail-font' },
        fonts: { sans: { url: FONT_URLS.sans } },
      },
      detailTitleSize: {
        label: 'Title size',
        hint: 'Size of the work/event name at the top of the text column.',
        where: '.detail .title',
        unit: 'px',
        step: 2,
        preview: { css: '--detail-title' },
      },
      media: {
        label: 'Image shape',
        hint: 'For full-width images with no Shape of their own. Crop: 16:9 (the first image 3:2). Natural: their own shape. Other rows take the Shape set on their first item (pairs 4:5, trios and grids square, features 3:2 by default); carousels keep each photo\'s shape unless a Shape is set.',
        where: '.detail .media figure',
        options: [
          { label: 'Crop to grid', value: 'crop' },
          { label: 'Natural shape', value: 'natural' },
        ],
        preview: { attr: 'data-media' },
      },
    },
  },
};
