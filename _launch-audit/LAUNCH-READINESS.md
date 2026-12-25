# IAM Website — Launch Report (V1.1)

**Post-launch verification · 24 December 2026**
**Production:** https://www.impactaudiomedia.com · apex 308 → www
**Classification: 🟠 AMBER (revised 24 Dec — see §10) — live and honest; blocked only on account configuration**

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
3. **No rate limiting.** Five rapid POSTs all returned 200. Now that the URL is public this is an inbox-flooding and Resend-quota vector. Needs per-IP limiting (Vercel WAF / Upstash / Turnstile).

**Non-blocking, for the January revision**

4. `og:url` absent; no CSP; no `Permissions-Policy`; HSTS lacks `includeSubDomains`/`preload`.
5. `/privacy` is `noindex`-free but was outside the sitemap until today; 404 emits two `robots` meta tags; `access-control-allow-origin: *` on HTML.
6. **One photograph, one project, sitewide.** Every page except `/` and `/work` has zero images. This is the single biggest credibility gap.
7. `hello@` vs `Zack@` — the site publishes `hello@`; AGENTS.md designates `Zack@` as client-facing. Both resolve; pick one and forward the other.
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

## 8 · January 2027 backlog (target review: 24 January 2027)

**P0 — credibility (highest return)**
1. Photograph two or three real engagements; replace the single reused image.
2. Expand `/work` to three case studies with context → challenge → contribution → services → verified outcome.
3. Collect two written testimonials with named attribution and a media release.

**P1 — conversion and operations**
4. Rate limiting + bot protection on the contact form; persist submissions durably (even a simple table or Airtable row) so a failed email is not a lost lead.
5. `/ministry-care` page once the first two churches are live; link the pastor PDF from the church page.
6. Inquiry routing: form → Sales Pipeline row with a follow-up date (no CRM build).
7. Analytics and conversion tracking (form submit, CTA clicks) — currently zero measurement.

**P2 — technical polish**
8. `og:url` on every page; CSP; `Permissions-Policy`; HSTS `includeSubDomains`.
9. `noindex` on non-production hosts as a belt-and-braces measure alongside canonicals.
10. Fix duplicate `robots` metas on 404; raise mobile tap targets to 24 px.
11. Local SEO: Google Business Profile, NAP consistency, service-area copy per division.

**Collect during January so the revision has material:** approved photography with consent notes, two testimonials, one written outcome per project, the North/South territory structure, and confirmed insurance status (only publish once bound).

---

## 9 · Deployment record

| | |
|---|---|
| Repo | `github.com/zodzod11/IAM-Website` |
| Branch | `main` |
| HEAD | `0b1d31f` |
| Preview alias | `iam-website-ten.vercel.app` (also serves the site — canonicals now consolidate it) |
| Rollback | `git revert` of the commits above; each is isolated |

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
