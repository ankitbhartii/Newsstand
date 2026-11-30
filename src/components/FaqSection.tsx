"use client";

import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { FAQS } from "@/data/content";

/** Expandable technical notes accordion with unified line icons. */
export function FaqSection() {
  const [openId, setOpenId] = useState<string | null>(FAQS[0]?.id ?? null);

  return (
    <section
      id="faq"
      className="scroll-mt-14 border-b border-[var(--hairline)] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <h2 className="text-[28px] font-normal leading-[1.15] tracking-[-0.01em] text-[var(--text-primary)] sm:text-[32px]">
          Implementation notes
        </h2>

        <div className="mt-8 divide-y divide-[var(--hairline)] border-y border-[var(--hairline)]">
          {FAQS.map((item) => {
            const isOpen = openId === item.id;
            return (
              <div key={item.id} className="py-5">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenId(isOpen ? null : item.id)}
                  className="flex w-full items-center justify-between gap-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                >
                  <span className="text-[16px] font-medium leading-6 text-[var(--text-primary)]">
                    {item.question}
                  </span>
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center text-[var(--text-muted)]">
                    {isOpen ? (
                      <Minus size={16} strokeWidth={1.5} aria-hidden="true" />
                    ) : (
                      <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
                    )}
                  </span>
                </button>
                {isOpen && (
                  <p className="mt-3 text-[14px] leading-6 text-[var(--text-secondary)]">
                    {item.answer}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
