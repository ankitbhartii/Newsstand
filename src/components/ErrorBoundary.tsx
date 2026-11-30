"use client";

import { Component, type ReactNode } from "react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

/**
 * Catches unhandled render errors inside the ePaper reader and shows
 * a user-friendly recovery screen instead of a blank page.
 */
export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: null };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const message =
      error instanceof Error ? error.message : "An unexpected error occurred";
    return { hasError: true, errorMessage: message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-[var(--bg-page)] p-8 text-center">
          <div className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-[var(--accent-soft)]">
            <span className="text-[28px]">⚠</span>
          </div>
          <div>
            <h1 className="font-serif text-[28px] text-[var(--text-primary)]">
              Something went wrong
            </h1>
            <p className="mt-2 max-w-md text-[14px] text-[var(--text-secondary)]">
              {this.state.errorMessage}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, errorMessage: null });
              window.location.reload();
            }}
            className="inline-flex h-11 items-center gap-2 rounded-[8px] bg-[var(--btn-primary-bg)] px-6 text-[14px] font-medium text-[var(--btn-primary-text)] transition-[background-color] duration-150 hover:bg-[var(--btn-primary-hover)]"
          >
            Reload Newsstand
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
