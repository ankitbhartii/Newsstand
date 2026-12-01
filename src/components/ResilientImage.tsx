"use client";

import { useState } from "react";
import { ImageOff, RefreshCw } from "lucide-react";

interface ResilientImageProps {
  src: string;
  fallbackSrc?: string;
  alt: string;
  className?: string;
  loading?: "eager" | "lazy";
  decoding?: "async" | "sync" | "auto";
  draggable?: boolean;
  fallbackLabel?: string;
  fallbackClassName?: string;
  allowRetryButton?: boolean;
}

interface ImageLoadState {
  sourceKey: string;
  attempt: number;
  usingFallback: boolean;
  failed: boolean;
}

const MAX_RETRIES = 2;

function appendRetryParam(url: string, retryNum: number): string {
  if (!url || url.startsWith("data:") || url.startsWith("blob:")) {
    return url;
  }
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}retry=${retryNum}`;
}

/**
 * Image component with automatic retry on transient serverless/CDN errors,
 * optional secondary URL fallback, and a styled error card when unavailable.
 */
export function ResilientImage({
  src,
  fallbackSrc,
  alt,
  className = "",
  loading = "lazy",
  decoding = "async",
  draggable,
  fallbackLabel,
  fallbackClassName = "",
  allowRetryButton = false,
}: ResilientImageProps) {
  const sourceKey = `${src}|${fallbackSrc ?? ""}`;
  const [state, setState] = useState<ImageLoadState>({
    sourceKey,
    attempt: 0,
    usingFallback: false,
    failed: false,
  });

  const activeState =
    state.sourceKey === sourceKey
      ? state
      : { sourceKey, attempt: 0, usingFallback: false, failed: false };

  const baseUrl =
    activeState.usingFallback && fallbackSrc ? fallbackSrc : src;
  const resolvedSrc =
    activeState.attempt > 0
      ? appendRetryParam(baseUrl, activeState.attempt)
      : baseUrl;

  function handleError() {
    setState((prev) => {
      const current =
        prev.sourceKey === sourceKey
          ? prev
          : { sourceKey, attempt: 0, usingFallback: false, failed: false };

      if (current.attempt < MAX_RETRIES) {
        return { ...current, attempt: current.attempt + 1 };
      }
      if (!current.usingFallback && fallbackSrc && fallbackSrc !== src) {
        return {
          sourceKey,
          attempt: 0,
          usingFallback: true,
          failed: false,
        };
      }
      return { ...current, failed: true };
    });
  }

  if (activeState.failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center gap-2 bg-[var(--bg-page)] p-4 text-center text-[var(--text-muted)] ${fallbackClassName}`}
      >
        <ImageOff size={20} strokeWidth={1.5} aria-hidden="true" />
        <span className="font-mono text-[11px] leading-4">
          {fallbackLabel || alt}
        </span>
        {allowRetryButton && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setState({
                sourceKey,
                attempt: 1,
                usingFallback: false,
                failed: false,
              });
            }}
            className="mt-1 inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[var(--hairline-strong)] bg-[var(--bg-card)] px-3 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
          >
            <RefreshCw size={12} strokeWidth={1.5} aria-hidden="true" />
            <span>Retry</span>
          </button>
        )}
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={resolvedSrc}
      alt={alt}
      loading={loading}
      decoding={decoding}
      draggable={draggable}
      onError={handleError}
      className={className}
    />
  );
}
