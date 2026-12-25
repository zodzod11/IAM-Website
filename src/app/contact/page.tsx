import type { Metadata } from "next";

export const metadata: Metadata = {
  alternates: { canonical: "/contact" },
  title: "Contact",
  description: "Request a quote for event production, AV systems, or church AV training. IAM serves organizations across New England.",
};

import { SectionHeading } from "@/components/ui/SectionHeading";
import { Button } from "@/components/ui/Button";
import { ContactForm } from "@/components/forms/ContactForm";

export default function Contact() {
  return (
    <>
      {/* ── Hero ─────────────────────────────────── */}
      <section
        className="flex items-center justify-center min-h-[40vh] bg-base px-4"
        style={{
          backgroundImage:
            "radial-gradient(ellipse at 50% 40%, rgba(255,255,255,0.03) 0%, transparent 65%)",
        }}
      >
        <div className="max-w-4xl text-center">
          <p className="text-sm font-medium text-zinc-400 mb-4 tracking-wider uppercase">
            Impact - Audio &amp; Media
          </p>
          <h1 className="text-4xl font-bold tracking-tight text-white md:text-5xl lg:text-6xl">
            Request a Quote
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-zinc-400 md:text-xl leading-relaxed">
            Tell us about your event, AV system, or training needs. We will
            follow up with a clear plan and a straightforward quote.
          </p>
        </div>
      </section>

      {/* ── Form + Info ──────────────────────────── */}
      <section className="bg-base-alt">
        <div className="mx-auto max-w-7xl px-4 md:px-8 py-16 md:py-24">
          <div className="grid gap-8 md:grid-cols-3 md:gap-12">
            {/* ── Form ─────────────────────────────── */}
            <div className="md:col-span-2 surface-card rounded-lg p-6 md:p-8">
              <h2 className="text-2xl font-bold text-text-primary mb-2">
                Tell Us About Your Project
              </h2>
              <p className="text-sm text-text-muted mb-6">
                All fields marked with <span className="text-accent-ink">*</span> are required.
              </p>

              <ContactForm />
            </div>

            {/* ── Sidebar ──────────────────────────── */}
            <aside className="space-y-8">
              <div className="surface-card rounded-lg p-6">
                <h3 className="text-lg font-semibold text-text-primary mb-3">
                  Other Ways to Connect
                </h3>
                <ul className="space-y-3 text-sm text-text-muted">
                  <li>
                    <span className="block text-xs text-text-muted uppercase tracking-wider">
                      Email
                    </span>
                    <a
                      href="mailto:hello@impactaudiomedia.com"
                      data-cta="contact_page_email_inline"
                      data-surface="aside"
                      className="text-accent-ink underline"
                    >
                      hello@impactaudiomedia.com
                    </a>
                  </li>
                  <li>
                    <span className="block text-xs text-text-muted uppercase tracking-wider">
                      Service Area
                    </span>
                    <span>Greater Boston, Massachusetts &amp; New England</span>
                  </li>
                  <li>
                    <span className="block text-xs text-text-muted uppercase tracking-wider">
                      Response Time
                    </span>
                    <span>Usually within two business days</span>
                  </li>
                </ul>
              </div>


              <div className="surface-card rounded-lg p-6 text-center">
                <p className="text-sm text-text-muted">
                  Prefer to call or email instead?
                </p>
                <div className="mt-4">
                  <Button href="mailto:hello@impactaudiomedia.com" variant="onSurface" size="sm" cta="contact_page_email" surface="aside">
                    Send an Email
                  </Button>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </section>
    </>
  );
}
