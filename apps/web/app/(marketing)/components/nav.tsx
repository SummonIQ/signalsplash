"use client";

import { useSession } from "@/lib/auth/client";
import { Menu, X } from "lucide-react";
import { Lexend } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type CSSProperties, useEffect, useMemo, useState } from "react";

const lexend = Lexend({ subsets: ["latin"], weight: ["600", "700"] });

const navLinks = [
  { href: "/features", label: "Features" },
  // { href: '/how-it-works', label: 'How it works' },
  { href: "/changelog", label: "Changelog" },
  { href: "/help", label: "Help Center" },
];

const primaryBtn =
  "relative overflow-hidden rounded-lg bg-gradient-to-br from-cyan-300 to-cyan-500 px-3 py-1.5 text-xs font-medium text-zinc-900 transition-all hover:opacity-90 hover:shadow-[0_0_20px_rgba(34,211,238,0.3)]";
const primaryBtnOverlay =
  "pointer-events-none absolute inset-0 rounded-lg bg-gradient-to-br from-white/25 to-black/10";

export function Nav() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { data: session, isPending } = useSession();
  const pathname = usePathname();
  const loggedIn = !isPending && !!session?.user;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const bottomEdgeStyle = useMemo<CSSProperties>(
    () => ({
      height: "100%",
      transform: "translateY(100%)",
      background: "rgba(255,255,255,0.03)",
      backdropFilter:
        "blur(16px) brightness(180%) saturate(130%) contrast(110%)",
      WebkitBackdropFilter:
        "blur(16px) brightness(180%) saturate(130%) contrast(110%)",
      pointerEvents: "none",
      maskImage:
        "linear-gradient(to bottom, black 0, black 1px, transparent 1px)",
      WebkitMaskImage:
        "linear-gradient(to bottom, black 0, black 1px, transparent 1px)",
    }),
    [],
  );

  return (
    <header className="fixed inset-x-0 top-0 z-50 h-14 transition-all duration-300">
      <div className="relative h-14 pt-1.5">
        {scrolled && (
          <>
            {/* Glass bg overlay — fades in on scroll */}
            <div
              className="pointer-events-none absolute inset-0 z-0 transition-opacity duration-500"
              style={{
                opacity: 1,
                height: "200%",
                background:
                  "linear-gradient(to bottom, rgba(9,9,11,0.88) 0%, rgba(9,9,11,0) 50%)",
                backdropFilter: "blur(22px) saturate(160%) brightness(1.1)",
                WebkitBackdropFilter:
                  "blur(22px) saturate(160%) brightness(1.1)",
                maskImage:
                  "linear-gradient(to bottom, black 0%, black 50%, transparent 50%, transparent 100%)",
                WebkitMaskImage:
                  "linear-gradient(to bottom, black 0%, black 50%, transparent 50%, transparent 100%)",
              }}
            />
            {/* Bottom edge glow — fades in on scroll */}
            <div
              className="pointer-events-none absolute right-0 bottom-0 left-0 z-20 h-0.5 transition-opacity duration-500"
              style={{
                opacity: 0.6,
                backdropFilter:
                  "blur(16px) saturate(250%) brightness(200%) contrast(120%)",
                WebkitBackdropFilter:
                  "blur(16px) saturate(250%) brightness(200%) contrast(120%)",
                maskImage:
                  "linear-gradient(to top, rgba(255,255,255,1) 0%, rgba(255,255,255,0.4) 50%, transparent 100%)",
                WebkitMaskImage:
                  "linear-gradient(to top, rgba(255,255,255,1) 0%, rgba(255,255,255,0.4) 50%, transparent 100%)",
                filter: "blur(0.25px)",
              }}
            />
            <div
              className="pointer-events-none absolute inset-0 z-20 transition-opacity duration-500"
              style={{ opacity: 1, ...bottomEdgeStyle }}
            />
          </>
        )}

        <div className="relative z-10 mx-auto flex max-w-6xl items-center justify-center py-8 md:py-3">
          {/* Logo — absolute left */}
          <Link
            href="/"
            className="absolute left-1/2 -translate-x-1/2 md:left-0 md:translate-x-0 flex items-center gap-2 scale-[0.91] md:scale-100"
          >
            <Image
              src="/logos/horizontal-logo-white-text-transparent.svg"
              alt="SignalSplash"
              width={140}
              height={26}
              className="h-6.5 w-auto"
            />
          </Link>

          {/* Desktop nav — perfectly centered */}
          <nav className="hidden items-center gap-8 md:flex">
            {navLinks.map((link) => {
              const isActive =
                pathname === link.href || pathname.startsWith(link.href + "/");
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`text-sm transition-colors hover:text-white ${isActive ? "text-cyan-300 font-medium" : "text-zinc-400"}`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="absolute right-0 hidden items-center gap-5 md:flex">
            {!isPending &&
              (loggedIn ? (
                <Link href="/all/overview" className={primaryBtn}>
                  <span className={primaryBtnOverlay} />
                  Go to Dashboard
                </Link>
              ) : (
                <>
                  <Link
                    href="/login"
                    className="text-sm text-zinc-400 transition-colors hover:text-white"
                  >
                    Sign in
                  </Link>
                  <Link href="/signup" className={primaryBtn}>
                    <span className={primaryBtnOverlay} />
                    Get started free
                  </Link>
                </>
              ))}
          </div>

          {/* Mobile toggle */}
          <button
            className="absolute right-6 md:hidden text-zinc-400 hover:text-white"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle menu"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>

        {/* Mobile menu */}
        {mobileOpen && (
          <div className="border-t border-white/[0.06] bg-[#09090b]/95 backdrop-blur-xl md:hidden">
            <div className="flex flex-col gap-4 px-6 py-6">
              {navLinks.map((link) => {
                const isActive =
                  pathname === link.href ||
                  pathname.startsWith(link.href + "/");
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setMobileOpen(false)}
                    className={`text-sm hover:text-white ${isActive ? "text-cyan-300 font-medium" : "text-zinc-400"}`}
                  >
                    {link.label}
                  </Link>
                );
              })}
              <div className="mt-2 flex flex-col gap-3 pt-4 border-t border-white/[0.06]">
                {!isPending &&
                  (loggedIn ? (
                    <Link
                      href="/all/overview"
                      className={`${primaryBtn} text-center`}
                    >
                      <span className={primaryBtnOverlay} />
                      Go to Dashboard
                    </Link>
                  ) : (
                    <>
                      <Link
                        href="/login"
                        className="text-sm text-zinc-400 hover:text-white"
                      >
                        Sign in
                      </Link>
                      <Link
                        href="/signup"
                        className={`${primaryBtn} text-center`}
                      >
                        <span className={primaryBtnOverlay} />
                        Get started free
                      </Link>
                    </>
                  ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
