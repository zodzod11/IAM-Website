"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  GA_MEASUREMENT_ID,
  analyticsAllowed,
  flushPending,
  pageSlug,
  serviceSlug,
  track,
} from "@/lib/analytics";

/**
 * GA4 (gtag.js) — the single analytics tag source for the site.
 *
 * `send_page_view: false` is deliberate: this component emits the one
 * and only `page_view` per route. GA4's enhanced-measurement "page
 * changes based on browser history events" setting MUST be switched off
 * in the property, or every navigation is counted twice.
 *
 * Advertising is off by construction: `ad_storage`, `ad_user_data` and
 * `ad_personalization` are denied for every region and Google Signals /
 * ad-personalisation signals are disabled in the config. No remarketing,
 * no user IDs, no demographics.
 *
 * Consent: analytics storage is granted by default in the US (the
 * operating market) and denied by region for the EEA, UK and
 * Switzerland, where no cookie banner is deployed. Visitors there are
 * measured only through Google's cookieless consent-mode request.
 *
 * Nothing loads outside an allowed hostname, so preview deployments and
 * localhost send no measurement at all — not even an automatic event.
 */
const EEA_UK_CH_REGIONS = [
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR",
  "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK",
  "SI", "ES", "SE", "IS", "LI", "NO", "GB", "CH",
];

const GTM_JS_URL = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;

const INIT_SNIPPET = `
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('consent', 'default', {
  ad_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied',
  analytics_storage: 'granted'
});
gtag('consent', 'default', {
  ad_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied',
  analytics_storage: 'denied',
  region: ${JSON.stringify(EEA_UK_CH_REGIONS)}
});
gtag('config', '${GA_MEASUREMENT_ID}', {
  send_page_view: false,
  allow_google_signals: false,
  allow_ad_personalization_signals: false,
  cookie_flags: 'SameSite=Lax;Secure'
});
`;

/** Query strings are never sent: a landing URL can carry anything. */
function sanitizedPageLocation(): string {
  return `${window.location.origin}${window.location.pathname}`;
}

function sanitizedReferrer(): string {
  const referrer = document.referrer;
  if (!referrer) return "";
  try {
    const url = new URL(referrer);
    return `${url.origin}${url.pathname}`;
  } catch {
    return "";
  }
}

export function GoogleAnalytics() {
  const pathname = usePathname();
  const lastSent = useRef<string | null>(null);
  const [mounted, setMounted] = useState(false);

  // Mounted after hydration so the server render and the first client
  // render agree (no hydration mismatch), and so the hostname gate is
  // evaluated with a real `window`.
  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!pathname) return;
    if (lastSent.current === pathname) return;

    let cancelled = false;
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const send = () => {
      if (cancelled) return;
      const gtag = (window as unknown as { gtag?: unknown }).gtag;

      if (typeof gtag !== "function") {
        if (attempts++ < 40) setTimeout(send, 100);
        return;
      }

      flushPending();
      lastSent.current = pathname;

      // The title is read shortly after the route commit: Next.js applies
      // the new metadata in the same commit, and reading it earlier
      // produces blank titles on every client-side navigation.
      const title = document.title;
      track("page_view", {
        page_path: pathname,
        page_slug: pageSlug(pathname),
        ...(title ? { page_title: title } : {}),
        page_location: sanitizedPageLocation(),
        ...(document.referrer ? { page_referrer: sanitizedReferrer() } : {}),
      });

      const service = serviceSlug(pathname);
      if (service !== "none") {
        track("service_view", { service_slug: service, page_path: pathname });
      }
    };

    // A timer, not requestAnimationFrame: rAF does not run in a hidden or
    // backgrounded tab, which would silently drop the page view for anyone
    // who opens the site in a background tab. Metadata is applied within a
    // frame, so 60 ms is enough for the title to be correct.
    timer = setTimeout(send, 60);

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [pathname]);

  if (!mounted || !analyticsAllowed()) return null;

  return (
    <>
      <Script id="ga4-init" strategy="afterInteractive">
        {INIT_SNIPPET}
      </Script>
      <Script id="ga4-src" src={GTM_JS_URL} strategy="afterInteractive" />
    </>
  );
}
