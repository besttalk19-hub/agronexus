"use client";

import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";

interface NavbarProps {
  onOpenAuth: (mode: "login" | "register") => void;
}

const NAV_LINKS = [
  { label: "Ekosistem", href: "#ekosistem" },
  { label: "Komparasi", href: "#komparasi" },
  { label: "8 Fitur", href: "#8-fitur-utama" },
  { label: "Konfigurator", href: "#konfigurator" },
  { label: "Alur B2B", href: "#alur-b2b" },
];

export function Navbar({ onOpenAuth }: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 36);
    };
    const rafId = window.requestAnimationFrame(handleScroll);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  return (
    <header
      className={`fixed top-0 inset-x-0 z-40 transition-colors duration-200 ${
        scrolled || mobileMenuOpen
          ? "bg-[#0C110E]/95 border-b border-white/10"
          : "bg-transparent border-b border-transparent"
      }`}
    >
      <div className="max-w-[1280px] mx-auto px-6 lg:px-10 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Single clean wordmark */}
        <a
          href="#hero"
          className="inline-flex items-center gap-2.5 text-[#F4F5F2] whitespace-nowrap shrink-0 group"
          aria-label="AgroNexus Beranda"
        >
          <svg
            className="w-6 h-6 text-[#4ADE80] shrink-0 transition-transform duration-200 group-hover:scale-105"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
            <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
          </svg>
          <span className="font-display text-lg font-bold tracking-tight">
            AgroNexus
          </span>
        </a>

        {/* Zone 2: 5 concise single-line text links */}
        <nav
          aria-label="Navigasi Utama"
          className="hidden md:flex items-center gap-7"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-[#C5CEC7] hover:text-white transition-colors duration-150 whitespace-nowrap shrink-0 relative py-1 after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-[1px] after:w-0 after:bg-[#4ADE80] hover:after:w-full after:transition-all after:duration-200"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Auth actions + mobile menu toggle */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onOpenAuth("register")}
            className="hidden sm:inline-flex items-center justify-center px-3.5 py-2 text-sm font-medium text-[#E5EAE6] hover:text-white border border-white/20 hover:border-white/40 rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Daftar Mitra
          </button>

          <button
            type="button"
            onClick={() => onOpenAuth("login")}
            className="px-4 py-2 text-sm font-medium text-white bg-[#15803D] hover:bg-[#166534] rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Masuk
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 text-[#E5EAE6] hover:text-white rounded-md border border-white/15 cursor-pointer"
            aria-label={
              mobileMenuOpen ? "Tutup menu navigasi" : "Buka menu navigasi"
            }
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" />
            ) : (
              <Menu className="w-5 h-5" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-[#0C110E] border-b border-white/10 px-6 pb-5 pt-2">
          <nav className="flex flex-col gap-1" aria-label="Navigasi Seluler">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="py-2.5 text-sm font-medium text-[#D2DAD4] hover:text-white border-b border-white/5 last:border-b-0"
              >
                {link.label}
              </a>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAuth("register");
              }}
              className="mt-3 w-full py-2.5 px-4 text-sm font-medium text-[#E5EAE6] border border-white/15 rounded-md hover:bg-white/5 text-center cursor-pointer"
            >
              Daftar Mitra B2B
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
