import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import markdoc from '@astrojs/markdoc';
import keystatic from '@keystatic/astro';
import sitemap from '@astrojs/sitemap';

// Keystatic's admin (/keystatic) needs on-demand routes. We run it ONLY on the
// local dev server (`astro dev`) so the production build stays fully static and
// needs no SSR adapter on Cloudflare Pages. Editing is local: pull -> edit -> push.
const enableKeystatic = process.argv.includes('dev');

// Hover styles only on devices that can really hover (mouse / trackpad). On
// phones and tablets a tap leaves :hover stuck on, so the inverted highlights
// flash and linger. This wraps every :hover selector, site-wide, in
// @media (hover: hover); focus-visible / aria-current parts of the same rule
// stay as they are, so keyboard focus and "current page" still invert.
const hoverOnlyWhereSupported = {
  postcssPlugin: 'hover-only-where-supported',
  Rule(rule, { AtRule }) {
    // ":not(:hover)" is a resting state, not a hover effect, so it stays put.
    const isHover = (x) => x.replace(/:not\([^)]*\)/g, '').includes(':hover');
    if (!rule.selectors.some(isHover)) return;
    for (let p = rule.parent; p; p = p.parent) {
      if (p.type === 'atrule' && p.name === 'media' && p.params.includes('hover')) return;
    }
    const hover = rule.selectors.filter(isHover);
    const rest = rule.selectors.filter((x) => !isHover(x));
    const media = new AtRule({ name: 'media', params: '(hover: hover)' });
    media.append(rule.clone({ selectors: hover }));
    rule.after(media);
    if (rest.length) rule.selectors = rest;
    else rule.remove();
  },
};

// Visual editor (@ave/astro): loaded only for `astro dev`, so builds never import it, and the site
// still works if the package is removed. Requirements: docs/REQUIREMENTS.md there.
const visualEditorIntegrations = [];
if (process.argv.includes('dev')) {
  try {
    const { default: visualEditor } = await import('@ave/astro');
    visualEditorIntegrations.push(visualEditor());
  } catch (err) {
    // Only tolerate the editor package itself being absent; any other error is a real bug.
    if (err?.code !== 'ERR_MODULE_NOT_FOUND' || !String(err.message).includes("'@ave/astro'")) throw err;
  }
}

// https://astro.build/config
export default defineConfig({
  site: 'https://shadowworks.studio',
  output: 'static',
  image: {
    // Per-image control: components pass explicit `widths`/`sizes` (+ CSS object-fit
    // for cover thumbnails). No global `layout` so it never fights object-fit cover.
    responsiveStyles: true,
  },
  vite: {
    css: { postcss: { plugins: [hoverOnlyWhereSupported] } },
  },
  integrations: [react(), markdoc(), sitemap(), ...(enableKeystatic ? [keystatic()] : []), ...visualEditorIntegrations],
});
