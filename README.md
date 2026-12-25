# Impact - Audio & Media — Website

Official website for **Impact - Audio & Media** (IAM), a live-event production,
AV systems, and technical training company serving New England.

## Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS v4 |
| Package Manager | pnpm |
| Form Backend | Next.js API Route + Resend |
| Deployment | Vercel — **live** |
| Production URL | https://www.impactaudiomedia.com (apex 308 → www) |
| DNS | Squarespace (`nsc1–4.squarespacedns.com`) |
| Email | Google Workspace — MX/SPF/DKIM must not be disturbed by DNS changes |
| Repo | github.com/zodzod11/IAM-Website (`main` deploys production) |

## Quick Start

```bash
pnpm install
pnpm dev
```

Then open **http://localhost:3000**.

## Project Structure

```
src/
├── app/              ← Next.js App Router pages
│   ├── api/contact/  ← Form submission endpoint
│   ├── services/     ← Service division pages
│   ├── work/         ← Portfolio
│   ├── about/        ← About IAM
│   └── contact/      ← Contact form
├── components/
│   ├── layout/       ← Navbar, Footer
│   ├── sections/     ← Hero, ServiceCards, WhyIAM, FeaturedWork, CTA, etc.
│   ├── ui/           ← Button, Card, SectionHeading
│   └── forms/        ← ContactForm (client-side submission)
├── content/          ← Structured data (services, projects)
└── globals.css       ← Tailwind v4 theme + brand variables
```

## Environment Variables

Create a `.env` file in the project root:

```
RESEND_API_KEY=re_xxxxxxxxxxxx
```

Get one at [resend.com](https://resend.com) (free tier available).

## Pages

| Route | Content |
|---|---|
| `/` | Homepage — hero, service cards, differentiators, featured work, CTA |
| `/services` | Services overview — 3 divisions with links |
| `/services/events` | Event Production — features, audience, process, pricing |
| `/services/systems` | AV Systems — features, audience, process, pricing |
| `/services/church-av` | Church AV Training — features, audience, process, pricing |
| `/work` | Portfolio — project gallery |
| `/about` | About IAM — story, values, team |
| `/contact` | Contact form with inline validation and submission |

## Brand Colors

Defined in `src/app/globals.css` via CSS custom properties. Currently using
placeholder accent (#c8963e) until the final IAM brand palette is approved.

## Deploy

```bash
# Push to GitHub, then deploy with Vercel:
pnpm dlx vercel
```

## Measurement

Two systems, deliberately narrow. Full evidence and rationale:
`_launch-audit/ANALYTICS-V1.1.md`.

| System | Role | Notes |
|---|---|---|
| Google Analytics 4 (`G-2D87VN5GLL`) | **Primary commercial measurement** | Loaded directly from `src/components/analytics/GoogleAnalytics.tsx`. No GTM — container `GTM-P92CZKQH` is unused on purpose; running both double-counts page views. |
| Vercel Web Analytics + Speed Insights | Traffic and performance only | Gated to production hostnames; no custom events, so nothing is counted twice. **Their dashboard toggles are still off** — production issues no `/_vercel/*` request until enabled. |

Rules the code enforces:

- **One `page_view` per route.** `send_page_view: false` plus an explicit event; GA4's
  enhanced-measurement "history changes" setting must stay **off**.
- **`generate_lead` fires only when `/api/contact` returns `code: "delivered"`.**
  Honeypot (`code: "accepted"`), validation failures, provider rejections and network
  errors never count as leads.
- **No PII leaves the browser.** `src/lib/analytics.ts` drops any parameter not on an
  explicit allowlist and any string containing `@`. Page URLs are stripped of query
  strings.
- **Preview and localhost send nothing.** `analyticsAllowed()` requires a production
  hostname; `NEXT_PUBLIC_GA_DEBUG=true` is a local-verification override for GA4 only.

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | Canonical origin; must be `https://www.impactaudiomedia.com` in production |
| `NEXT_PUBLIC_GA_DEBUG` | `true` opens the GA gate on localhost for QA. Never set in Vercel Production |

## Contact form configuration

The contact form posts to `/api/contact` and sends via Resend. It **fails honestly**: if configuration is missing it returns `503 misconfigured` rather than reporting a false success.

| Variable | Purpose |
|---|---|
| `RESEND_API_KEY` | Resend API key (required in production) |
| `CONTACT_FROM_EMAIL` | Verified sender, e.g. `IAM Website <website@notify.impactaudiomedia.com>` (required in production) |
| `CONTACT_TO_EMAIL` | Inquiry inbox — defaults to `hello@impactaudiomedia.com` |
| `KV_REST_API_URL` / `KV_REST_API_TOKEN` | Optional Redis-compatible store for cross-instance rate limiting (Upstash free tier). Without it the limiter is per-instance. |
| `NEXT_PUBLIC_SITE_URL` | Canonical origin for sitemap, robots, structured data |

Inquiry routing: `hello@` is the public inquiry address; `zack@` is direct Managing Partner correspondence; automated mail is sent as `website@notify.impactaudiomedia.com`.
