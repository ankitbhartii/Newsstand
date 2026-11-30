"use client";

import { useState } from "react";
import { Menu, X } from "lucide-react";
import { NAV_LINKS, SITE_CONFIG } from "@/data/content";

/** Quiet top bar with a flat drafting-corner mark, section links, and mobile menu. */
export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-[var(--hairline)] bg-[var(--bg-page)]">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <a
          href="#top"
          className="inline-flex items-center gap-2 text-[17px] font-medium tracking-[-0.01em] text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
            className="text-[var(--text-primary)]"
          >
            <path
              d="M2.5 13.5V2.5H13.5M6.5 13.5V6.5H13.5"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="square"
            />
          </svg>
          <span>{SITE_CONFIG.brandName}</span>
        </a>

        <nav aria-label="Primary" className="hidden items-center gap-6 md:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-[14px] font-normal text-[var(--text-secondary)] transition-[color] duration-150 [transition-timing-function:var(--ease-craft)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              {link.label}
            </a>
          ))}
          <a
            href="#showcase"
            className="inline-flex h-9 items-center rounded-[8px] bg-[var(--btn-primary-bg)] px-4 text-[14px] font-medium text-[var(--btn-primary-text)] transition-[background-color,transform] duration-150 [transition-timing-function:var(--ease-craft)] hover:bg-[var(--btn-primary-hover)] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            Open workbench
          </a>
        </nav>

        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-label="Toggle navigation menu"
          className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-[var(--hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] transition-[color,background-color] duration-150 [transition-timing-function:var(--ease-craft)] hover:text-[var(--text-primary)] md:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          {menuOpen ? (
            <X size={18} strokeWidth={1.5} aria-hidden="true" />
          ) : (
            <Menu size={18} strokeWidth={1.5} aria-hidden="true" />
          )}
        </button>
      </div>

      {menuOpen && (
        <nav
          aria-label="Mobile"
          className="border-t border-[var(--hairline)] bg-[var(--bg-card)] px-4 py-3 md:hidden"
        >
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="flex h-9 items-center rounded-[8px] px-3 text-[14px] text-[var(--text-secondary)] transition-[color,background-color] duration-150 [transition-timing-function:var(--ease-craft)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
              >
                {link.label}
              </a>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}
