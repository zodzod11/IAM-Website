"use client";

import { useEffect } from "react";
import { pageSlug, track } from "@/lib/analytics";

/**
 * Interaction tracking — one delegated listener for the whole site.
 *
 * Every CTA on this site is a plain anchor, so a single capture-phase
 * document listener captures page views, CTA clicks, email/phone clicks
 * and file downloads without touching each page. Named CTAs opt in to a
 * stable `data-cta` id; everything else falls back to a bounded
 * destination-derived id so the parameter space stays controlled.
 *
 * Nothing user-entered is ever read here. Only the destination path,
 * the page path and the declared CTA id leave the page.
 */
type Destination = "contact" | "services" | "work" | "about" | "mailto" | "tel" | "file" | "external";

function destinationOf(href: string, path: string): Destination {
  if (href.startsWith("mailto:")) return "mailto";
  if (href.startsWith("tel:")) return "tel";
  if (path.startsWith("/contact")) return "contact";
  if (path.startsWith("/services")) return "services";
  if (path.startsWith("/work")) return "work";
  if (path.startsWith("/about")) return "about";
  return "external";
}

function isDownload(anchor: HTMLAnchorElement, href: string): boolean {
  if (anchor.hasAttribute("download")) return true;
  return /\.(pdf|zip|docx?|xlsx?|pptx?|csv)$/i.test(href.split("?")[0]);
}

export function InteractionTracking() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_GA_DEBUG !== "true") {
      return;
    }

    function onClick(event: MouseEvent) {
      const target = event.target;
      if (!(target instanceof Element)) return;

      const page = pageSlug(window.location.pathname);

      // Buttons that carry their destination in JS rather than an href
      // (for example the failure-banner mailto fallback, whose URL holds
      // the whole inquiry) are tracked without ever reading that URL.
      const button = target.closest("button[data-cta]");
      if (button instanceof HTMLButtonElement) {
        const buttonCta = button.dataset.cta ?? "button_generic";
        const buttonSurface = button.dataset.surface ?? "body";
        const destination = button.dataset.destination;
        if (destination === "mailto") {
          track("email_click", { cta_id: buttonCta, surface: buttonSurface, page_slug: page });
        } else {
          track("cta_click", {
            cta_id: buttonCta,
            surface: buttonSurface,
            destination: "contact",
            page_slug: page,
          });
        }
        return;
      }

      const anchor = target.closest("a");
      if (!(anchor instanceof HTMLAnchorElement)) return;

      const rawHref = anchor.getAttribute("href");
      if (!rawHref) return;

      let url: URL;
      try {
        url = new URL(rawHref, window.location.origin);
      } catch {
        return;
      }

      const cta = anchor.dataset.cta;
      const surface = anchor.dataset.surface ?? "body";
      const path = url.pathname;

      if (url.protocol === "mailto:") {
        track("email_click", { cta_id: cta ?? "link_email", surface, page_slug: page });
        return;
      }

      if (url.protocol === "tel:") {
        track("phone_click", { cta_id: cta ?? "link_phone", surface, page_slug: page });
        return;
      }

      if (isDownload(anchor, rawHref)) {
        const name = rawHref.split("?")[0].split("/").pop() ?? "file";
        track("file_download", { file_name: name, page_slug: page });
        return;
      }

      if (url.origin !== window.location.origin) {
        if (cta) {
          track("cta_click", { cta_id: cta, surface, destination: "external", page_slug: page });
        }
        return;
      }

      const destination = destinationOf(rawHref, path);
      // Every internal click to the inquiry path, plus any labelled CTA.
      if (destination === "contact" || cta) {
        track("cta_click", {
          cta_id: cta ?? `link_${destination}`,
          surface,
          destination,
          page_slug: page,
        });
      }

      if (cta === "church_ask_ministry_care") {
        track("ministry_care_interest", {
          cta_id: cta,
          section_id: "ministry_care",
          page_slug: page,
        });
      }
    }

    document.addEventListener("click", onClick, { capture: true, passive: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);

  return null;
}
