// /llms.txt: a plain-text map of the site for AI assistants (https://llmstxt.org).
// Built from the same content as the pages, so it never needs editing by hand.
import type { APIRoute } from 'astro';
import { getAbout, getAllCommissions, getAllEvents, getAllWorks, getSettings } from '../lib/queries';
import { formatEventDate } from '../lib/format';

export const GET: APIRoute = async ({ site }) => {
  const url = (path: string) => new URL(path, site).href;
  const s = (await getSettings()).data;
  const about = (await getAbout())?.data;
  const works = await getAllWorks();
  const events = await getAllEvents();
  const commissions = await getAllCommissions();

  const lines = [
    '# ShadowWorks',
    '',
    `> ${about?.intro ?? s.heroHeadline}`,
    '',
    [
      'ShadowWorks is an audiovisual artist collective working with light, sound, form and motion:',
      'light sculptures and installations, live light performance and event lighting, and commissioned pieces.',
      s.location ? `${s.location}.` : '',
      s.contactEmail ? `Contact: ${s.contactEmail}.` : '',
    ].filter(Boolean).join(' '),
    '',
    '## Pages',
    `- [About](${url('/about/')}): who we are and how we work`,
    `- [Contact](${url('/contact/')}): enquiries for events, installations and commissions`,
    `- [Archive](${url('/')}): every work, event and commission in one index`,
    '',
    '## Works',
    ...works.map((w) => `- [${w.data.title}](${url(`/works/${w.id}/`)}) (${w.data.year}): ${w.data.shortDescription}`),
    '',
    '## Commissions',
    ...commissions.map(
      (c) => `- [${c.data.title}](${url(`/commissions/${c.id}/`)}) (${c.data.year}, for ${c.data.client}): ${c.data.shortDescription}`,
    ),
    '',
    '## Events',
    ...events.map((e) => {
      const when = formatEventDate(e.data.startDate, e.data.endDate, e.data.datePrecision);
      const where = [e.data.venue, e.data.city].filter(Boolean).join(', ');
      return `- [${e.data.title}](${url(`/events/${e.id}/`)}) (${when}, ${where}): ${e.data.shortDescription}`;
    }),
    '',
  ];
  return new Response(lines.join('\n'), { headers: { 'content-type': 'text/plain; charset=utf-8' } });
};
