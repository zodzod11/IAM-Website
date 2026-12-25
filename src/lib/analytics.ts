/**
 * IAM measurement layer — GA4 only.
 *
 * Architecture decisions (see `_launch-audit/ANALYTICS-V1.1.md`):
 *   • One tag source: gtag.js loaded directly. The GTM container
 *     GTM-P92CZKQH is intentionally unused — running both would
 *     double-count every page view.
 *   • Page views are sent explicitly (`send_page_view: false` in the
 *     config) so nothing depends on GA4's "history change" enhanced
 *     measurement and there is exactly one source of page views.
 *   • Only controlled categorical parameters leave the browser. Names,
 *     email addresses, phone numbers, organizations, message text and
 *     prefilled mailto contents are never transmitted.
 */

export const GA_MEASUREMENT_ID = "G-2D87VN5GLL";

/** Ordered from most specific to least, so `/services/events` wins over `/services`. */
const PAGE_SLUGS: ReadonlyArray<readonly [string, string]> = [
  ["/services/church-av", "church_av"],
  ["/services/events", "events"],
  ["/services/systems", "systems"],
  ["/services", "services"],
  ["/work", "work"],
  ["/about", "about"],
  ["/contact", "contact"],
  ["/privacy", "privacy"],
  ["/", "home"],
] as const;

export type ServiceSlug = "events" | "systems" | "church_av" | "none";

export function pageSlug(pathname: string): string {
  const path = pathname.replace(/\/+$/, "") || "/";
  for (const [prefix, slug] of PAGE_SLUGS) {
    if (path === prefix) return slug;
  }
  return "not_found";
}

export function serviceSlug(pathname: string): ServiceSlug {
  if (pathname.startsWith("/services/events")) return "events";
  if (pathname.startsWith("/services/systems")) return "systems";
  if (pathname.startsWith("/services/church-av")) return "church_av";
  return "none";
}

/* ── Parameter contract ─────────────────────────────────────────────
 * Anything not on this list is dropped before it reaches GA4. This is
 * the enforcement point for "no PII in analytics" — adding a parameter
 * here is a deliberate, reviewable act.
 * ─────────────────────────────────────────────────────────────────── */
const ALLOWED_PARAMS = new Set([
  "page_path",
  "page_slug",
  "page_title",
  "page_location",
  "page_referrer",
  "service_slug",
  "referrer_type",
  "cta_id",
  "surface",
  "destination",
  "form_id",
  "entry_field",
  "invalid_fields",
  "project_type",
  "inquiry_ref",
  "failure_code",
  "suppression_reason",
  "http_status",
  "section_id",
  "file_name",
]);

/** Crude but effective last line of defence: values carrying an `@` are never sent. */
const PII_LIKE = /@/;

export type AnalyticValue = string | number | boolean | undefined;

/** Only these hostnames ever send measurement data. */
const PRODUCTION_HOSTS = new Set(["www.impactaudiomedia.com", "impactaudiomedia.com"]);

/**
 * Single gate for every outbound event.
 *
 * Production hostnames only. Preview deployments (`*.vercel.app`),
 * localhost and staging all resolve to `false`, so internal and
 * development traffic never reaches the analytics property.
 * `NEXT_PUBLIC_GA_DEBUG=true` is the one documented override, used for
 * local verification builds and never set in Vercel Production.
 */
/**
 * Hostname-only gate. Never bypassed by `NEXT_PUBLIC_GA_DEBUG`, so the
 * Vercel instruments stay off previews and localhost even during local
 * verification builds.
 */
export function isProductionHost(): boolean {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname.toLowerCase().replace(/\.$/, "");
  return PRODUCTION_HOSTS.has(host);
}

export function analyticsAllowed(): boolean {
  if (typeof window === "undefined") return false;
  if (process.env.NEXT_PUBLIC_GA_DEBUG === "true") return true;
  if (process.env.NODE_ENV !== "production") return false;
  return isProductionHost();
}

type GtagFn = (command: string, ...args: unknown[]) => void;

function gtag(): GtagFn | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as unknown as { gtag?: GtagFn }).gtag;
}

/**
 * Events that arrive before the tag is ready are queued, not dropped.
 * A click or a fast form submission should never vanish because the
 * inline initialiser had not run yet.
 */
const MAX_PENDING = 25;
const pending: Array<[string, Record<string, string | number | boolean>]> = [];

/** Send anything queued while waiting for gtag to initialise. */
export function flushPending(): void {
  const fn = gtag();
  if (!fn) return;
  while (pending.length > 0) {
    const next = pending.shift();
    if (next) fn("event", next[0], next[1]);
  }
}

/**
 * Send one GA4 event. Safe to call anywhere on the client: it no-ops on
 * the server, before the tag is initialised, and in development.
 */
export function track(event: string, params: Record<string, AnalyticValue> = {}): void {
  if (!analyticsAllowed()) return;

  const clean: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue;
    if (!ALLOWED_PARAMS.has(key)) continue;
    if (typeof value === "string") {
      if (PII_LIKE.test(value)) continue;
      clean[key] = value.slice(0, 120);
    } else {
      clean[key] = value;
    }
  }

  const fn = gtag();
  if (!fn) {
    if (pending.length < MAX_PENDING) pending.push([event, clean]);
    return;
  }

  fn("event", event, clean);
  flushPending();
}
