# IAM Website — Analytics & Production Integration (V1.1)

**Date:** 25 December 2026
**Scope:** measurement, email delivery verification, January reporting framework
**Production:** https://www.impactaudiomedia.com
**Change set:** one coordinated release — 20 files modified, 4 added
**Status:** implemented and independently verified in a headless browser; deployed pending push

This is the single consolidated record for this sprint. Nothing else was created:
the README, launch report, Readiness Register and Founder Operating System carry the
standing facts, and this file carries the evidence.

---

## 1 · Agents actually utilized

| Agent | Scope | What it produced |
|---|---|---|
| **analyst** | Measurement strategy | KPI hierarchy, conversion taxonomy, counting rules, statistical power at 30 days, monthly framework, 24 Jan 2027 agenda, pre-registered decision rules |
| **researcher** | Current vendor facts | Vercel plan limits and metering, package compatibility with Next.js 16, GA4 retention/Consent Mode v2 requirements, `@next/third-parties` source behaviour |
| **oracle** (project-local) | Architecture and privacy review | GA4-direct vs GTM ruling, duplicate-`page_view` risks, privacy-policy gaps, contact-route risks affecting lead truthfulness |
| **tester** (run 1) | Independent QA | 44-check browser harness; found the blocking `contact_form_start` defect, blank `page_title`, Vercel script leakage |
| **tester** (run 2) | Independent re-verification | 44/48 → confirmed 8 of 9 fixed; found the debug-flag bypassing the Vercel gate |
| **tester** (run 3) | Final gate verification | Confirmed 0 `/_vercel/*` requests on localhost, positive control on the production hostname |
| **reviewer** (GPT-family, independent of implementation) | Code review | Privacy leak via GA4 automatic outbound-click measurement, unsanitized `page_location`, late-init event drops, enhanced-measurement double count |

The project-local agents in `.pi/agents/` are read-only, so **all code changes were
made by the orchestrator** from their findings. The `tester` and `reviewer` agents are
independent of the implementation and were not told what result to produce.

---

## 2 · Analytics architecture selected and why

**One tag source: GA4 via gtag.js, loaded directly from the app. GTM is not used.**

The GTM container `GTM-P92CZKQH` exists in the Google account and remains **empty and
unreferenced**. Running it alongside a direct GA4 tag is the single most common cause
of double-counted page views, and IAM has no third-party tags for a container to
manage. Recommendation: leave it unpublished or delete it. Do not add GA4 as a tag
inside it while the direct install is live.

| Decision | Choice | Rationale |
|---|---|---|
| Tag manager | **None** | One tag, no marketing-ops owner, no pixels. A container is also a JS-injection surface outside the repo. |
| Page views | **`send_page_view: false` + one explicit event per route** | The count of page views is code, not a GA4 setting. Deterministic, testable, exactly one per route. |
| Route changes | Manual on `usePathname` | The site has no `next/link`; internal navigation is a full document load, and the manual event covers both cases. |
| Lead conversion | **Client-side `generate_lead`, gated on `code === "delivered"`** | Fires only when the server reports the provider accepted the message. Immune to the honeypot path, which returns `code: "accepted"`. Server-side Measurement Protocol was evaluated and deferred: it needs a GA4 API secret, and its attribution stitching needs a `client_id` bridge. See §10. |
| Vercel Analytics | **Traffic only, no custom events** | No event is sent to both systems, so nothing is double-counted commercially. |
| Speed Insights | **Free tier, real-user CWV** | No add-on purchased. |
| Consent | **Ad signals denied everywhere; analytics storage denied by region for EEA/UK/CH** | US operating market measures by default; no banner needed for the current traffic profile. |
| Traffic filters | **Hostname gate in code** | Previews and localhost send nothing at all — not even an automatic event. |

### GA4 property settings this implementation depends on

These are account actions, not code. Until they are done the implementation is
correct but the reports will be wrong:

1. **Admin → Data collection → Enhanced measurement → "Page changes based on browser
   history events" must be OFF.** It is ON by default and would double-count every
   client-side navigation against the explicit `page_view`.
2. **Admin → Data collection → Enhanced measurement → "Outbound clicks" must be OFF.**
   This is a privacy control: the contact form's email fallback URL contains the
   visitor's name and message, and outbound-click measurement records anchor hrefs.
   The fallback is now a `<button>` specifically so it has no href, but leaving
   outbound clicks on leaves a second path open.
3. **Admin → Data retention → 14 months.** GA4 defaults to 2 months.
4. **Google Signals, Ads personalisation, remarketing and User-ID stay OFF.**

---

## 3 · Code changes and deployment reference

### Added

| File | Purpose |
|---|---|
| `src/lib/analytics.ts` | Event allowlist, PII guard, hostname gate, pre-init event queue |
| `src/components/analytics/GoogleAnalytics.tsx` | GA4 tag, consent defaults, the single `page_view` source |
| `src/components/analytics/InteractionTracking.tsx` | One delegated click listener for all CTA / email / phone / download events |
| `src/components/analytics/VercelObservability.tsx` | Vercel Web Analytics + Speed Insights, gated to production hosts |

### Modified

`src/app/layout.tsx` (mount), `src/components/ui/Button.tsx` (`cta`/`surface` props →
`data-cta`), `src/components/forms/ContactForm.tsx` (form events, lead gating,
synchronous double-submit guard, field ids, fallback is now a button),
`src/app/privacy/page.tsx` (analytics disclosure), plus `data-cta` attributes on 13
page/component files.

No design, layout, copy or navigation change was made.

### Event contract

| Event | Fires when | Key params | Conversion |
|---|---|---|---|
| `page_view` | Every route render, once | `page_path`, `page_slug`, `page_title`, `page_location` (no query string) | No |
| `service_view` | `/services/events`, `/services/systems`, `/services/church-av` only | `service_slug` | No |
| `cta_click` | Labelled CTA, or any internal link to `/contact` | `cta_id`, `surface`, `destination`, `page_slug` | No |
| `email_click` | `mailto:` link or the email fallback button | `cta_id`, `surface`, `page_slug` | No |
| `contact_form_start` | First field interaction, once per form | `entry_field` (field name only) | No |
| `form_validation_error` | Client validation fails on submit | `invalid_fields` (names) | No |
| `generate_lead` | **Only** `code === "delivered"` from `/api/contact` | `project_type`, `inquiry_ref` | **Yes — the only one** |
| `inquiry_failed` | Genuine submission failed: `misconfigured`, `provider_rejected`, `provider_unavailable`, `network` | `failure_code`, `http_status` | No |
| `inquiry_suppressed` | Honeypot `accepted` / rate limit / origin / oversize | `suppression_reason` | No |
| `ministry_care_interest` | "Ask about Ministry Care" CTA | `cta_id`, `section_id` | No |
| `phone_click` | `tel:` link | — | **UNARMED — no phone number on the site** |
| `file_download` | download link / `.pdf` | `file_name` | **UNARMED — no downloadable file exists** |

`phone_click` and `file_download` are implemented but have no surface to fire on. They
are recorded here as *defined, unarmed* so nobody later assumes they are measured.
Publishing a phone number (AGENTS.md names 617-755-0418 as Zack's client-facing
number) and adding a pastor PDF would each arm one of them; both are product decisions.

### Deployment

- Repository `github.com/zodzod11/IAM-Website`, branch `main`, one commit for this work.
- `pnpm build` passes (TypeScript included). ESLint could not be executed in this
  environment — see §11.

---

## 4 · Verified tracking events

Independent QA ran a headless Chrome session driving the real built app over CDP, with
**all Google Analytics and Vercel endpoints blocked** so no live property was polluted.
Every assertion below is from that run, not from reading the code.

| # | Check | Result | Evidence |
|---|---|---|---|
| 1 | One `page_view` on load, one per navigation | **PASS** | 1 on load; each soft nav increments by exactly 1; re-pushing the same route adds none |
| 2 | `page_path` carries no query string | **PASS** | load of `/privacy?utm_source=qa&x=1` → `page_path: "/privacy"` |
| 3 | `page_location` sanitized | **PASS** | `"http://localhost:3100/privacy"`; referrer with `?email=…&token=SECRET123` → `page_referrer` stripped to origin+path |
| 4 | `page_title` populated on navigation | **PASS** | `/services/events` → "Event Production \| Impact - Audio & Media", etc. (was blank before fix) |
| 5 | `service_view` scoped | **PASS** | fires on all 3 division pages, 0 on `/`, `/work`, `/about`, `/contact`, `/privacy` |
| 6 | `cta_click` scoped | **PASS** | `nav_start_project`, `prefooter_request_consultation`, footer `/contact`; 0 for a plain footer service link or a `/work` nav link |
| 7 | `email_click` carries no address | **PASS** | `cta_id`, `surface`, `page_slug` only; no `@`, no body, in any payload |
| 8 | `contact_form_start` once, meaningful `entry_field` | **PASS** | `name`, `details`, `projectType` each reported correctly; 0 events before interaction |
| 9 | `generate_lead` on `delivered` only | **PASS** | delivered → exactly 1 with `project_type` + `inquiry_ref`; honeypot `accepted` → 0 + 1 `inquiry_suppressed`; 502 → 0 + 1 `inquiry_failed`; network failure → 0 |
| 10 | No duplicate submission | **PASS** | 3 programmatic submits → 1 POST, 1 lead; real double-click → 1 POST, 1 lead |
| 11 | No PII anywhere | **PASS** | 17 dataLayer entries scanned for `@`, name, org, phone, message token → 0 matches |
| 12 | No Vercel requests off production | **PASS** | 0 `/_vercel/*` requests across load + navigation on localhost; both loader scripts requested on `www.impactaudiomedia.com` |
| 13 | Build | **PASS** | `pnpm build` clean, 14 routes |

### Production verification after deployment (same day, real browser, real endpoints)

| Observation | Result |
|---|---|
| `googletagmanager.com/gtag/js?id=G-2D87VN5GLL` | **200** |
| `POST google-analytics.com/g/collect` | **204 twice** — Google accepted the hit |
| Event payloads on `/services/church-av` | exactly **1** `page_view` (+ `service_view`) batched in one POST; the second POST is GA4's session ping with no event name |
| `dataLayer` on production | `js` → 2× consent → `config` (send_page_view:false) → 1× `page_view` with `page_location` stripped of query strings |
| `/_vercel/insights/*` and `/_vercel/speed-insights/*` | **zero requests** — see below |

Two POSTs per load is GA4 batching, not double counting: only one carries `en=page_view`.

**The Vercel side is installed but provably inactive.** Production issued *no* request
at all for either Vercel script, which means the dashboard toggle in §6.4 has not been
switched on yet. This is measured, not assumed.

One legitimate page view was produced by this verification (a real browser on the
production hostname). It is not a lead and should not be counted as traffic from a
campaign.

**Still requiring the accounts:** that GA4 Realtime visibly lists these hits, that
enhanced measurement is actually off, Vercel dashboard receipt, and EEA
consent-mode behaviour. These are in §6, not marked complete.

---

## 5 · Privacy and cost

### What is collected, and what is not

Sent: page path (no query), sanitized page URL and referrer, page title, a bounded CTA
id, a bounded service slug, a bounded project-type enum, a random `inq_…` reference,
an HTTP status on failure, and the names of invalid form fields.

Never sent: name, email address or domain, phone number, organization, message text,
prefilled mailto contents, or any URL query string. This is enforced in code — `track()`
drops any parameter not on an explicit allowlist and drops any string containing `@` —
not by developer discipline at each call site.

### Privacy policy

`/privacy` was rewritten to be true at the moment the first beacon fires: it now names
Google Analytics (Google LLC) and Vercel Inc., discloses `_ga` cookies, states that
advertising and personalisation features are disabled, states 14-month retention, adds
a "we do not sell" line, and explains that EEA/UK/CH visitors are measured without
analytics storage or a profile.

### Cost

| Item | Plan behaviour | Expected cost |
|---|---|---|
| Vercel Web Analytics | Pro includes **no** events; $0.03 per 1,000 | ~$0 at current traffic (10,000 views ≈ $0.30) |
| Vercel Speed Insights | Free tier: 10,000 events per rolling 30 days, shared across the team; **pauses rather than bills** | $0 |
| GA4 | Free | $0 |
| Add-ons | None purchased | $0 |

No paid analytics upgrade was purchased. The spend control that matters is Speed
Insights' shared 10,000-event pool: if other Vercel projects on this team start using
it, collection pauses rather than charging — acceptable, and it means CWV data can
disappear silently. Watch for it rather than paying.

---

## 6 · Outstanding account actions for Zack

**Required before the numbers mean anything (in order):**

1. **GA4 → Admin → Data collection → Enhanced measurement: turn OFF "Page changes
   based on browser history events" and OFF "Outbound clicks".** Without the first,
   every page view is doubled. Without the second, a future mailto anchor could leak
   message content.
2. **GA4 → Admin → Data retention → 14 months** (default is 2).
3. **Confirm Google Signals / Ads personalisation / remarketing remain OFF.**
4. **Vercel dashboard → the `website` project → Analytics tab → Enable**, and
   **Speed Insights → Enable**. The packages are deployed but Vercel only serves the
   beacon endpoints after the toggle. Until then the components request a 404 path.
5. **Confirm the test inquiry arrived** (see §7): subject `[inq_732f52fdf5] New
   inquiry: other — AUTOMATED QA - ignore`. Reply to it once to prove the reply-to
   reaches a real person.
6. **Decide on the GTM container `GTM-P92CZKQH`** — leave unpublished or delete.
7. **Exclude internal traffic** in GA4 (Admin → Data filters → Internal traffic) using
   the office/home IP, or accept that self-visits inflate every denominator.
8. **Search Console → GA4 link.** If the GA4 property is under a different Google
   account than Search Console, sign in to each and use
   *Search Console → Settings → Associations → Associate → Google Analytics*, or
   *GA4 → Admin → Product links → Search Console links → Link*. Confirm the property
   is the same one holding `G-2D87VN5GLL`. Search Console itself is already verified
   with all 9 sitemap URLs discovered, so no action is needed there.
9. Optional, only if a phone number is published or a PDF is added: those two events
   arm themselves automatically.

---

## 7 · Contact form delivery status

**The Resend sending domain is now verified.** A clearly labelled test inquiry was
submitted to production on 25 December 2026:

```
POST https://www.impactaudiomedia.com/api/contact
→ 200 {"ok":true,"code":"delivered","ref":"inq_732f52fdf5"}
```

Earlier production submissions returned `403 — Domain not verified`. That failure is
gone, and DNS supports it: the Resend DKIM record at
`resend._domainkey.notify.impactaudiomedia.com` resolves, `send.notify.impactaudiomedia.com`
has both its MX record and its SPF (`v=spf1 include:_spf.google.com ~all` remains intact
on the apex for Google Workspace), and DMARC is published at `p=none; adkim=r; aspf=r`.

Two control submissions confirm the status matrix is honest and that neither creates a lead:

| Submission | Response | Email sent | Analytics |
|---|---|---|---|
| Valid, labelled `AUTOMATED QA` | `200 {"ok":true,"code":"delivered"}` | Yes (provider accepted) | none — submitted server-side by curl, not through a browser |
| Honeypot filled | `200 {"ok":true,"code":"accepted"}` | **No** | `inquiry_suppressed` only; **0** `generate_lead` — verified in QA |
| Invalid payload | `400 {"ok":false,"code":"invalid_payload"}` | No | `inquiry_failed`; 0 `generate_lead` |

**What is still not established:** that the message landed in `hello@` rather than in
spam, and that a reply from the inbox reaches the customer. Provider acceptance is not
delivery, and this report does not claim it. Those two facts need Zack.

The test submission must be excluded from lead reporting — it is labelled and did not
pass through the browser, so it produced no analytics event. The whole sprint adds
**zero real leads**; the funnel's first real number starts now.

---

## 8 · Launch-readiness classification

| Area | Classification | Meaning |
|---|---|---|
| GA4 | **Collecting** — Google returned 204 to a real production hit | Property settings (enhanced measurement off, retention, internal-traffic filter) and a Realtime look remain account actions |
| Vercel Web Analytics | **Installed — confirmed not yet collecting** | Production issues zero `/_vercel/insights/*` requests until the dashboard toggle is enabled |
| Vercel Speed Insights | **Installed — confirmed not yet collecting** | Same; no paid add-on purchased |
| Privacy policy | **Verified accurate** for current data collection | Rewritten in this release |
| Search Console | **Verified** | Domain property, 9/9 sitemap URLs, canonicals, robots.txt all confirmed live |
| Contact form | **Delivery verified at provider acceptance only** | Resend domain verified; inbox confirmation outstanding |
| Lead measurement | **Reliable** | `generate_lead` only on provider acceptance; failures and honeypot excluded and tested |

Overall: the site moves from **zero measurement** to **measured, with three account
toggles left**. It does not claim to be "analytics complete" until the toggles in §6.1–6.4
are done and one session appears in GA4 Realtime.

---

## 9 · January marketing measurement plan (review: 24 January 2027)

One surface, already owned: **Founder OS → Scorecard**, plus one markdown file in
`03 - Performance & Reviews/Monthly Reviews/`. No new dashboard, no new tool.

### The metric set

| # | Metric | Source | Notes |
|---|---|---|---|
| 1 | Delivered inquiries | GA4 `generate_lead` (dedupe by `inquiry_ref`) reconciled to `hello@` | The inbox is the count of record; GA4 is attribution |
| 2 | Failed inquiries | `inquiry_failed` by `failure_code` | Any non-zero is the finding of the month |
| 3 | New pipeline rows | Sales Pipeline, by `Lead Channel` | |
| 4 | Qualified opportunities / proposals issued | Sales Pipeline | |
| 5 | Booked (signed + deposit cleared) | Finance workbook | |
| 6 | Response-time median | Delivered `ref` → first reply | Target: under 2 business days |
| 7 | Direct-cost ratio on closed jobs | `direct ÷ contract`; target ≤ 0.56 | Same number as 35% margin, easier to act on |
| 8 | Site diagnostics (context only) | `service_view`, `cta_click`, `contact_form_start`, sessions | Never reported without `n` |

### What is honestly meaningful at this traffic level

At 40–200 sessions a month, **no conversion rate is a finding.** 40 sessions is a 30%
chance of seeing zero leads from a site that truly converts at 3%. The January review
can legitimately conclude only: is the funnel open (n=1), is anything failing (any
`inquiry_failed`), and did anyone engage the conversion path at all (`cta_click` > 0).

Pre-registered rules — write them down before the data:

| Observed on 24 Jan | Permitted conclusion | Action |
|---|---|---|
| ≥1 delivered inquiry confirmed in `hello@` | The front door is open | Proceed to V1.2 credibility work |
| Any `inquiry_failed` | The pipeline is closed; nothing else is measurable | Fix same day |
| 0 leads, <75 sessions | Inconclusive — report as "not measured" | Change no copy, no design |
| 0 leads, ≥150 sessions, ≥10 `cta_click` | Evidence the page→form path underperforms | Diagnose form starts and failure codes first |
| 0 `cta_click` | Nobody engaged the conversion path | The problem is traffic and credibility, not the form |

### Cadence

- **Daily, 2 minutes:** reconcile delivered `[inq_…]` subjects in `hello@` against
  rows created in the pipeline. Vercel logs expire; the check is not optional.
- **Weekly, 5 minutes inside the existing meeting:** delivered, failed, rows created,
  proposals out, booked, response-time median.
- **Monthly, first Monday, 30 minutes:** the 8 rows, one decision, one owner.
- **January 24:** state of the instrument, the measurement readout, the pipeline
  question, V1.2 credibility scope, email-authentication posture (DMARC stays `p=none`
  until there is evidence: ≥14 days published, ≥50 Workspace + ≥10 Resend messages,
  100% aligned pass).

Attribution to *content* is not measurable yet: the site has no campaign tagging and
`lead.source` is assigned by hand from the email. Expect an "attribution unknown" tail
and do not draw page-level conclusions from it.

---

## 10 · Deferred, and why

| Item | Why it is deferred |
|---|---|
| Server-side Measurement Protocol for `generate_lead` | Needs a GA4 API secret in Vercel env and a `client_id` bridge from the browser; client-side gating on `delivered` is already truthful and was verified. Revisit if ad-blocker undercounting becomes visible |
| Durable submission store / dedupe table | Outstanding V1.2 item; without it a retry-after-failure can produce two emails for one intent |
| Consent banner for EEA/UK | Not needed while EEA traffic is incidental; storage is already denied there |
| GA4 ↔ BigQuery export | 14-month retention is ample for this stage |
| Microsoft Clarity, CRM, Google Business Profile, paid analytics | Out of scope by instruction; unchanged in the backlog |
| ESLint gate | Could not run in this environment (§11) |

---

## 11 · Engineering caveats found in this sprint

1. **ESLint cannot run here.** `eslint` hangs importing `eslint.config.mjs` on this
   machine (>5 min, no output, reproducible on files untouched by this work — the
   config import itself blocks). `pnpm lint` is also written as bare `eslint`, which
   waits on stdin. Type safety was gated by `next build`'s TypeScript step instead
   (clean). Fix the script to `eslint src` and investigate the config-load hang.
2. **`next@16.4.0` reports a known security advisory.** The build warns and requires a
   retry to continue. Upgrade before the next feature sprint; not attempted here
   because it is a dependency-wide change unrelated to measurement.
3. **The site has no `next/link`.** Every internal navigation is a full document load,
   which is why the delegated click listener and the explicit page view both matter.
   Converting to `next/link` is a performance decision for V1.2, not a bug.
4. **Canonical base falls back to the preview host** when `NEXT_PUBLIC_SITE_URL` is
   unset. Production has it set (verified: every canonical resolves to
   `https://www.impactaudiomedia.com`). Do not run a production build without it.

---

## 12 · Reproduce the verification

```bash
cd website
PORT=3100 pnpm start                      # build already contains the tag
node /tmp/iam-qa/q1-nav.mjs               # navigation, titles, URL hygiene, /_vercel gate
node /tmp/iam-qa/q2-forms.mjs             # form start, lead gating, PII scan, dedupe
```

Both suites block `*google-analytics.com*` and `*analytics.google.com*` so they never
pollute the live property. `NEXT_PUBLIC_GA_DEBUG=true` opens the GA gate on localhost;
it is never set in Vercel Production, and the Vercel instruments ignore it entirely.
