/**
 * Turns a detail page's flat media list into rows (the "row presets").
 *
 * Each image or video has a Size (`layout`). Consecutive items of the same Size join one row:
 *   large    Full width, one item. Its `shape` sets the crop (16:9 unless set).
 *   half     Pair: two side by side, cropped 4:5.
 *   trio     Three in a row, cropped square.
 *   feature  This item large, the next two stacked beside it. Features alternate sides.
 *   grid     Contact sheet: every consecutive Grid item in one square grid.
 *   carousel A sideways-scrolling strip; every image keeps its own shape.
 *   auto     The page picks: portraits pair up, landscapes rotate full, trio and pair.
 * A row that runs short drops to the next size down (a lone Pair item goes full width),
 * so a gallery never has holes. YouTube/Vimeo videos always sit full width unless in a carousel
 * or grid; video files on the site take any Size, like photos.
 * Text items sit between rows and start chapters, as before.
 */
import type { Media } from './images';

export type Visual = Exclude<Media, { type: 'text' }>;
export type Shape = 'auto' | 'wide' | 'cinema' | 'classic' | 'tall' | 'natural';
/** A visual and its number on the page (01, 02, …). */
export type Cell = { m: Visual; n: number };

export type Row =
  | { kind: 'full'; lead: boolean; cell: Cell }
  | { kind: 'pair' | 'trio' | 'grid' | 'strip'; cells: Cell[] }
  | { kind: 'feature'; side: 'left' | 'right'; cells: Cell[] }
  | { kind: 'text'; heading?: string; text?: string };

const RATIOS: Record<Exclude<Shape, 'auto' | 'natural'>, string> = {
  wide: '16 / 9',
  cinema: '21 / 9',
  classic: '3 / 2',
  tall: '4 / 5',
};

export const isPortrait = (m: Visual) => m.type === 'image' && m.image.height > m.image.width;
/** Photos and the site's own video files: both crop to a row's shape. Embeds don't. */
export const isPicture = (m: Media | undefined): m is Visual =>
  m?.type === 'image' || (m?.type === 'video' && m.provider === 'file');
const natural = (m: Visual) => (m.type === 'image' ? `${m.image.width} / ${m.image.height}` : '16 / 9');

/**
 * The crop of a full-width item: its own shape, else 3:2 for the first image, 16:9 for the
 * rest and the photo's own shape for a portrait (never cut a portrait into a letterbox).
 */
export function fullShape(m: Visual, lead: boolean): { ar: string; natural: boolean; auto: boolean } {
  const shape: Shape = m.shape || 'auto';
  if (m.type === 'video')
    return { ar: m.provider === 'file' && shape !== 'auto' && shape !== 'natural' ? RATIOS[shape] : '16 / 9', natural: false, auto: false };
  if (shape === 'natural') return { ar: natural(m), natural: true, auto: false };
  if (shape !== 'auto') return { ar: RATIOS[shape], natural: false, auto: false };
  if (isPortrait(m)) return { ar: natural(m), natural: true, auto: true };
  return { ar: lead ? '3 / 2' : '16 / 9', natural: false, auto: true };
}

export function buildRows(media: Media[]): { rows: Row[]; total: number } {
  const rows: Row[] = [];
  let n = 0;
  let featureSide: 'left' | 'right' = 'left';
  let rhythm = 0; // where the auto rhythm is up to; carries on across text items
  const RHYTHM = ['full', 'trio', 'pair'] as const;

  const full = (cell: Cell) => rows.push({ kind: 'full', lead: cell.n === 1, cell });
  // A short row drops to the next size down.
  const fit = (cells: Cell[], want: 3 | 2) => {
    if (want === 3 && cells.length === 3) rows.push({ kind: 'trio', cells });
    else if (cells.length >= 2) {
      rows.push({ kind: 'pair', cells: cells.slice(0, 2) });
      cells.slice(2).forEach(full);
    } else cells.forEach(full);
  };

  let i = 0;
  while (i < media.length) {
    const m = media[i];
    if (m.type === 'text') {
      rows.push({ kind: 'text', heading: m.heading, text: m.text });
      i++;
      continue;
    }
    // Take the run of consecutive visuals with the same Size (images only, unless noted).
    const take = (max: number, ok: (x: Media) => boolean) => {
      const cells: Cell[] = [];
      while (i < media.length && cells.length < max && ok(media[i])) cells.push({ m: media[i++] as Visual, n: ++n });
      return cells;
    };
    const same = (x: Media) => x.type !== 'text' && x.layout === m.layout;
    const sameImage = (x: Media) => isPicture(x) && x.layout === m.layout;

    if (m.layout === 'carousel' || m.layout === 'grid') {
      rows.push({ kind: m.layout === 'grid' ? 'grid' : 'strip', cells: take(Infinity, same) });
    } else if (!isPicture(m) || m.layout === 'large' || (n === 0 && m.layout === 'auto')) {
      full({ m, n: ++n });
      i++;
    } else if (m.layout === 'half') {
      fit(take(2, sameImage), 2);
    } else if (m.layout === 'trio') {
      fit(take(3, sameImage), 3);
    } else if (m.layout === 'feature') {
      const cells: Cell[] = [{ m, n: ++n }];
      i++;
      // The next two images, whatever their own Size, stack beside it.
      for (let x = media[i]; cells.length < 3 && isPicture(x) && !['carousel', 'grid', 'feature'].includes(x.layout); x = media[i])
        cells.push({ m: x, n: ++n }), i++;
      if (cells.length === 3) {
        rows.push({ kind: 'feature', side: featureSide, cells });
        featureSide = featureSide === 'left' ? 'right' : 'left';
      } else fit(cells, 2);
    } else {
      // auto: lay the run out in a rhythm.
      const run = take(Infinity, sameImage);
      let k = 0;
      while (k < run.length) {
        const left = run.length - k;
        if (left >= 2 && isPortrait(run[k].m) && isPortrait(run[k + 1].m)) {
          rows.push({ kind: 'pair', cells: run.slice(k, k + 2) });
          k += 2;
          continue;
        }
        const want = RHYTHM[rhythm++ % RHYTHM.length];
        // A portrait never goes full width by choice: pair it with the next one instead.
        const size = want === 'full' ? (isPortrait(run[k].m) && left >= 2 ? 2 : 1) : want === 'trio' ? 3 : 2;
        const cells = run.slice(k, k + Math.min(size, left));
        k += cells.length;
        if (cells.length === 1) full(cells[0]);
        else fit(cells, size === 3 ? 3 : 2);
      }
    }
  }
  return { rows, total: n };
}
