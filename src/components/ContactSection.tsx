"use client";

import { FormEvent, useState } from "react";

interface FormState {
  name: string;
  email: string;
  message: string;
}

const INITIAL_FORM: FormState = {
  name: "",
  email: "",
  message: "",
};

/** Interactive inquiry form with sentence-case labels and client-side validation. */
export function ContactSection() {
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [error, setError] = useState<string | null>(null);
  const [submittedName, setSubmittedName] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = form.name.trim();
    const trimmedEmail = form.email.trim();
    const trimmedMessage = form.message.trim();

    if (!trimmedName || !trimmedEmail.includes("@") || !trimmedMessage) {
      setError("Enter your name, a valid email address, and a message");
      return;
    }

    setError(null);
    setSubmittedName(trimmedName);
    setForm(INITIAL_FORM);
  }

  return (
    <section id="contact" className="scroll-mt-14 py-20 sm:py-24">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <div className="rounded-[16px] border border-[var(--hairline)] bg-[var(--bg-card)] p-6 sm:p-8">
          <h2 className="text-[28px] font-normal leading-[1.15] tracking-[-0.01em] text-[var(--text-primary)] sm:text-[32px]">
            Project inquiry
          </h2>
          <p className="mt-2 text-[14px] leading-6 text-[var(--text-secondary)]">
            Test the local validation state or wire this form to a Next.js Route
            Handler
          </p>

          {submittedName && (
            <div
              role="status"
              className="mt-6 rounded-[8px] border border-[var(--hairline)] bg-[var(--bg-raised)] px-4 py-3 text-[14px] text-[var(--positive)]"
            >
              Saved locally for {submittedName}. Connect a Route Handler to
              persist submissions
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-6 rounded-[8px] border border-[var(--hairline)] bg-[var(--bg-raised)] px-4 py-3 text-[14px] text-[var(--negative)]"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="contact-name"
                  className="block text-[13px] font-medium text-[var(--text-secondary)]"
                >
                  Name
                </label>
                <input
                  id="contact-name"
                  type="text"
                  value={form.name}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                  placeholder="Alex Rivera"
                  className="mt-2 h-10 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--bg-page)] px-3 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-[border-color] duration-150 [transition-timing-function:var(--ease-craft)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="contact-email"
                  className="block text-[13px] font-medium text-[var(--text-secondary)]"
                >
                  Email
                </label>
                <input
                  id="contact-email"
                  type="email"
                  value={form.email}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, email: e.target.value }))
                  }
                  placeholder="alex@example.com"
                  className="mt-2 h-10 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--bg-page)] px-3 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-[border-color] duration-150 [transition-timing-function:var(--ease-craft)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="contact-message"
                className="block text-[13px] font-medium text-[var(--text-secondary)]"
              >
                Message
              </label>
              <textarea
                id="contact-message"
                rows={4}
                value={form.message}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, message: e.target.value }))
                }
                placeholder="Describe the application or section you plan to build"
                className="mt-2 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--bg-page)] p-3 text-[14px] leading-6 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-[border-color] duration-150 [transition-timing-function:var(--ease-craft)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="inline-flex h-11 items-center rounded-[8px] bg-[var(--btn-primary-bg)] px-5 text-[14px] font-medium text-[var(--btn-primary-text)] transition-[background-color,transform] duration-150 [transition-timing-function:var(--ease-craft)] hover:bg-[var(--btn-primary-hover)] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              Send message
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
