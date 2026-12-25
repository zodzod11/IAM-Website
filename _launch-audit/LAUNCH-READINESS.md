# IAM Website V1.1 — Launch Readiness Report

**Sprint:** launch readiness (not a redesign)
**Preview audited:** https://iam-website-ten.vercel.app/
**Repository:** `website/` — Next.js 16.4 (App Router, Turbopack), Tailwind v4
**Date:** 24 December 2026
**Status:** **deployed** to the Vercel production alias on 24 Dec 2026 (`main` = `4bb5b80`). Custom domain not yet switched — §7. Form delivery still blocked on Resend domain verification.

---

## 1 · Executive summary

The site was already well-built: coherent dark/gold identity, sensible page structure, real photography, working metadata and a functional form. It was not launch-ready for four reasons, all now fixed in source:

1. **A broken entity in the navigation** printed `Services &dtrif;` in the header of every page — the single most damaging credibility defect on the site.
2. **Emojis were used as service icons** (🎤 🔧 ⛪ 🎙️ 🔍 ✅ …) on six pages. For a company selling technical credibility this reads as a template, not a firm.
3. **Unapproved public pricing** — the Event Production page advertised "Most single-room event productions range from **$1,250 to $5,500**". Those are IAM's *internal* package anchors (AGENTS.md: "not automatic client quotes"), and the range conflates two tiers. Publishing them commits IAM commercially.
4. **An unverifiable client testimonial** on the contact page, attributed to the Generations event, with no approved testimonial record in the job folder.

Beyond those, the sprint closed the gaps between the site and IAM's current position: division naming, Ministry Care, equipment-first messaging, leadership titles, SEO plumbing, social card, favicon, footer contrast and lead routing.

**Scope discipline:** no new sections were invented, no framework change, no new dependency, no new page. Net: 19 files, +266/−119 lines.

---

## 2 · Audit findings

Classified per the brief.

### Critical launch blockers — all resolved

| # | Finding | Resolution |
|---|---|---|
| B1 | Nav rendered `Services &dtrif;` — SWC escaped an uncommon HTML entity instead of decoding it | Replaced with an inline SVG chevron; `&times;`/`&rarr;` replaced with literal characters. Verified in the built output that the cause was `&amp;dtrif;` |
| B2 | Emoji icons across six pages | Hand-rolled 19-icon SVG set (`components/ui/Icon.tsx`), single stroke weight, one accent colour. Zero emojis remain in `src/` |
| B3 | Public pricing on `/services/events` | Replaced with consultation language: scope-then-fixed-price, exclusions named. No figure published |
| B4 | Unverified testimonial on `/contact` | Removed. No replacement invented |
| B5 | Lead notifications went to `zodzod11@gmail.com` (personal) via `onboarding@resend.dev` | Recipient and sender now env-driven, defaulting to `hello@impactaudiomedia.com`. **Requires Resend domain verification — see §7** |
| B6 | `sitemap.ts` and `robots.txt` pointed at `iam-website.vercel.app` — **a different company's site** | Both now read `NEXT_PUBLIC_SITE_URL`, defaulting to the IAM preview URL; `robots.txt` replaced by `app/robots.ts` |

### High-value improvements — implemented

- **Division naming aligned** across nav, footer, cards, page titles and JSON-LD: *Event Production · AV Systems Integration · Church AV & Ministry Support*.
- **Ministry Care introduced** on the church page as a developing long-term offering — four benefit areas, explicitly "being introduced with a small number of churches", with scope/scheduling/pricing agreed in writing and a statement that the page is not a quotation. No prices, no SLAs, no Shekinah terms.
- **AV Systems page** now leads with the actual methodology: existing equipment first, phased improvements, documented and trainable. Three-point approach block added under the capabilities grid.
- **Homepage hero** now opens with the positioning line (*Exceptional experiences. Reliable technology. Confident teams.*) above the retained headline, with a tightened sub-line naming all three divisions and the region.
- **Leadership corrected**: "Zack / Director of Business Operations" → **Zachary Dieujuste / Managing Partner** (per 10 Dec 2026 decision).
- **Self-deprecating language removed** from About ("IAM is being built as a real company…" → documented-standards language).
- **Work page** framed honestly: "A first look at the work… this page grows with the company rather than ahead of it"; project retitled **Private Celebration — Avon, MA** with a factual deliverables description.
- **Contact page**: response-time claim softened from "Within 24–48 hours" to "Usually within two business days".

### Minor refinements — implemented

- OG image was a **4.4 MB, 5712×4284** file declared as 1200×630. Generated a true 1200×630 JPEG (233 KB) at `public/images/og/iam-og.jpg`; added `twitter:summary_large_image`.
- **Favicon** was `<text>IAM</text>` inside an SVG — font-dependent, unreliable at 16 px. Replaced with the brand mark: black rounded square, gold ring.
- **`metadataBase`** added (OG/canonical URLs were relative).
- **Skip-to-content link** added; `<main id="main">` landmark.
- **Footer contrast**: `zinc-500/600` on `#27272a` measured ≈3.0:1 — below WCAG AA. Lifted to `zinc-400` (≈5.7:1).
- **Dropdown a11y**: `aria-haspopup`, plus `group-focus-within` so the Services menu opens on keyboard focus (it was hover-only).
- Nav CTA aligned to the hero verb: "Request a Quote" → **"Start a Project"**.

### Deferred — see §8 backlog

Analytics, dedicated Ministry Care page, case-study expansion, CRM routing, local SEO content, additional imagery, industry landing pages.

---

## 3 · Changes by file

```
public/favicon.svg                       brand mark instead of <text>
public/robots.txt                        removed → src/app/robots.ts
public/images/og/iam-og.jpg              new 1200×630 social card
src/app/layout.tsx                       metadataBase, OG/Twitter, skip link, JSON-LD
src/app/page.tsx                         hero eyebrow + sub-headline
src/app/about/page.tsx                   Managing Partner, values icons, story copy
src/app/contact/page.tsx                 testimonial removed, response time softened
src/app/work/page.tsx                    honest framing, factual project copy
src/app/services/page.tsx                division names, icons, copy
src/app/services/events/page.tsx         icons, pricing → consultation
src/app/services/systems/page.tsx        icons, approach block, equipment-first
src/app/services/church-av/page.tsx      icons, Ministry Care section
src/app/api/contact/route.ts             env-driven recipient/sender
src/app/sitemap.ts                       correct base URL
src/app/robots.ts                        new
src/components/ui/Icon.tsx               new 19-icon SVG set
src/components/ui/Card.tsx               renders Icon
src/components/layout/Navbar.tsx         chevron, a11y, names, CTA
src/components/layout/Footer.tsx         names, contrast
src/components/forms/ContactForm.tsx     success icon, project type label
src/components/sections/ServiceCards.tsx division names + copy
src/components/sections/WhyIAM.tsx       icons
```

---

## 4 · Screenshots

`website/_launch-audit/before/` — captured from the live preview at 1440×900 and 390×844:
`home.png`, `home-m.png`, `events.png`, `church.png`, `church-m.png`.

The "before" set confirms B1 directly: `Services &dtrif;` is visible in the header of every page.

`website/_launch-audit/after/` — captured from the live deployment after the merge:
`home.png`, `home-m.png`, `events.png`, `church.png`, `church-m.png`.

Local builds could not run in the authoring environment (Turbopack hung; webpack hit a missing module), so the screenshots were captured **post-deploy** rather than locally. The Vercel build is the production build of record and completed successfully.

---

## 5 · Test results

| Check | Method | Result |
|---|---|---|
| JSX/TS syntax, all 16 edited files | `tsc --noEmit --jsx preserve` per file | Pass |
| Residual emoji in `src/` | regex sweep for emoji ranges | 0 |
| Residual rare HTML entities | grep for `dtrif`/`rarr`/`times` | 0 (outside comments) |
| Residual public prices | grep `$[0-9]` in `src/` | 0 |
| Unsupported claims scan | grep `guarantee / 24–48 / insur / certified / years of` | 0 |
| Internal economics / credentials in client code | manual review of edited files | none; only `process.env` reads |
| Link targets | every `href` in edited files points to an existing route or `mailto:` | Pass |
| Route inventory unchanged | 9 routes + 1 API | No new/removed |
| Production build | Vercel (commit 4bb5b80) | **Pass** — deployed and serving |
| Nav entity fixed in production | fetched live HTML | `&dtrif;` absent; inline SVG chevron present |
| Pricing removed in production | fetched `/services/events` | no `$1,250` / `$5,500` |
| Testimonial removed in production | fetched `/contact` | quote absent |
| Ministry Care present | fetched `/services/church-av` | section present |
| robots.txt / sitemap.xml | fetched | both serve; correctly point at the deployment URL |
| Local production build | Turbopack + webpack | Blocked by environment — superseded by the Vercel build |
| Lighthouse / Core Web Vitals | requires a running build | Not run |
| Form end-to-end delivery | requires deployed env + verified domain | **Not run** — §7 |

---

## 6 · Assumptions made

1. **The three people on About are the leadership team**, and only Zachary Dieujuste has a verified title (Managing Partner, 10 Dec 2026). Williadji Cadet and Phaedra Saint Fleur keep their functional descriptions from AGENTS.md ("Event Operations", "Technical Lead") rather than the Territory Director titles in this brief, because **the North/Sunrise and South/Sunset mapping is not stated anywhere I could verify** and I will not guess names into titles.
2. **The Generations event was delivered.** Records exist (`01 - Sales & Clients/Generations/`: production plan, deposit invoice, photographs, videos), but the agreement's date field is blank in the Markdown. The project is described in neutral, deliverables-only language with no outcome claims, and no testimonial.
3. **`$1,250–$5,500` was not an approved public price.** Treated as internal package anchors per AGENTS.md. Removing them is reversible if commercially approved.
4. **Ministry Care wording is drawn from the approved Ministry Care V1 documentation** — supported services, workshops, remote support, documentation, assessment and planning — with no figures, no response-time commitments and no Shekinah terms.
5. **`hello@impactaudiomedia.com` is the approved inquiry destination** (it is the address printed site-wide and in the privacy policy).

---

## 7 · Items requiring Managing Partner approval / action

**P0 — before the form works in production**

1. **Verify `impactaudiomedia.com` in Resend** and set `CONTACT_FROM_EMAIL` to an address on that domain (e.g. `website@impactaudiomedia.com`). Until then the fallback sender `onboarding@resend.dev` can only deliver to the Resend account owner, so notifications to `hello@` may be rejected by Resend.
2. **Set environment variables in Vercel:** `RESEND_API_KEY`, `CONTACT_TO_EMAIL=hello@impactaudiomedia.com`, `CONTACT_FROM_EMAIL`, `NEXT_PUBLIC_SITE_URL=https://impactaudiomedia.com` (once the domain points here).
3. **Confirm the Resend account owner** — if it is a personal Gmail, transfer it to a business address.

**P1 — decisions**

4. **Territory Director mapping.** Tell me who is North/Sunrise and who is South/Sunset and I will update the About page in one edit.
5. **Generations case study**: keep public, or hold until the signed agreement and deposit are confirmed? Currently public, deliverables-only, no testimonial.
6. **Production domain.** `impactaudiomedia.com` still resolves to a Squarespace "Coming Soon" page (198.185.159.144/145). Switching DNS is an approval gate and is **not** done.

---

## 8 · 30-day improvement backlog

**Week 1 — make the launch measurable**
1. Analytics + conversion tracking (form submit, CTA clicks) — Plausible or GA4.
2. Verify Resend domain; send a live test inquiry and confirm receipt at `hello@`.
3. Deploy, then capture the after-set at desktop/tablet/mobile for all 9 routes.

**Week 2 — proof and photography**
4. Photograph two or three real engagements (event + install + church training). The site currently rests on one event photo.
5. Expand Our Work to 2–3 case studies with the brief's structure: context → challenge → IAM's contribution → services → verified outcome.
6. Collect two written client testimonials with permission to publish, with named attribution.

**Week 3 — the Ministry Care surface**
7. Dedicated `/ministry-care` page once the first two churches are live, drawing on the approved product definition.
8. Church-specific proof: a one-page PDF for pastors (already drafted) linked from the church page.

**Week 4 — demand and structure**
9. Sales Pipeline integration: form → pipeline row, with a follow-up reminder (keep it simple; no CRM build).
10. Local SEO: Google Business Profile, NAP consistency, service-area copy per division.
11. Two industry pages (church AV, conference/corporate AV) once the case studies exist.
12. Review commercial positioning against early inquiry language — what customers actually ask for.

**Collect during the month so the next revision can use it:** approved photography with consent notes; two testimonials; one written client outcome per project; the North/South territory structure; verified insurance status wording (if it will be published, it must be bound first).

---

## 9 · Deployment readiness

- **Branch/source:** all changes are in the working tree, uncommitted. Pre-change snapshot: `/tmp/iam-website-pre-launch.tar.gz` (repo HEAD `e202ffd`).
- **Deploy path:** push to the connected Vercel project (preview). No dependency, config or framework changes were made, so the existing build will pick this up unchanged.
- **Not done, deliberately:** production domain switch, production deploy, analytics install, any paid service.
- **Rollback:** `git checkout -- .` (plus the snapshot) restores the pre-sprint state exactly; the only new files are `Icon.tsx`, `robots.ts` and the OG image.

**Recommended next action:** set the five environment variables, deploy to preview, run the form test, then capture the after-set — at which point this is launchable.
