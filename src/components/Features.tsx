import { FileCode2, Layers, SlidersHorizontal, Terminal } from "lucide-react";
import { FEATURES } from "@/data/content";

const FEATURE_ICONS = [Layers, FileCode2, SlidersHorizontal, Terminal];

/** Asymmetric architecture section pairing a token overview with indexed feature rows. */
export function Features() {
  return (
    <section
      id="features"
      className="scroll-mt-14 border-b border-[var(--hairline)] py-20 sm:py-24"
    >
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-5">
          <h2 className="text-[28px] font-normal leading-[1.15] tracking-[-0.01em] text-[var(--text-primary)] sm:text-[32px]">
            Built as a composed single-page foundation
          </h2>
          <p className="mt-4 text-[15px] leading-6 text-[var(--text-secondary)]">
            Each layer separates static layout from client state so the starter
            stays fast to read and straightforward to adapt for a real product
          </p>

          <div className="mt-8 rounded-[12px] border border-[var(--hairline)] bg-[var(--bg-card)] p-5">
            <div className="flex items-center justify-between border-b border-[var(--hairline)] pb-3">
              <span className="text-[13px] font-medium text-[var(--text-primary)]">
                Drafting token rules
              </span>
              <span className="font-mono text-[12px] tabular-nums text-[var(--text-muted)]">
                v0.1
              </span>
            </div>
            <dl className="mt-3 space-y-2 text-[13px]">
              <div className="flex items-center justify-between">
                <dt className="text-[var(--text-muted)]">Base spacing unit</dt>
                <dd className="font-mono tabular-nums text-[var(--text-primary)]">
                  4px
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[var(--text-muted)]">Control radius</dt>
                <dd className="font-mono tabular-nums text-[var(--text-primary)]">
                  8px
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[var(--text-muted)]">Card / panel radius</dt>
                <dd className="font-mono tabular-nums text-[var(--text-primary)]">
                  12px / 16px
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[var(--text-muted)]">Motion curve</dt>
                <dd className="font-mono tabular-nums text-[var(--text-primary)]">
                  0.22, 1, 0.36, 1
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="divide-y divide-[var(--hairline)] rounded-[16px] border border-[var(--hairline)] bg-[var(--bg-card)] lg:col-span-7">
          {FEATURES.map((feature, idx) => {
            const Icon = FEATURE_ICONS[idx % FEATURE_ICONS.length];
            return (
              <article key={feature.id} className="flex items-start gap-4 p-6">
                <span className="mt-0.5 font-mono text-[12px] tabular-nums text-[var(--text-muted)]">
                  {feature.index}
                </span>
                <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center text-[var(--text-secondary)]">
                  <Icon size={16} strokeWidth={1.5} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-[16px] font-medium leading-6 text-[var(--text-primary)]">
                    {feature.title}
                  </h3>
                  <p className="mt-1 text-[14px] leading-5 text-[var(--text-secondary)]">
                    {feature.description}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
