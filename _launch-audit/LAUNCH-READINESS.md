# IAM Website — Launch Report (V1.1)

**Post-launch verification · 24 December 2026**
**Production:** https://www.impactaudiomedia.com · apex 308 → www
**Classification: 🟠 AMBER — live and honest; blocked only on account configuration (§11)**
**Website development: PAUSED (§12). Marketing & Business Integration: 27 Dec – 5 Jan (§12). V1.2 review: 24 January 2027.**

Two conditions stand between AMBER and GREEN, and neither is a website defect: a **DMARC record** and **confirmed lead delivery**. Both are account/DNS actions, not code — §4.

---

## 1 · Executive summary

The site is live on the production domain, serves all 13 routes correctly over HTTPS, redirects cleanly, renders properly on desktop and mobile, produces **zero console errors**, and its mail records are intact. Nothing in the build is broken.

The audit found **one defect class that was worse than expected and one gap I had missed**:

1. **The contact form fails silently.** The route returns `{"success":true}` whether Resend sends the email, returns 403, or `RESEND_API_KEY` is unset entirely. There is no persistence layer, so a lost inquiry leaves **no trace anywhere** — not in an inbox, not in a database, only in ephemeral Vercel stdout. Delivery to `hello@` is unconfirmed and probably failing while the sending domain is unverified in Resend.
2. **There is no DMARC record** on `impactaudiomedia.com`. SPF is `~all` (softfail) and DKIM is present, so a spoofed `Zack@impactaudiomedia.com` is likely to be delivered. For a company that will email proposals, invoices and payment instructions, this is the highest-severity finding in the report.

Neither is fixed by me — both require account access. Everything code-shaped that the audit turned up has been corrected and deployed (§3).

**Classification rationale.** Not GREEN: silent lead loss plus spoofable email plus (until today) no canonical and an indexable duplicate host. Not RED: every route serves, TLS is valid and auto-renewing, mail records resolve, the form validates correctly, and no visitor-facing page has a functional defect.

---

## 2 · Method

The audit was run directly with three instruments rather than split across specialist agents, because the work was one continuous investigation:

- **Authoritative DNS via DoH** (Cloudflare + Google) — the local resolver on this machine still returns the **old Squarespace IPs**, so every naive `curl` was auditing the wrong server. This is worth knowing: **your own browser may show "Coming Soon" until your DNS cache clears.**
- **A hand-rolled Chrome DevTools Protocol client** (no dependencies) for real viewport emulation, console/exception capture, failed-request capture and screenshots at 1440×900 and 390×844.
- **An independent reviewer** re-ran the infrastructure checks and challenged four of my conclusions. It refuted two outright — my framing of the form risk, and my reasoning that the apex 308 protects against duplicate content (it doesn't: `iam-website-ten.vercel.app` returns byte-identical HTML at 200 with no canonical and no `noindex`). Both corrections are reflected below.

---

## 3 · Verified results

### Infrastructure

| Check | Result |
|---|---|
| `www` A record | `216.150.x.x` (Vercel) — both DoH resolvers agree |
| Apex → www | **308**, path and query preserved (`/about?utm_source=test` → `https://www.impactaudiomedia.com/about?utm_source=test`) |
| HTTP → HTTPS | **308** on both hosts (apex-over-HTTP takes 2 hops — harmless) |
| TLS `www` | Let's Encrypt, `CN=www.impactaudiomedia.com`, valid **25 Dec 2026 → 25 Mar 2027** |
| TLS apex | Separate valid cert for `impactaudiomedia.com` |
| HSTS | `max-age=63072000` |

### Application

| Check | Result |
|---|---|
| Routes | **13/13 → 200** (9 pages + robots, sitemap, favicon, OG image) |
| 404 | Real 404 with branded page, `noindex` |
| Internal links | 14 unique, **0 broken** |
| Static assets | 17 chunks referenced, **0 non-200** |
| Console errors / exceptions | **0** across home, services, church-av, contact, work at both viewports |
| Failed requests | 0 |
| Horizontal overflow (390 px) | none |
| Compression | Brotli — 46.8 KB HTML → **8.9 KB** on the wire |
| TTFB / load | 120–250 ms responses; FCP 68–104 ms |

### SEO and sharing

| Check | Result |
|---|---|
| `robots.txt` | `Allow: /`, `Host:` and sitemap both on `www` |
| `sitemap.xml` | **9 URLs**, all `www`, zero `vercel.app` |
| Canonical tags | **added this sprint** — absolute self-referencing on all 9 pages |
| `og:title` / `og:image` / dims / `twitter:card` | present; image is absolute, **1200×630 verified** |
| `og:url` | **absent** — deferred (§5) |
| JSON-LD Organization | `url: https://www.impactaudiomedia.com` ✓ |

### Email

| Check | Result |
|---|---|
| MX | `1 smtp.google.com` ✓ |
| SPF | `v=spf1 include:_spf.google.com ~all` ✓ |
| DKIM (`google._domainkey`) | present, full RSA key ✓ |
| `hello@` / `zack@` accept mail | `250 2.1.5 OK` ✓ |
| **DMARC** | **absent** — see §4 |

### Contact form

| Test | Result |
|---|---|
| Valid submission | `200 {"success":true}` |
| Missing fields | `400` with a helpful message |
| Honeypot filled | `200` silently (by design) |
| Malformed JSON | **`400`** (was `500` — fixed) |
| Bad email (`a@`) | **`400`** (added) |
| 25 KB payload | **`413`** (added) |
| CRLF in name | sanitised (added) |
| 5 rapid submissions | all `200` — **no rate limiting** (§5) |

**Two test inquiries were submitted and clearly labelled** ("AUDIT TEST — please ignore", "AUDIT TEST 2"). Search `hello@` for `New Inquiry: consultation — AUDIT TEST`. If both arrived, lead delivery works; if neither did, the sending domain is unverified.

---

## 4 · Defects corrected

### This sprint (post-launch)

| # | Defect | Fix | Commit |
|---|---|---|---|
| 1 | Homepage `<title>`/description still described the pre-launch services ("AV system design, church technical training") | Rewritten to the live division names, region included | `6868606` |
| 2 | Malformed JSON returned **500** | Now `400` with a client-facing message | `6868606` |
| 3 | **No canonical tag anywhere**; `.vercel.app` alias served identical HTML at 200 | Self-referencing absolute canonicals on all 9 pages | `0b1d31f` |
| 4 | Form accepted `email:"a@"`, 200 KB bodies, and CRLF in single-line fields | Email regex, 20 KB cap → `413`, CRLF stripped, details capped at 5 KB | `0b1d31f` |
| 5 | `/work` advertised inexperience — *"this page grows with the company rather than ahead of it"* — which AGENTS.md forbids in client-facing copy | Rewritten: "Each entry shows the scope we were given, what we delivered, and what the client received." | `0b1d31f` |
| 6 | Sitemap omitted `/privacy`; `lastmod` hardcoded to 2026-10-07 | `/privacy` added; lastmod corrected | `0b1d31f` |

All verified against production after deploy.

### Earlier V1.1 sprint (already live)

Nav `&dtrif;` entity · 40+ emoji icons → SVG set · unapproved public pricing (`$1,250–$5,500`) → consultation language · unverifiable testimonial removed · lead recipient moved off a personal Gmail · `robots`/`sitemap` pointing at a third party's domain.

---

## 5 · Remaining limitations and risks

**Blocking commercial promotion**

1. **DMARC absent.** Anyone can spoof the domain. Add `v=DMARC1; p=none; rua=mailto:hello@impactaudiomedia.com` now, then move to `quarantine` after a week of reports.
2. **Lead delivery requires configuration — now fails loudly.** As of §10 the form no longer reports false success: with `RESEND_API_KEY`/`CONTACT_FROM_EMAIL` unset it returns **503 `misconfigured`** and the client shows a prefilled mailto fallback. Set the three env vars against a Resend-verified subdomain, then confirm one real inquiry lands at `hello@`.
3. ~~No rate limiting.~~ **Implemented and verified in §10** — 5 per 10 min, `429` with `Retry-After`, plus origin allowlist, content-type check and a 20 KB cap. The limiter is **per-instance** until `KV_REST_API_URL`/`KV_REST_API_TOKEN` are configured; cross-instance limiting needs that shared store (free tier, 2 env vars, no package).

**Non-blocking, for the January revision**

4. `og:url` absent; no CSP; no `Permissions-Policy`; HSTS lacks `includeSubDomains`/`preload`.
5. `/privacy` is `noindex`-free but was outside the sitemap until today; 404 emits two `robots` meta tags; `access-control-allow-origin: *` on HTML.
6. **One photograph, one project, sitewide.** Every page except `/` and `/work` has zero images. This is the single biggest credibility gap.
7. ~~`hello@` vs `Zack@`~~ — **decided 24 Dec:** `hello@impactaudiomedia.com` is the public inquiry address; `zack@impactaudiomedia.com` is direct Managing Partner correspondence; automated mail sends as `website@notify.impactaudiomedia.com`. Still to confirm: whether `hello@` is a user, alias or group, and that one person is accountable for reading it daily.
8. Mobile tap targets: several footer and menu items are 18–24 px tall, under the WCAG 2.2 24×24 minimum.
9. The Squarespace "Coming Soon" site is still published at `198.185.159.144`. Inert now, but a DNS revert would put it in front of clients — unpublish it.
10. **Stale local DNS** will make your own browser show the old Squarespace page. Flush before judging the launch.

---

## 6 · Screenshots

`website/_launch-audit/production/` — captured from production at true device metrics:

- `desktop-home.png`, `desktop-church.png` (1440×900)
- `mobile-home.png`, `mobile-church.png`, `mobile-church-ministrycare.png` (390×844, mobile emulation, hamburger verified, no clipping)

`before/` and `after/` retain the pre-launch comparison set. The earlier `*-m.png` captures in those folders were **deleted** — headless Chrome laid them out at desktop width and captured a 390 px crop, which misrepresented the mobile layout. The `production/` set is the accurate one.

---

## 7 · Managing Partner approval items

1. **Add the DMARC record** (DNS, 2 minutes) — highest-value action in this report.
2. **Verify the Resend sending domain**, set the three env vars, and confirm both audit test emails arrived at `hello@`.
3. **Confirm which inbox is authoritative** — `hello@` or `Zack@` — and that the other auto-forwards.
4. **Confirm the Generations event happened** and that IAM holds a photo/media release before `/work` is promoted. AGENTS.md still lists it as unconfirmed.
5. **Decide on `/work`**: keep the single case study public, or hold it until two or three are documented.
6. **Unpublish the Squarespace placeholder** so a DNS revert can never surface it.
7. **Territory Director titles** — Williadji and Phaedra still carry functional roles on `/about`; the North/South mapping is unverified.

---

## 8 · V1.2 backlog (review: 24 January 2027)

**Scope guard (24 Dec):** website development is paused. The items below are *not* scheduled for the 27 Dec – 5 Jan window — that window belongs to the Marketing & Business Integration workstream (`03 - Operations/Marketing & Business Integration — 2026-12-27 to 2027-01-05.md`), which is measurement and inbox ownership, not website features. Nothing below starts before 24 January without a new decision.

**Moved out of this backlog and into that workstream:** analytics/conversion tracking (was P1 #7), inquiry routing to the Sales Pipeline (P1 #6), and all SEO-discoverability work (P2 #11).

**Delivered 25 December 2026:** analytics/conversion tracking (P1 #7) is implemented and
verified — see `ANALYTICS-V1.1.md`. Still open from that group: durable submission
storage (P1 #4) and pipeline routing of form submissions (P1 #6).

**P0 — credibility (highest return)**
1. Photograph two or three real engagements; replace the single reused image.
2. Expand `/work` to three case studies with context → challenge → contribution → services → verified outcome.
3. Collect two written testimonials with named attribution and a media release.

**P1 — conversion and operations**
4. Rate limiting + bot protection on the contact form; persist submissions durably (even a simple table or Airtable row) so a failed email is not a lost lead.
5. `/ministry-care` page once the first two churches are live; link the pastor PDF from the church page.
6. Inquiry routing: form → Sales Pipeline row with a follow-up date (no CRM build).
7. ~~Analytics and conversion tracking (form submit, CTA clicks)~~ — **done 25 Dec 2026**; remaining follow-ups are the GA4 property toggles and a GA4↔Search Console link (`ANALYTICS-V1.1.md` §6).

**P2 — technical polish**
8. `og:url` on every page; CSP; `Permissions-Policy`; HSTS `includeSubDomains`.
9. `noindex` on non-production hosts as a belt-and-braces measure alongside canonicals.
10. Fix duplicate `robots` metas on 404; raise mobile tap targets to 24 px.
11. Local SEO: Google Business Profile, NAP consistency, service-area copy per division.

**Collect during January so the revision has material:** approved photography with consent notes, two testimonials, one written outcome per project, the North/South territory structure, and confirmed insurance status (only publish once bound).

---

## 8a · Measurement sprint (25 December 2026)

Full evidence in **`ANALYTICS-V1.1.md`**. Summary:

| Workstream | State |
|---|---|
| GA4 `G-2D87VN5GLL` | **Collecting** — production hit accepted by Google (`204`); one `page_view` per route. Direct gtag install — GTM `GTM-P92CZKQH` intentionally unused |
| Vercel Web Analytics | Installed and gated to production hosts — **provably not collecting yet**: production issues zero `/_vercel/insights/*` requests until the dashboard toggle is on |
| Vercel Speed Insights | Installed, same gate, same toggle; free tier, no add-on purchased |
| Search Console | **Verified** — 9/9 sitemap URLs, canonicals and robots.txt confirmed live (no change needed) |
| Privacy policy | Rewritten to match the deployed tools |
| Contact form | **Delivery verified end to end** — `inq_970dd319dd` archived in the IAM General Inquiries Google Group and received in Gmail; reply-to proven both ways. See §14 |
| Lead measurement | `generate_lead` fires only on provider acceptance; honeypot and failures excluded and tested |

Account toggles that must be done or the numbers will be wrong: GA4 enhanced
measurement "history changes" **off**, "outbound clicks" **off**, retention **14 months**,
Vercel Analytics and Speed Insights **enabled** in the dashboard.

---

## 9 · Deployment record

| | |
|---|---|
| Repo | `github.com/zodzod11/IAM-Website` |
| Branch | `main` |
| HEAD | `05bf39f` (docs) / `4b57889` (form remediation) |
| Production | `https://www.impactaudiomedia.com` (`main` deploys production) |
| Preview alias | `iam-website-ten.vercel.app` (still resolves; canonicals consolidate it) |
| Rollback | `git revert` of the commits above; each is isolated |

**Security patch — 25 December 2026.** `next` 16.4.0 → **16.4.6** (and
`eslint-config-next` to match) closes every advisory in `next`, including one
unauthenticated RCE in the Image Optimization API that was reachable in production:
`/_next/image` answers 200 on the live site and the SVG rejection forming the only
control has its own bypass below 16.4.5. Verified after the bump — 9/9 pages 200,
`/robots.txt` and `/sitemap.xml` 200, the `/_not-found` page prerendered at 404, the
`/api/contact` status matrix unchanged (400/403/413/415/429/503 all still correct),
image optimisation still working (a 232 KB source served as a 1,087-byte variant, WebP
negotiation intact, SVG still refused with 400, external URLs still refused before any
outbound fetch), one `page_view` per route, `generate_lead` 1/0 across delivered/502.
No application code changed.

**Correction to the earlier record:** the build's `SecurityFatalError` and the "retry"
that followed were the *unpatched-version warning*, not a permanent build gate. On
16.4.6 the build is clean on the first attempt. Remaining `pnpm audit` findings
(`cross-spawn`, `zod`, `minimatch`, `semver`) are confined to the ESLint dev tree and do
not reach the runtime; they are queued for the January dependency pass.

**Push note:** the HTTPS credential in Keychain is read-only (403). Pushes go over SSH. Fix with `git remote set-url origin git@github.com:zodzod11/IAM-Website.git`.


---

## 10 · Remediation — 24 December 2026

Scope: AMBER → GREEN. No redesign; four code areas plus documentation.

### Agents used

| Capability | Agent | What it produced |
|---|---|---|
| Infrastructure / email auth | **oracle** | Full DNS + DMARC instruction sheet: exact record types for the Resend subdomain, the `sp=` inheritance trap, and evidence-gated quarantine→reject thresholds that replace the time-based advice previously in §5 |
| Development | **fixer** | Status-code matrix, redacted-logging design, `reply_to` field confirmation, `formatSubmission` PII leak, missing fetch timeout, origin check, and the honest verdict that **no stateless scheme rate-limits across serverless instances** |
| Business operations | **analyst** | Inquiry ownership (first-touch founder; Zack until then), two-business-day commitment, paste-ready Sales Pipeline row, and the four register/OS entries |
| Independent QA | **tester** | Run aborted by the harness; the matrix below was executed directly by the orchestrator instead |

The nine project-local agents in `.pi/agents/` are read-only (`read, grep, find, ls, bash`), so all code changes were made by the orchestrator. The four live agents above supplied the designs and reviews.

### Changes implemented

| Area | Change |
|---|---|
| **Truthful status** | `success` is now only `{ok:true, code:"delivered"}` when Resend returns 2xx. Misconfiguration → **503**, provider 4xx → **502**, provider 429/5xx → **503**, timeout → **504**, validation → **400**, oversize → **413**, wrong content type → **415**, cross-origin → **403**, rate limit → **429**. Every failure carries `ref` and a mailto instruction. |
| **`reply_to`** | Resend payload now sets `reply_to: [customer]` — replying in the inbox reaches the customer, not the sending subdomain (which has no mailbox). |
| **PII** | `formatSubmission()` no longer logs. One redacted JSON line per submission: `ref`, `projectType`, `emailDomain`, `detailsChars`, `outcome`, `providerStatus`, `providerName`. Name/message/local-part never logged. Resend's `message` field (which echoes addresses) is never logged. |
| **Correlation id** | `inq_` + 10 hex, generated before any branch, present in logs, the email subject (`[inq_x] New inquiry: …`), the email body, and the HTTP response. |
| **Abuse protection** | Shared fixed-window limiter (5 / 10 min) via any Redis-compatible REST store — **no package**, 2 env vars. Falls back to a per-instance window, logged as `degraded:"no_shared_store"`, fail-open so a store outage cannot close the lead pipeline. Order: origin → content-type → declared size → limit → parse → honeypot → validate → send. |
| **Hardening** | 20 KB cap (header + body), 5 s provider timeout with one retry on 429/5xx only, `maxDuration = 15`, project-type enum, attendance/date validation, control-character stripping, `Cache-Control: no-store` on every response. |
| **Client** | Failure banner is `role="alert"` and renders a **prefilled mailto** (subject + all fields + reference) so a failed send never loses the inquiry; double-submit guard; tolerant of non-JSON platform errors; success copy now says "usually within two business days". |
| **Hygiene** | Deleted tracked stray file `src/app/robots 2.ts`; `.env.example` documents all five variables. |

Commits: `4b57889` (route + client), plus docs.

### Verified against production

| Test | Result |
|---|---|
| Valid submission | `503 {"ok":false,"code":"misconfigured","ref":"inq_…"}` — **no false success** |
| Missing fields / bad email | `400` + `fields` map |
| Malformed JSON | `400 invalid_payload` |
| Honeypot filled | `200 {"ok":true,"code":"accepted"}` — opaque to bots, distinct from `delivered` |
| 7 rapid submissions | `503×5` then **`429` ×2**, `Retry-After: 599` |
| >20 KB body | `413` |
| `Content-Type: text/plain` | `415` |
| `Origin: https://evil.example` | `403` |
| Client bundle scan (7 chunks) | zero references to `resend`, `re_`, `RESEND_API_KEY`, `KV_REST_API`, `CONTACT_FROM_EMAIL` |

### Account actions required from Zack

1. **Verify `notify.impactaudiomedia.com` in Resend** — add the TXT/MX records from the Resend dashboard (copy verbatim; do not retype the DKIM key). Leave root MX, root SPF and `google._domainkey` untouched.
2. **Set Vercel env vars** (production): `RESEND_API_KEY`, `CONTACT_FROM_EMAIL=IAM Website <website@notify.impactaudiomedia.com>`, `CONTACT_TO_EMAIL=hello@impactaudiomedia.com`.
3. **Optional, free, 2 minutes:** create an Upstash Redis database and set `KV_REST_API_URL` + `KV_REST_API_TOKEN`. This is what makes the limiter cross-instance.
4. **Publish DMARC at `p=none`** (`_dmarc` TXT, `rua=mailto:dmarc-reports@…`, `adkim=r; aspf=r`). Ramp on evidence per the oracle sheet, not on a calendar.
5. **Confirm delivery**: after (1)+(2), submit one inquiry and check `hello@` — subject `[inq_…] New inquiry: …`.

**Until (1) and (2) are done the form is visibly unavailable and every submission is refused.** That is the intended, honest state: the alternative was silently discarding leads. The mailto fallback keeps conversions possible in the interim.


---

## 11 · Status reconciliation (24 December 2026)

Several findings in this report were written before remediation and are now out of date. Where they conflict with §10, **§10 wins**. Every claim below is in exactly one bucket.

### Implemented and verified in production

| Claim | Evidence |
|---|---|
| Contact route reports truthful status | Valid submission → `503 misconfigured`; 7 rapid posts → `5 × 503` then `2 × 429`, `Retry-After: 599`; malformed → `400`; 25 KB → `413`; `text/plain` → `415`; `evil.example` origin → `403` |
| Abuse protection | Shared-store-capable limiter (per-instance fallback), honeypot, origin allowlist, 20 KB cap, control-character stripping |
| No false success path | Success is only returned when Resend returns 2xx; every other branch returns a non-2xx code and a mailto instruction |
| Credentials not exposed to the browser | 7 client chunks scanned: zero references to `resend`, `re_`, `RESEND_API_KEY`, `KV_REST_API`, `CONTACT_FROM_EMAIL` |
| Site, TLS, redirects, routes | 13/13 routes 200; apex 308 preserving path and query; Let's Encrypt valid to 25 Mar 2027; 0 console errors at 1440×900 and 390×844 |
| Canonicals, sitemap, robots | Self-referencing canonicals on all 9 pages; 9-URL sitemap on `www`; robots on `www` |
| PII removed from logs | Redacted JSON line only: `ref`, `projectType`, `emailDomain`, `detailsChars`, outcome |

### Implemented, not yet verifiable

| Claim | Why it is not verified |
|---|---|
| Email delivery to `hello@` | No message has reached an IAM business inbox. **This report does not claim delivery.** It stays open until one identified inquiry is seen in `hello@`. |
| `reply_to` reaching the customer | Coded and sent, but only observable on a delivered message |
| Cross-instance rate limiting | The shared-store path exists; without `KV_REST_API_*` configured the limiter is per-instance |

### Pending account configuration (Zack)

1. Verify `notify.impactaudiomedia.com` in Resend, then set `RESEND_API_KEY`, `CONTACT_FROM_EMAIL`, `CONTACT_TO_EMAIL`.
2. Send one identified inquiry and confirm it in `hello@`.
3. Publish DMARC at `p=none` (`rua` to a dedicated address, `adkim=r; aspf=r`) and create that mailbox.
4. Optional and free: Upstash Redis for cross-instance limiting.
5. Confirm whether `hello@` is a user, alias or group.
6. Name the person accountable for reading `hello@` daily.

### Deferred

- **27 Dec – 5 Jan:** Marketing & Business Integration (GA4, Search Console, Business Profile, Vercel analytics evaluation, conversion tracking, Workspace distribution, shared routing, future pipeline integration). See the workstream document.
- **24 Jan 2027 (V1.2):** photography, case studies, testimonials, `/ministry-care` page, `og:url`, CSP, tap targets, local SEO, duplicate 404 metas.
- **Blocked on verification:** the Generations case study stays unpublished-in-substance until the project details and media permissions are confirmed.
- **Explicitly not scheduled:** any redesign, paid subscription, CRM, booking system or new feature without Managing Partner approval.

### Corrections to earlier sections

- §5.3 "no rate limiting" → **superseded** by §10.
- §5.7 "hello@ vs Zack@ undecided" → **decided** (§11 pending list, item 5 remains).
- §7 items 3 (`hello@`/`Zack@`), 5 (`/work`), 6 (Squarespace placeholder) → 3 decided, 5 deferred to V1.2, 6 still open.
- §8 previously mixed website and measurement work → now split (§8 note).

---

## 12 · Scope decision and roadmap

**Decision (24 December 2026):** limit the initial launch to essential commercial readiness and pause noncritical website development.

**Essential readiness — complete.** The site is deployed, accurate, honest about failure, and protected against basic abuse. What remains is not code.

**Paused:** all website feature work, content expansion, photography and design.

| Window | Workstream | Definition of done |
|---|---|---|
| **27 Dec – 5 Jan** | Marketing & Business Integration | One real inquiry delivered end-to-end and visible in measurement; DMARC at `p=none`; inbox ownership named and exercised |
| **24 Jan 2027** | V1.2 website review | Credibility work: real photography, three case studies, two testimonials, `/ministry-care`; technical polish from §8 |

The two slate **separately**. Nothing in the January list starts before 24 January; nothing in the December window changes the website's design or copy.

**Register and Founder OS updates for this decision** are queued as paste-ready rows rather than written into the workbooks — reason in §13.

---

## 13 · Register and Founder OS updates (paste-ready)

Both workbooks were inspected and left **byte-identical**. Two blockers made automated editing unsafe:

- **Readiness Register, tab 05:** the queue table ends at row 13 and a merged "Publication Procedure" legend begins at row 16. `insert_rows` moves the content but **not** the merged ranges, which would corrupt the legend; writing into row 16 would land inside a merged block. The register's own rule is that tab 02 changes only through the queue, so queueing is the correct path — but it has to be pasted.
- **Founder OS:** an openpyxl round-trip rewrites both charts and drops **8 of 10 conditional-format rules** on `Decisions`, plus threaded-comment author data (`xl/persons/person.xml`). Editing it would damage the workbook the decision is supposed to protect.

Backups: `03 - Operations/_backups/2026-12-24/`.

### Tab 05 — append three rows at row 14

| Update ID | System ID | Date | Existing value | Proposed value | Disposition |
|---|---|---|---|---|---|
| `UPD-20261224-001` | IAM-SYS-060 | 2026-12-24 | Operational `Not Implemented`; maturity 2; blocker `Awaiting Evidence` | Operational `Implemented — Tested`; maturity 3; blocker `At Risk`. Live on www.impactaudiomedia.com (apex 308), 13/13 routes 200, TLS valid, canonicals on 9 pages, sitemap 9 URLs, 0 console errors. Inquiry path implemented, delivery unverified | Pending |
| `UPD-20261224-002` | IAM-SYS-063 | 2026-12-24 | `Not Implemented`; approval `Not Approved`; maturity 1; returned success regardless of delivery | `Partially Implemented`; approval `Approved — Working`; maturity 2. Truthful status codes, `reply_to`, redacted logs, correlation id, limiter, mailto fallback. **Delivery not verified** — no message has reached a business inbox | Pending |
| `UPD-20261224-003` | IAM-SYS-064 | 2026-12-24 | No DMARC; public address undecided | Addresses fixed: `hello@` public inquiries, `zack@` direct MP, `website@notify.impactaudiomedia.com` automated. Open: DMARC absent; `notify` unverified; `hello@` user/alias/group unconfirmed. Blocker stays `At Risk` | Pending |

Approval required: **Yes — Managing Partner.** Reasons: record accuracy; no commercial or client-facing terms change.

### Founder OS — `Actions`

| Action | Owner | Due | Detail |
|---|---|---|---|
| Verify Resend subdomain and set the three Vercel env vars | Zack | 2027-01-02 | Then send one identified inquiry and confirm it in `hello@` |
| Publish DMARC at `p=none` | Zack | 2027-01-05 | `rua` to a dedicated address; create that mailbox first |
| Run the Marketing & Business Integration workstream | Zack | 2027-01-05 | Per the workstream document; measurement + inbox ownership only |
| Name the daily reader of `hello@` and the Saturday cover | Zack | 2026-12-31 | Required before any promotion |

### Founder OS — `Decisions`

> **D-2026-0xx · 24 Dec 2026 · Website launch scope**
> Essential commercial readiness complete; noncritical website development paused. Marketing & Business Integration runs 27 Dec – 5 Jan. V1.2 website review remains 24 January 2027. Public inquiry address is `hello@`; `zack@` is direct MP correspondence; automated mail sends as `website@notify.impactaudiomedia.com`. Inquiry delivery is **not** verified until a message reaches an IAM business inbox. Owner: Zack. Review: 5 Jan 2027.

### Founder OS — `Scorecard`

`New Leads` should read **0 verified** until the first real inquiry is seen. Do not enter audit test submissions.

---

## 14 · Launch closeout — 25 December 2026

The website is **launch-closed**. This section is the final state; `ANALYTICS-V1.1.md` is
the evidence annex. No redesign is authorised or scheduled. The V1.2 review on
**24 January 2027** stands (§8), and its measurement plan is preserved in
`ANALYTICS-V1.1.md` §9.

### What closed today

| Item | Evidence |
|---|---|
| Inquiry delivery, end to end | `inq_970dd319dd` accepted by Resend, archived in the **IAM General Inquiries** Google Group, received in Zack's Gmail |
| Customer reply-to | a reply from `zack@impactaudiomedia.com` reached the external test account |
| GA4 collection | Realtime showed `generate_lead`; a production hit was accepted by Google (`204`); one `page_view` per route |
| Lead counting is truthful | honeypot and all failure paths excluded, independently tested |
| Privacy disclosure | policy matches the deployed tools, cookies, retention and no-sale position |
| Search Console | domain verified, 9/9 sitemap URLs, canonicals and robots.txt live |
| Contact-surface accessibility | 0 text nodes below 4.5:1 in idle, success and error states; invisible `text-base` bug removed |
| Delivery semantics | `code:"delivered"` is **provider acceptance**; inbox receipt is now separately proven for one message |

### What is now the real blocker (not the website)

1. **No durable inquiry store.** A submission that fails at the provider leaves no record
   anywhere — the only trace is ephemeral Vercel stdout. Requirements are in
   `ANALYTICS-V1.1.md` §13. This is the highest-value V1.2 item and it is small.
2. **No named daily reader of the inquiry inbox.** Delivery is proven; ownership is not.
   Two business days is a published promise that needs a person behind it.
3. **Insurance / COI unbound.** The site can now collect a real paid inquiry; the booking
   cannot close without a certificate (AGENTS.md §7 marks this urgent before paid work).
4. **Palette decision.** 72 text nodes across 7 pages remain below 4.5:1, all resolving to
   one choice: the final accent, and whether primary buttons carry white or dark text.
   The accent is still the placeholder `#c8963e`.

None of these is a reason to reopen website development before 24 January.

### Deliberately not done

Website redesign, new service pages, CRM, Google Business Profile, Microsoft Clarity,
advertising, paid analytics tiers, and the durable store itself — all unchanged in the
V1.2 backlog or deferred by instruction.

### Test traffic

The 25 December submissions and page views are test traffic, not commercial leads. Both
`generate_lead` events predate the first real inquiry and are excluded from the January
funnel by rule. `New Leads` on the Scorecard remains **0 verified** until a non-test
inquiry is confirmed in the archive.
