# ShadowWorks website: deploy plan

Written 8 Dec 2026. The site is built and committed on branch `claude/project-thread-d8q55t`
(local only, not pushed yet). It deploys as a **Cloudflare Worker with static assets**
(free plan), not Cloudflare Pages: the Worker serves `./dist` and handles the contact form at
`POST /api/contact`. Config lives in `wrangler.jsonc` and `worker/index.ts`.

**Who does what:** **Josh** = needs your accounts, payment or a browser sign-in.
**Claude** = code, config and checks in this repo.

## What depends on what

- The **custom domain**, the **contact form** and **enquiries@** all need
  `shadowworks.studio` on the Worker (Phase 4). Nothing email-related can work before that.
- The site itself can go up **before** the domain, on a free `*.workers.dev` address, to check it live.
- **Git-connected deploys** (push to deploy, daily rebuild) need the repo pushed to GitHub first.

## Chronological task list

### Phase 1: Finish the site (today)

| # | Task | Who |
|---|------|-----|
| 1 | ~~Delete the draft About option pages (`src/pages/about-options/`)~~ Done 2026-12-30 | Claude |
| 2 | Final content pass: replace any remaining placeholder text and photos, check every featured entry has a photo | Josh |
| 3 | `npm run check` + `npm run build`, click through every page in light and dark mode | Claude |
| 4 | Decide on the untracked `AGENTS.md` (it's an older copy of `CLAUDE.md`): delete it or commit it | Josh |

### Phase 2: Push the code to GitHub

| # | Task | Who |
|---|------|-----|
| 5 | Push the branch to `ShadowWorksCollective/ShadowWebsite` and merge it into `main` (Claude can open the PR once you say so) | Josh to approve, Claude to do |

### Phase 3: Live preview on workers.dev (no domain needed)

| # | Task | Who |
|---|------|-----|
| 6 | Create a free Cloudflare account (or sign in) | Josh |
| 7 | A separate preview copy is set up (`env.preview` in `wrangler.jsonc`): no domain, no email, hidden from search engines | Claude (done) |
| 8 | Run `npx wrangler login` in the project folder (opens a browser sign-in) | Josh |
| 9 | Run `npm run deploy:preview` and share `https://shadowwebsite.<your-subdomain>.workers.dev` with the team. The contact form shows its "please email us" fallback there. Re-run it after each change | Josh runs it, Claude checks the result |

### Phase 4: Domain (shadowworks.studio, 30 Dec 2026)

The domain is now **shadowworks.studio**, registered at Cloudflare (so no nameservers to
change). It replaces `intheshadow.works`, which had expired at Hostinger. The live Worker is
`shadowwebsite`, the one Workers Builds deploys from `main`.

| # | Task | Who |
|---|------|-----|
| 10 | Buy `shadowworks.studio` at Cloudflare, in the same account as the `shadowwebsite` Worker | Josh (done) |
| 11 | Add `shadowworks.studio` as a Custom Domain on the Worker | Josh (done in the dashboard) |
| 12 | `wrangler.jsonc`: the top-level (live) config is now named `shadowwebsite`, has the apex and `www` as custom domains, and no noindex. The test copy moved to its own Worker, `shadowwebsite-preview` | Claude (done) |
| 13 | Workers & Pages → `shadowwebsite` → Settings → Build → **Deploy command**: change `npx wrangler deploy --env preview` to `npx wrangler deploy`. Leave the build command as it is | Josh |
| 14 | Merge to `main` and push, which deploys. Cloudflare adds `www.shadowworks.studio` and its certificate | Josh approves, Claude pushes |

### Phase 5: Email (enquiries@ and the contact form)

| # | Task | Who |
|---|------|-----|
| 15 | Cloudflare → domain → **Email → Email Routing** → enable. Let it add its MX and SPF records | Josh |
| 16 | Add destination address `shadowworks.light@gmail.com` and click the verification link sent to that inbox | Josh |
| 17 | Create the custom address **enquiries@shadowworks.studio → shadowworks.light@gmail.com**. Optional: a catch-all to the same inbox | Josh |
| 18 | Send a test email to enquiries@ from another account and check it arrives in Gmail (check spam too) | Josh |
| 19 | Switch the site's contact address to enquiries@: `contactEmail` in `src/content/settings/site.yaml` (or Site settings in Keystatic), then rebuild and deploy | Claude to edit, Josh to deploy |
| 20 | Contact form: in Cloudflare → Email Service, onboard `shadowworks.studio` for sending. Then uncomment `send_email` in `wrangler.jsonc` (it's off so deploys can't fail on it); the form sends from `website@shadowworks.studio` to the verified Gmail. Redeploy, then send a real form message and check it arrives with Reply-To set to the sender | Josh to test, Claude to fix if needed |
| 21 | Optional: to *reply* from enquiries@ in Gmail, set up Gmail **Send mail as** with an SMTP service (Email Routing only receives). Can wait until after launch | Josh |

### Phase 6: Automatic deploys and content workflow

| # | Task | Who |
|---|------|-----|
| 22 | Workers Builds is connected: Worker `shadowwebsite`, branch `main`, build command `npm run build`, deploy command `npx wrangler deploy` (see step 13). Every push to `main` deploys | Josh (done) |
| 23 | Daily rebuild (keeps "upcoming vs past" events correct): `.github/workflows/scheduled-rebuild.yml` was written for Pages deploy hooks. Rewrite it to run `npm ci && npm run deploy` on a daily cron, using a `CLOUDFLARE_API_TOKEN` repo secret | Claude to write, Josh to create the API token and add the secret |
| 24 | Content workflow from then on: run `npm run dev`, edit in Keystatic at `localhost:4321/keystatic` (it saves files in the repo), commit, push to `main`, and it deploys. Keystatic is local only and never goes on the live site | Josh, ongoing |

### Phase 7: Post-launch checks (launch day)

| # | Task | Who |
|---|------|-----|
| 25 | Every page loads on `https://shadowworks.studio` and `www`, http redirects to https, and a made-up URL shows the 404 page | Claude |
| 26 | Light/dark toggle, homepage carousel, index rows, About auto-play, and detail galleries all work on desktop and phone | Claude, plus Josh on his own phone |
| 27 | `/sitemap-index.xml` and `/robots.txt` are served, and the share preview (Open Graph image) shows when the link is pasted into a chat app | Claude |
| 28 | Contact form test (step 20) and an enquiries@ test (step 18) both arrive | Josh |
| 29 | Optional: add the site to Google Search Console and submit the sitemap | Josh |
| 30 | Update the links on the collective's Instagram and other socials to the new site | Josh |

### Phase 8: Later

| # | Task | Who |
|---|------|-----|
| 31 | Optional: `intheshadow.works` is no longer needed. If you renew it anyway, redirect it to `https://shadowworks.studio` so old links keep working | Josh |
| 32 | Remaining content: Airspace Edison cover photo (the commission is hidden as a draft until then), more event photos, optional hero video | Josh |

## Quick reference

```bash
npx wrangler login     # once per machine
npm run deploy         # build + deploy the Worker
npm run preview:cf     # local test of the Worker + contact form (emails go to .wrangler/tmp)
```
