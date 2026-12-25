export function Footer() {
  return (
    <footer className="border-t border-border-dark bg-base-alt">
      <div className="mx-auto max-w-7xl px-4 md:px-8 py-12 md:py-16">
        <div className="grid gap-8 md:grid-cols-3 md:gap-12">
          {/* ── Brand ─────────────────────────────── */}
          <div>
            <span className="text-xl font-bold tracking-tight text-white">
              Impact - Audio & Media
            </span>
            <p className="mt-4 text-sm text-zinc-400 leading-relaxed">
              Event production, AV systems integration, and ministry technology support for organizations across New England.
            </p>
          </div>

          {/* ── Services ──────────────────────────── */}
          <div>
            <h4 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider">
              Services
            </h4>
            <ul className="mt-4 flex flex-col gap-2">
              <li>
                <a href="/services/events" className="text-sm text-zinc-400 hover:text-white transition-colors">
                  Event Production
                </a>
              </li>
              <li>
                <a href="/services/systems" className="text-sm text-zinc-400 hover:text-white transition-colors">
                  AV Systems Integration
                </a>
              </li>
              <li>
                <a href="/services/church-av" className="text-sm text-zinc-400 hover:text-white transition-colors">
                  Church AV &amp; Ministry Support
                </a>
              </li>
            </ul>
          </div>

          {/* ── Contact + Legal ─────────────────────── */}
          <div>
            <h4 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider">
              Contact
            </h4>
            <ul className="mt-4 flex flex-col gap-2 text-sm text-zinc-400">
              <li>
                <a
                  href="/contact"
                  data-cta="footer_start_project"
                  data-surface="footer"
                  className="hover:text-white transition-colors"
                >
                  Start a Project
                </a>
              </li>
              <li>
                <a
                  href="mailto:hello@impactaudiomedia.com"
                  data-cta="footer_email_hello"
                  data-surface="footer"
                  className="hover:text-white transition-colors"
                >
                  hello@impactaudiomedia.com
                </a>
              </li>
              <li>Greater Boston & New England</li>
              <li className="mt-4 pt-4 border-t border-border-dark/30">
                <a href="/privacy" className="text-xs text-zinc-400 hover:text-white transition-colors">
                  Privacy Policy
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-4 border-t border-border-dark/50">
          <p className="text-xs text-zinc-400">
            &copy; 2026 Impact - Audio &amp; Media. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
