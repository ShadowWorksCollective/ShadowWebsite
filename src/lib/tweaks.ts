import defaults from '../tweaks.json';

/**
 * Design tweaks. src/tweaks.json holds the locked-in values every visitor gets.
 * The tweaks panel (dev, or any page opened with ?tweaks) overrides them in
 * localStorage so variations can be tried live; its "Copy JSON" output is
 * pasted back into src/tweaks.json to lock a variation in.
 */
export type Tweaks = typeof defaults;
export const TWEAK_DEFAULTS: Tweaks = defaults;

/** Google Fonts families each font choice needs. */
export const FONT_FAMILIES = {
  plex: 'IBM+Plex+Mono:wght@300;400;500',
  geist: 'Geist+Mono:wght@200;300;400;500',
  azeret: 'Azeret+Mono:wght@200;300;400;500',
  sans: 'Instrument+Sans:wght@400;500',
} as const;
