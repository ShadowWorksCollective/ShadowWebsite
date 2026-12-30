// Serves the static site and turns contact-form posts into an email to the
// collective's inbox (Cloudflare Email Service, free for a verified address).

interface Env {
  ASSETS: { fetch(req: Request): Promise<Response> };
  EMAIL?: { send(msg: Record<string, unknown>): Promise<{ messageId: string }> };
  CONTACT_TO: string;
  CONTACT_FROM: string;
  NOINDEX?: string; // set on the preview copy
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

const clean = (v: FormDataEntryValue | null, max: number) =>
  String(v ?? '').replace(/\r/g, '').trim().slice(0, max);

async function contact(req: Request, env: Env): Promise<Response> {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return json({ ok: false, error: 'Bad request' }, 400);
  }

  // Spam traps: a hidden field people never fill, and a too-fast submit.
  if (clean(form.get('website'), 200)) return json({ ok: true });
  const started = Number(form.get('t') || 0);
  if (started && Date.now() - started < 3000) return json({ ok: true });

  const name = clean(form.get('name'), 200).replace(/\n/g, ' ');
  const email = clean(form.get('email'), 200);
  const topic = clean(form.get('topic'), 100).replace(/\n/g, ' ');
  const message = clean(form.get('message'), 10000);

  if (!name || !message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ ok: false, error: 'Please fill in your name, a valid email and a message.' }, 400);
  }

  // The preview copy has no email binding: the form falls back to "please email us".
  if (!env.EMAIL) return json({ ok: false, error: 'Email is not set up here' }, 503);

  try {
    await env.EMAIL.send({
      to: env.CONTACT_TO,
      from: { email: env.CONTACT_FROM, name: 'ShadowWorks website' },
      replyTo: { email, name },
      subject: `${topic || 'Website enquiry'}, from ${name}`,
      text: `${message}\n\n---\nFrom: ${name} <${email}>\nTopic: ${topic || '(none)'}\nSent from the contact form on shadowworks.studio. Reply to this email to answer them.`,
    });
  } catch (err) {
    console.error('contact send failed', err);
    return json({ ok: false, error: 'Sending failed' }, 502);
  }
  return json({ ok: true });
}

// One address for search engines: www and any old domain we point here 301 to the apex.
const HOME = 'shadowworks.studio';

// Old intheshadow.works (WordPress) addresses that have a different path on the new site,
// as recorded when the old site's content was ported (the Internet Archive only has its homepage).
// Anything not listed keeps its path if that page exists here, else goes to the homepage.
// Only used once the old domain is added to this Worker as a Custom Domain.
const OLD_PATHS: Record<string, string> = {
  '/event-lighting/': '/events/',
  '/installations/': '/works/',
  '/installations/helical/': '/works/helical/',
  '/installations/iris/': '/works/iris/',
  '/installations/a-moment-of-reflection/': '/works/a-moment-of-reflection/',
  '/helical/': '/works/helical/',
  '/iris/': '/works/iris/',
  '/a-moment-of-reflection/': '/works/a-moment-of-reflection/',
};

async function redirectHome(url: URL, env: Env): Promise<Response> {
  let path = url.pathname;
  if (url.hostname !== `www.${HOME}`) {
    const key = path.endsWith('/') ? path : `${path}/`;
    path = OLD_PATHS[key] ?? path;
    // Keep the path only where the new site has that page.
    const probe = await env.ASSETS.fetch(new Request(new URL(path, `https://${HOME}`), { method: 'HEAD' }));
    if (!probe.ok) path = '/';
  }
  return Response.redirect(`https://${HOME}${path}${url.search}`, 301);
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.hostname !== HOME && !env.NOINDEX && url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') {
      return redirectHome(url, env);
    }
    if (url.pathname === '/api/contact') {
      if (req.method !== 'POST') return json({ ok: false, error: 'Method not allowed' }, 405);
      return contact(req, env);
    }
    const res = await env.ASSETS.fetch(req);
    if (!env.NOINDEX) return res;
    const out = new Response(res.body, res);
    out.headers.set('X-Robots-Tag', 'noindex, nofollow');
    return out;
  },
};
