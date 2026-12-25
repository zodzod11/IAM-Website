"use client";

import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { useEffect, useState } from "react";
import { isProductionHost } from "@/lib/analytics";

/**
 * Vercel Web Analytics + Speed Insights.
 *
 * Traffic and performance instruments only — GA4 remains the commercial
 * measurement platform. No custom Vercel events are sent, so nothing is
 * counted twice across the two systems.
 *
 * These mount only on the production hostnames. `beforeSend` alone would
 * filter events but still fetch the loader script on previews and
 * localhost, so the components themselves are gated. That matters twice:
 * preview traffic would otherwise land in the dashboard, and Web
 * Analytics is metered on Pro (~$0.03 / 1,000 events).
 */
export function VercelObservability() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    // Deliberately hostname-only: the GA debug override used for local
    // verification must not switch the Vercel beacons on for localhost.
    setEnabled(isProductionHost());
  }, []);

  if (!enabled) return null;

  return (
    <>
      <Analytics beforeSend={(event) => (isProductionHost() ? event : null)} />
      <SpeedInsights beforeSend={(event) => (isProductionHost() ? event : null)} />
    </>
  );
}
