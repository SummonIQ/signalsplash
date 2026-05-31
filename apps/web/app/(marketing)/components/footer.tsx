import Image from "next/image";
import Link from "next/link";

const footerLinks = {
  Product: [
    { label: "Features", href: "/features" },
    { label: "Pricing", href: "/pricing" },
    { label: "Changelog", href: "/changelog" },
    { label: "Status", href: "https://status.signalsplash.com" },
  ],
  Developers: [
    { label: "Documentation", href: "/help" },
    { label: "SDK Reference", href: "https://docs.signalsplash.com/sdk" },
    { label: "API Reference", href: "https://docs.signalsplash.com/api" },
  ],
  Company: [
    { label: "About", href: "/about" },
    { label: "Blog", href: "/blog" },
    { label: "Privacy", href: "/privacy" },
    { label: "Terms", href: "/terms" },
    { label: "Cookies", href: "/cookies" },
    { label: "Help", href: "/help" },
  ],
};

export function Footer() {
  return (
    <footer className="border-t border-white/[0.06] px-6 py-16">
      <div className="mx-auto max-w-6xl">
        <div className="grid gap-12 lg:grid-cols-[2fr_1fr_1fr_1fr]">
          {/* Brand */}
          <div>
            <Link href="/" className="mb-5 flex items-center gap-2">
              <Image
                src="/logos/horizontal-logo-white-text-transparent.svg"
                alt="SignalSplash"
                width={1144}
                height={212}
                className="h-9 w-auto"
              />
            </Link>
            <p className="mb-6 max-w-xs text-sm leading-relaxed text-zinc-500">
              Web, user, and product analytics in one seamless platform.
              Understand your users. Ship with confidence.
            </p>
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-400/10 px-4 py-2 text-sm font-medium text-cyan-300 ring-1 ring-cyan-400/20 transition-all hover:bg-cyan-400/15"
            >
              Get started free →
            </Link>
          </div>

          {/* Links */}
          {Object.entries(footerLinks).map(([section, links]) => (
            <div key={section}>
              <h4 className="mb-4 text-sm font-semibold text-zinc-300">
                {section}
              </h4>
              <ul className="space-y-3">
                {links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="text-sm text-zinc-500 transition-colors hover:text-zinc-300"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-16 flex flex-col items-center justify-between gap-4 border-t border-white/[0.04] pt-8 sm:flex-row">
          <p className="text-xs text-zinc-600">
            © {new Date().getFullYear()} SignalSplash. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
