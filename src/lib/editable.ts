// From @ave/astro (packages/astro/templates/editable.ts).
// Marks an element as editable by the dev-only visual editor. In builds it spreads
// nothing, so the site has no dependency on the editor package.
//
//   <h1 {...editable(`work/${work.id}#title`)}>{work.data.title}</h1>
//   <img {...editable(`work/${work.id}#cover`, { kind: 'image:card', aspect: '4/3' })} … />
export const editable = (address: string, opts?: { kind?: string; aspect?: string }) =>
  import.meta.env.DEV ? { 'data-ave': address, ...(opts?.kind && { 'data-ave-kind': opts.kind }), ...(opts?.aspect && { 'data-ave-aspect': opts.aspect }) } : {};
