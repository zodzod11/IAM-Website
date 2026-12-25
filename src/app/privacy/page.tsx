import type { Metadata } from "next";

export const metadata: Metadata = {
  alternates: { canonical: "/privacy" },
  title: "Privacy Policy",
  description: "How Impact - Audio & Media collects, uses, and protects your personal information.",
};

export default function Privacy() {
  return (
    <section
      className="bg-base"
      style={{
        backgroundImage:
          "radial-gradient(ellipse at 50% 40%, rgba(255,255,255,0.03) 0%, transparent 65%)",
      }}
    >
      <div className="mx-auto max-w-3xl px-4 md:px-8 py-16 md:py-24">
        <h1 className="text-4xl font-bold tracking-tight text-white md:text-5xl">
          Privacy Policy
        </h1>
        <p className="mt-2 text-sm text-zinc-400">Last updated: December 2026</p>

        <div className="mt-10 space-y-8 text-zinc-300 leading-relaxed text-[1rem]">
          <section>
            <h2 className="text-xl font-semibold text-white mb-3">Information We Collect</h2>
            <p>
              When you submit a contact form on our website, we collect:
            </p>
            <ul className="mt-2 list-disc pl-5 space-y-1 text-zinc-400">
              <li>Your name</li>
              <li>Your email address</li>
              <li>Your phone number (if provided)</li>
              <li>Your organization name (if provided)</li>
              <li>Details about your project or inquiry</li>
              <li>Event date and attendance information (if provided)</li>
            </ul>
            <p className="mt-4">
              We also collect limited technical information automatically when
              you visit the site — see <strong className="text-white">Website Analytics</strong> below.
              What you type into the contact form is never sent to an analytics
              provider.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-3">How We Use Your Information</h2>
            <p>
              We use the information you provide solely to:
            </p>
            <ul className="mt-2 list-disc pl-5 space-y-1 text-zinc-400">
              <li>Respond to your inquiry</li>
              <li>Provide a quote or proposal for services</li>
              <li>Communicate about your project or event</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-3">Website Analytics</h2>
            <p>
              We use two measurement tools to understand how the site is used and
              how quickly it loads. Neither is used for advertising.
            </p>
            <ul className="mt-3 list-disc pl-5 space-y-2 text-zinc-400">
              <li>
                <strong className="text-white">Google Analytics 4</strong> (Google LLC)
                records pages viewed, the referring website or search engine,
                approximate location derived from your IP address, browser,
                operating system, device type, and events such as a link or button
                click. It sets first-party cookies named <code className="text-zinc-300">_ga</code> and{" "}
                <code className="text-zinc-300">_ga_*</code>.
              </li>
              <li>
                <strong className="text-white">Vercel Web Analytics and Speed Insights</strong>{" "}
                (Vercel Inc.) record aggregate page views and real-user performance
                measurements such as load speed and layout stability. These are
                cookie-less and are not used to identify individual visitors.
              </li>
            </ul>
            <p className="mt-4">
              Advertising and personalisation features are disabled: we do not run
              remarketing, advertising audiences, demographic or interest
              reporting, cross-site advertising signals, or session recording. We
              do not build advertising profiles and we do not sell analytics data.
            </p>
            <p className="mt-4">
              If you are in the European Economic Area, the United Kingdom, or
              Switzerland, analytics storage is blocked by default and no
              analytics cookie is written. In those regions Google may still
              receive a cookie-less, aggregated measurement request that is not
              tied to you, and we do not build or retain a visitor profile.
            </p>
            <p className="mt-4">
              Page addresses are recorded without any query string, and the
              contents of the contact form are never sent to Google or Vercel.
            </p>
            <p className="mt-4">
              You can limit this measurement at any time with a browser setting,
              an analytics or advertising blocker, or a private browsing window.
              The site works normally either way.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-3">Data Sharing</h2>
            <p>
              We do not sell, rent, or share your personal information with third
              parties for their marketing purposes. We use a small number of service
              providers that process data on our behalf:
            </p>
            <ul className="mt-2 list-disc pl-5 space-y-1 text-zinc-400">
              <li>Resend (resend.com) — email delivery for contact form submissions</li>
              <li>Google Analytics (Google LLC) — website measurement</li>
              <li>Vercel Inc. — website hosting, aggregate traffic and performance measurement</li>
            </ul>
            <p className="mt-4">
              We do not sell personal information, and we do not share it for
              cross-context behavioural advertising, as those terms are defined
              under California law.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-3">Data Retention</h2>
            <p>
              Inquiries are retained while your inquiry or project is active and for
              a reasonable period afterward so we can answer follow-up questions.
              Analytics data is retained for up to 14 months. To request deletion of
              your information, email{" "}
              <a href="mailto:hello@impactaudiomedia.com" className="text-accent hover:underline">
                hello@impactaudiomedia.com
              </a>.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-3">Your Rights</h2>
            <p>
              You may request access to, correction of, or deletion of your
              personal information at any time by emailing{" "}
              <a href="mailto:hello@impactaudiomedia.com" className="text-accent hover:underline">
                hello@impactaudiomedia.com
              </a>.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-3">Changes</h2>
            <p>
              We may update this policy from time to time. Changes will be
              posted on this page with an updated date.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-3">Contact</h2>
            <p>
              For questions about this policy, contact us at{" "}
              <a href="mailto:hello@impactaudiomedia.com" className="text-accent hover:underline">
                hello@impactaudiomedia.com
              </a>.
            </p>
          </section>
        </div>
      </div>
    </section>
  );
}
