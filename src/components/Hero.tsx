import { HeroInspector } from "@/components/HeroInspector";
import { HERO_SPECS, SITE_CONFIG } from "@/data/content";

/** Asymmetric split hero pairing calm editorial typography with a live layer inspector. */
export function Hero() {
  return (
    <section
      id="top"
      className="border-b border-[var(--hairline)] pb-16 pt-12 sm:pb-24 sm:pt-24"
    >
      <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12">
        <div className="animate-craft-rise lg:col-span-5">
          <h1 className="font-serif text-[40px] font-normal leading-[1.04] tracking-[-0.02em] text-[var(--text-primary)] sm:text-[56px]">
            {SITE_CONFIG.heroHeadline}
          </h1>

          <p className="mt-5 max-w-[36rem] text-[18px] leading-[28px] text-[var(--text-secondary)]">
            {SITE_CONFIG.description}
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a
              href="#showcase"
              className="inline-flex h-11 items-center rounded-[8px] bg-[var(--accent)] px-5 text-[14px] font-medium text-[var(--accent-text)] transition-[background-color,transform] duration-150 [transition-timing-function:var(--ease-craft)] hover:bg-[var(--accent-hover)] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              Inspect workbench
            </a>
            <a
              href="#features"
              className="inline-flex h-11 items-center rounded-[8px] border border-[var(--hairline)] bg-[var(--bg-card)] px-5 text-[14px] font-medium text-[var(--text-primary)] transition-[background-color,border-color,transform] duration-150 [transition-timing-function:var(--ease-craft)] hover:border-[var(--hairline-strong)] hover:bg-[var(--bg-raised)] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              View architecture
            </a>
          </div>

          <dl className="mt-10 grid grid-cols-3 gap-4 border-t border-[var(--hairline)] pt-6">
            {HERO_SPECS.map((spec) => (
              <div key={spec.label}>
                <dt className="text-[12px] leading-4 text-[var(--text-muted)]">
                  {spec.label}
                </dt>
                <dd className="mt-1 font-mono text-[13px] font-medium tabular-nums text-[var(--text-primary)]">
                  {spec.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="animate-craft-rise lg:col-span-7">
          <HeroInspector />
        </div>
      </div>
    </section>
  );
}
