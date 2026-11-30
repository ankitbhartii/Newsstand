"use client";

import { useEffect, useState } from "react";
import {
  BookOpen,
  Check,
  Copy,
  Highlighter,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import type { ReaderHighlight } from "@/data/epaper";

export interface WordSelectionTarget {
  word: string;
  context: string;
  pageId: string;
  x: number;
  y: number;
}

interface DictionaryDefinition {
  definition: string;
  example?: string;
}

interface DictionaryMeaning {
  partOfSpeech: string;
  definitions: DictionaryDefinition[];
  synonyms: string[];
}

interface DictionaryResult {
  phonetic?: string;
  meanings: DictionaryMeaning[];
}

interface LookupState {
  resolvedWord: string;
  result: DictionaryResult | null;
  error: string | null;
}

const dictionaryCache = new Map<
  string,
  { result: DictionaryResult | null; error: string | null }
>();

interface WordLookupPopoverProps {
  target: WordSelectionTarget;
  existingHighlight: ReaderHighlight | undefined;
  onClose: () => void;
  onSaveHighlight: (color: ReaderHighlight["color"], note: string) => void;
  onRemoveHighlight: (id: string) => void;
}

const HIGHLIGHT_OPTIONS: Array<{
  color: ReaderHighlight["color"];
  label: string;
  swatchClass: string;
}> = [
  { color: "amber", label: "Amber", swatchClass: "bg-amber-400" },
  { color: "cobalt", label: "Cobalt", swatchClass: "bg-blue-500" },
  { color: "sage", label: "Sage", swatchClass: "bg-emerald-500" },
];

/** Detailed Kindle-style word lookup card with full definitions, examples, synonyms, and page context. */
export function WordLookupPopover({
  target,
  existingHighlight,
  onClose,
  onSaveHighlight,
  onRemoveHighlight,
}: WordLookupPopoverProps) {
  const [lookupState, setLookupState] = useState<LookupState>({
    resolvedWord: "",
    result: null,
    error: null,
  });
  const [note, setNote] = useState(existingHighlight?.note ?? "");
  const [activeColor, setActiveColor] = useState<ReaderHighlight["color"]>(
    existingHighlight?.color ?? "amber"
  );
  const [copied, setCopied] = useState(false);

  const cleanWord = target.word
    .trim()
    .split(/\s+/)[0]
    .replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9'-]+$/g, "");

  const isLookupEligible = cleanWord.length >= 2;
  const loading = isLookupEligible && lookupState.resolvedWord !== cleanWord;
  const lookup =
    isLookupEligible && lookupState.resolvedWord === cleanWord
      ? lookupState.result
      : null;
  const lookupError =
    isLookupEligible && lookupState.resolvedWord === cleanWord
      ? lookupState.error
      : null;

  useEffect(() => {
    if (!isLookupEligible) {
      return;
    }

    const cacheKey = cleanWord.toLowerCase();
    const cached = dictionaryCache.get(cacheKey);
    if (cached) {
      queueMicrotask(() => {
        setLookupState({
          resolvedWord: cleanWord,
          result: cached.result,
          error: cached.error,
        });
      });
      return;
    }

    const controller = new AbortController();

    fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(
        cacheKey
      )}`,
      { signal: controller.signal }
    )
      .then((res) => {
        if (!res.ok) throw new Error("Not found");
        return res.json();
      })
      .then((data) => {
        const entry = Array.isArray(data) ? data[0] : null;
        if (!entry) {
          const miss = { result: null, error: "No dictionary entry found" };
          dictionaryCache.set(cacheKey, miss);
          setLookupState({ resolvedWord: cleanWord, ...miss });
          return;
        }

        const meanings: DictionaryMeaning[] = [];
        for (const m of entry.meanings ?? []) {
          const defs: DictionaryDefinition[] = (m.definitions ?? [])
            .slice(0, 3)
            .map((d: { definition?: string; example?: string }) => ({
              definition: d.definition ?? "",
              example: d.example,
            }))
            .filter((d: DictionaryDefinition) => Boolean(d.definition));

          if (defs.length > 0) {
            meanings.push({
              partOfSpeech: m.partOfSpeech ?? "",
              definitions: defs,
              synonyms: Array.isArray(m.synonyms) ? m.synonyms.slice(0, 6) : [],
            });
          }
        }

        const hit = {
          result: {
            phonetic:
              entry.phonetic ||
              entry.phonetics?.find((p: { text?: string }) => p.text)?.text,
            meanings,
          },
          error: null,
        };
        dictionaryCache.set(cacheKey, hit);
        setLookupState({ resolvedWord: cleanWord, ...hit });
      })
      .catch((err) => {
        if (err.name === "AbortError") return;
        setLookupState({
          resolvedWord: cleanWord,
          result: null,
          error: "Definition unavailable offline or not listed",
        });
      });

    return () => controller.abort();
  }, [cleanWord, isLookupEligible]);

  const cardWidth = 400;
  const clampedLeft =
    typeof window !== "undefined"
      ? Math.max(16, Math.min(window.innerWidth - cardWidth - 16, target.x - 180))
      : 16;
  const placeAbove =
    typeof window !== "undefined" && target.y > window.innerHeight * 0.55;
  const maxTop =
    typeof window !== "undefined" ? Math.max(68, window.innerHeight - 380) : 68;
  const topPos = placeAbove
    ? Math.max(68, target.y - 380)
    : Math.min(maxTop, target.y + 16);

  function handleSpeak() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(target.word);
    utterance.rate = 0.95;
    window.speechSynthesis.speak(utterance);
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(target.word);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-label={`Lookup for ${target.word}`}
      style={{ left: `${clampedLeft}px`, top: `${topPos}px` }}
      className="animate-craft-rise fixed z-50 w-[400px] max-w-[calc(100vw-32px)] rounded-[12px] border border-[var(--hairline-strong)] bg-[var(--bg-card)] p-4 shadow-[0_8px_24px_rgba(31,27,22,0.18)]"
    >
      <div className="flex items-start justify-between gap-2 border-b border-[var(--hairline)] pb-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <BookOpen
              size={15}
              strokeWidth={1.5}
              aria-hidden="true"
              className="shrink-0 text-[var(--accent)]"
            />
            <h3 className="truncate font-serif text-[24px] leading-none text-[var(--text-primary)]">
              {target.word}
            </h3>
          </div>
          {lookup?.phonetic && (
            <p className="mt-1 font-mono text-[12px] text-[var(--text-muted)]">
              {lookup.phonetic}
            </p>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleSpeak}
            aria-label="Pronounce word"
            title="Pronounce"
            className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
          >
            <Volume2 size={14} strokeWidth={1.5} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleCopy}
            aria-label="Copy text"
            title="Copy"
            className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
          >
            {copied ? (
              <Check size={14} strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <Copy size={14} strokeWidth={1.5} aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close lookup"
            className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
          >
            <X size={14} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="mt-3 max-h-64 space-y-4 overflow-y-auto pr-1 text-[13px] leading-5">
        {target.context && target.context !== target.word && (
          <div className="rounded-[8px] border border-[var(--hairline)] bg-[var(--bg-page)] p-3">
            <span className="block font-mono text-[11px] text-[var(--text-muted)]">
              Passage on page
            </span>
            <p className="mt-1 text-[13px] leading-5 text-[var(--text-primary)]">
              {target.context}
            </p>
          </div>
        )}

        {loading && (
          <p className="text-[var(--text-muted)]">Looking up full entry...</p>
        )}

        {!loading && lookup && lookup.meanings.length > 0 && (
          <div className="space-y-3">
            {lookup.meanings.map((m, mIdx) => (
              <div key={mIdx} className="space-y-2">
                {m.partOfSpeech && (
                  <span className="inline-block font-mono text-[11px] font-medium text-[var(--accent)]">
                    {m.partOfSpeech}
                  </span>
                )}
                <ol className="list-decimal space-y-2 pl-4 text-[var(--text-primary)]">
                  {m.definitions.map((d, dIdx) => (
                    <li key={dIdx} className="leading-5">
                      <span>{d.definition}</span>
                      {d.example && (
                        <p className="mt-1 border-l-2 border-[var(--hairline-strong)] pl-2 text-[12px] text-[var(--text-secondary)]">
                          &ldquo;{d.example}&rdquo;
                        </p>
                      )}
                    </li>
                  ))}
                </ol>
                {m.synonyms.length > 0 && (
                  <p className="text-[12px] text-[var(--text-muted)]">
                    <span className="font-medium text-[var(--text-secondary)]">
                      Synonyms:{" "}
                    </span>
                    {m.synonyms.join(", ")}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        {!loading && (!lookup || lookup.meanings.length === 0) && (
          <p className="text-[var(--text-muted)]">
            {lookupError ?? "Select a single English word for a detailed definition"}
          </p>
        )}
      </div>

      <div className="mt-4 border-t border-[var(--hairline)] pt-3">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--text-secondary)]">
            <Highlighter size={14} strokeWidth={1.5} aria-hidden="true" />
            Highlight &amp; note
          </span>
          <div className="flex items-center gap-2">
            {HIGHLIGHT_OPTIONS.map((opt) => (
              <button
                key={opt.color}
                type="button"
                onClick={() => {
                  setActiveColor(opt.color);
                  onSaveHighlight(opt.color, note);
                }}
                aria-label={`Highlight ${opt.label}`}
                className={`h-5 w-5 rounded-full ${opt.swatchClass} transition-transform duration-150 ${
                  activeColor === opt.color && existingHighlight
                    ? "ring-2 ring-[var(--text-primary)] ring-offset-2 ring-offset-[var(--bg-card)]"
                    : "opacity-80 hover:opacity-100"
                }`}
              />
            ))}
            {existingHighlight && (
              <button
                type="button"
                onClick={() => onRemoveHighlight(existingHighlight.id)}
                aria-label="Remove highlight"
                title="Remove highlight"
                className="inline-flex h-6 w-6 items-center justify-center rounded-[4px] text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--negative)]"
              >
                <Trash2 size={13} strokeWidth={1.5} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="mt-2 flex gap-2">
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Add a margin note"
            className="h-8 flex-1 rounded-[6px] border border-[var(--hairline-strong)] bg-[var(--bg-page)] px-2.5 text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => onSaveHighlight(activeColor, note)}
            className="inline-flex h-8 items-center rounded-[6px] bg-[var(--btn-primary-bg)] px-3 text-[12px] font-medium text-[var(--btn-primary-text)] hover:bg-[var(--btn-primary-hover)]"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
