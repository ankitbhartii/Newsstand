import { NAV_LINKS, SITE_CONFIG } from "@/data/content";

/** Quiet footer with wordmark and anchor navigation. */
export function Footer() {
  return (
    <footer className="mt-auto border-t border-[var(--hairline)] py-8">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-[13px] text-[var(--text-muted)] sm:flex-row sm:px-6">
        <p>{SITE_CONFIG.brandName} · Next.js single-page starter</p>
        <div className="flex items-center gap-6">
          <a
            href="#top"
            className="transition-[color] duration-150 [transition-timing-function:var(--ease-craft)] hover:text-[var(--text-primary)]"
          >
            Top
          </a>
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="transition-[color] duration-150 [transition-timing-function:var(--ease-craft)] hover:text-[var(--text-primary)]"
            >
              {link.label}
            </a>
          ))}
        </div>
      </div>
    </footer>
  );
}
