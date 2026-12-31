/**
 * Turns a detail page's flat media list into rows (the "row presets"). The visual editor's
 * preview calls this too, so the page and the editor lay a gallery out the same way.
 *
 * Each image or video has a Size (`layout`). Consecutive items of the same Size join one row:
 *   large    Full width, one item.
 *   half     Pair: two side by side (4:5 unless the row's Shape says otherwise).
 *   trio     Three in a row (square unless the row's Shape says otherwise).
 *   feature  Three Feature items: the first large, the next two stacked beside it. The large
 *            photo's `side` picks left or right; auto alternates.
 *   grid     Contact sheet: every consecutive Grid item in one grid (square cells).
 *   carousel A sideways-scrolling strip; every item keeps its own shape unless a Shape is set.
 *   auto     The page picks: portraits pair up, landscapes rotate full, trio and pair.
 * A row's Shape (`shape`, i.e. its height) and Side come from its first item. A row that runs
 * short drops to the next size down (a lone Pair item goes full width), so a gallery never has
 * holes. YouTube/Vimeo videos always sit full width unless in a carousel or grid; video files on
 * the site take any Size, like photos. Text items sit between rows and start chapters.
 */
import type { Media, Shape } from './images';

export type { Shape };
export type Visual = Exclude<Media, { type: 'text' }>;
/** A visual and its place on the page (1, 2, …): the first one leads, the viewer counts them. */
export type Cell = { m: Visual; n: number };

export type Row =
  /** `ar`: the frame's shape. `natural`: the photo's own shape. `auto`: no Shape was chosen. */
  | { kind: 'full'; lead: boolean; cell: Cell; ar: string; natural: boolean; auto: boolean }
  /** `ar`: every photo's shape; none in a carousel that keeps its photos' own shapes.
   * `natural` (pair, trio): uncropped, one shared height. `shaped`: the row has a Shape set. */
  | { kind: 'pair' | 'trio' | 'grid' | 'strip'; cells: Cell[]; ar?: string; natural: boolean; shaped: boolean }
  /** `ar`: the two stacked photos' shape; the large one fills their height. */
  | { kind: 'feature'; side: 'left' | 'right'; cells: Cell[]; ar: string }
  | { kind: 'text'; heading?: string; text?: string };

/** Every fixed shape a row can take (CSS aspect-ratio). */
export const RATIOS: Record<Exclude<Shape, 'auto' | 'natural'>, string> = {
  wide: '16 / 9',
  cinema: '21 / 9',
  classic: '3 / 2',
  square: '1 / 1',
  tall: '4 / 5',
  vertical: '2 / 3',
};
/** Each Size's shape when its row has no Shape set. */
export const DEFAULT_RATIO = { pair: '4 / 5', trio: '1 / 1', grid: '1 / 1', feature: '3 / 2' } as const;

export const isPortrait = (m: Visual) => m.type === 'image' && m.image.height > m.image.width;
/** Photos and the site's own video files: both crop to a row's shape. Embeds don't. */
export const isPicture = (m: Media | undefined): m is Visual =>
  m?.type === 'image' || (m?.type === 'video' && m.provider === 'file');
const natural = (m: Visual) => (m.type === 'image' ? `${m.image.width} / ${m.image.height}` : '16 / 9');
const fixed = (s: Shape | undefined) => (s && s !== 'auto' && s !== 'natural' ? RATIOS[s] : undefined);

/**
 * The crop of a full-width item: its own Shape, else 3:2 for the first image and 16:9 for the
 * rest, portraits included (the layout sets the shape; the focus point picks the framing).
 */
export function fullShape(m: Visual, lead: boolean): { ar: string; natural: boolean; auto: boolean } {
  const shape: Shape = m.shape || 'auto';
  if (m.type === 'video') return { ar: (m.provider === 'file' && fixed(shape)) || '16 / 9', natural: false, auto: false };
  if (shape === 'natural') return { ar: natural(m), natural: true, auto: false };
  if (fixed(shape)) return { ar: fixed(shape)!, natural: false, auto: false };
  return { ar: lead ? '3 / 2' : '16 / 9', natural: false, auto: true };
}

export function buildRows(media: Media[]): { rows: Row[]; total: number } {
  const rows: Row[] = [];
  let n = 0;
  let lastSide: 'left' | 'right' = 'right'; // so the first auto feature sits left
  let rhythm = 0; // where the auto rhythm is up to; carries on across text items
  const RHYTHM = ['full', 'trio', 'pair'] as const;

  const full = (cell: Cell) => rows.push({ kind: 'full', lead: cell.n === 1, cell, ...fullShape(cell.m, cell.n === 1) });
  // A row of equal cells; its Shape comes from its first item.
  const cellsRow = (kind: 'pair' | 'trio' | 'grid' | 'strip', cells: Cell[]) => {
    const shape = cells[0].m.shape;
    const nat = shape === 'natural' && (kind === 'pair' || kind === 'trio');
    const ar = fixed(shape) ?? (kind === 'strip' ? undefined : DEFAULT_RATIO[kind]);
    rows.push({ kind, cells, ar, natural: nat, shaped: !!fixed(shape) || nat });
  };
  // A short row drops to the next size down.
  const fit = (cells: Cell[], want: 3 | 2) => {
    if (want === 3 && cells.length === 3) cellsRow('trio', cells);
    else if (cells.length >= 2) {
      cellsRow('pair', cells.slice(0, 2));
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
    // Take the run of consecutive visuals with the same Size (photos and video files only, unless noted).
    const take = (max: number, ok: (x: Media) => boolean) => {
      const cells: Cell[] = [];
      while (i < media.length && cells.length < max && ok(media[i])) cells.push({ m: media[i++] as Visual, n: ++n });
      return cells;
    };
    const same = (x: Media) => x.type !== 'text' && x.layout === m.layout;
    const samePicture = (x: Media) => isPicture(x) && x.layout === m.layout;

    if (m.layout === 'carousel' || m.layout === 'grid') {
      cellsRow(m.layout === 'grid' ? 'grid' : 'strip', take(Infinity, same));
    } else if (!isPicture(m) || m.layout === 'large' || (n === 0 && m.layout === 'auto')) {
      full({ m, n: ++n });
      i++;
    } else if (m.layout === 'half') {
      fit(take(2, samePicture), 2);
    } else if (m.layout === 'trio') {
      fit(take(3, samePicture), 3);
    } else if (m.layout === 'feature') {
      const cells = take(3, samePicture);
      if (cells.length === 3) {
        const side: 'left' | 'right' = m.side === 'left' || m.side === 'right' ? m.side : lastSide === 'left' ? 'right' : 'left';
        rows.push({ kind: 'feature', side, cells, ar: fixed(m.shape) ?? DEFAULT_RATIO.feature });
        lastSide = side;
      } else fit(cells, 2);
    } else {
      // auto: lay the run out in a rhythm.
      const run = take(Infinity, samePicture);
      let k = 0;
      while (k < run.length) {
        const left = run.length - k;
        if (left >= 2 && isPortrait(run[k].m) && isPortrait(run[k + 1].m)) {
          cellsRow('pair', run.slice(k, k + 2));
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
