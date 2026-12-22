import type { CollectionEntry } from 'astro:content';

/**
 * Turns the values in src/content/settings/design.yaml into what <html> carries: data attributes
 * and CSS variables that global.css and the components read. The visual editor's live preview sets
 * the same names (`preview` in cms.config.ts), so change both together.
 */
type Design = CollectionEntry<'design'>['data'];

const googleFont = (family: string) => `https://fonts.googleapis.com/css2?family=${family}&display=swap`;

/** Stylesheet for each font choice. `sans` is the detail pages' alternative text font. */
export const FONT_URLS = {
  plex: googleFont('IBM+Plex+Mono:wght@300;400;500'),
  geist: googleFont('Geist+Mono:wght@200;300;400;500'),
  azeret: googleFont('Azeret+Mono:wght@200;300;400;500'),
  sans: googleFont('Instrument+Sans:wght@400;500'),
} as const;

export const fontUrls = (d: Design): string[] => [
  FONT_URLS[d.font],
  ...(d.detailFont === 'sans' ? [FONT_URLS.sans] : []),
];

export const htmlAttrs = (d: Design) => ({
  'data-theme': d.theme,
  'data-font': d.font,
  'data-case': d.textCase,
  'data-captions': d.captions,
  'data-counts': d.counts,
  'data-thumbs': String(d.thumbs),
  'data-detail-font': d.detailFont,
  'data-media': d.media,
  'data-car-speed': String(d.carouselSpeed), // read by FeaturedCarousel's script
  style: [
    `--fs:${d.fontSize}px`,
    `--intro:${d.introSize}px`,
    `--intro-w:${d.introWeight}`,
    `--track:${d.tracking}em`,
    `--gutter:${d.gutter}px`,
    `--car-h:${d.carouselHeight}px`,
    `--car-gap:${d.carouselGap}px`,
    `--detail-title:${d.detailTitleSize}px`,
  ].join(';'),
});
