"use client";

import { FormEvent, useState } from "react";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import {
  PUBLICATION_CATEGORIES,
  type EditionMetadataPatch,
  type EditionSummary,
  type PublicationCategory,
} from "@/data/epaper";
import { useModalBehavior } from "@/lib/useModalBehavior";

interface SectionRule {
  id: string;
  from: number;
  to: number;
  section: string;
}

interface EditEditionModalProps {
  edition: EditionSummary | null;
  onClose: () => void;
  onSave: (editionId: string, patch: EditionMetadataPatch) => Promise<void>;
}

/** Admin modal for editing publication metadata, date, category, and section ranges. */
export function EditEditionModal({
  edition,
  onClose,
  onSave,
}: EditEditionModalProps) {
  const [publication, setPublication] = useState(edition?.publication ?? "");
  const [category, setCategory] = useState<PublicationCategory>(
    edition?.category ?? "National Dailies"
  );
  const [name, setName] = useState(edition?.name ?? "");
  const [date, setDate] = useState(edition?.date ?? "");
  const [applySections, setApplySections] = useState(false);
  const [rules, setRules] = useState<SectionRule[]>([
    { id: "ed-1", from: 1, to: 1, section: "Front Page" },
    { id: "ed-2", from: 2, to: 10, section: "National" },
  ]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useModalBehavior(Boolean(edition), onClose, saving);

  if (!edition) {
    return null;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!edition) return;
    if (!publication.trim()) {
      setError("Publication name is required");
      return;
    }

    setError(null);
    setSaving(true);
    try {
      await onSave(edition.id, {
        publication: publication.trim(),
        category,
        name: name.trim() || edition.name,
        city: name.trim() || edition.city,
        date,
        sectionRules: applySections
          ? rules.map(({ from, to, section }) => ({ from, to, section }))
          : undefined,
      });
      onClose();
    } catch {
      setError("Could not save changes");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-edition-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
      className="animate-fade-in fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
    >
      <div className="animate-scale-up max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[16px] border border-[var(--hairline-strong)] bg-[var(--bg-card)] p-6 shadow-[0_24px_64px_rgba(0,0,0,0.4)]">
        <div className="flex items-center justify-between border-b border-[var(--hairline)] pb-4">
          <div className="flex items-center gap-2">
            <Pencil
              size={15}
              strokeWidth={1.5}
              aria-hidden="true"
              className="text-[var(--accent)]"
            />
            <h2
              id="edit-edition-title"
              className="text-[18px] font-medium text-[var(--text-primary)]"
            >
              Edit issue details
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close edit dialog"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
          >
            <X size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-publication"
                className="block text-[13px] font-medium text-[var(--text-secondary)]"
              >
                Publication name
              </label>
              <input
                id="edit-publication"
                type="text"
                value={publication}
                onChange={(e) => setPublication(e.target.value)}
                className="mt-2 h-10 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--bg-page)] px-3 text-[14px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="edit-category"
                className="block text-[13px] font-medium text-[var(--text-secondary)]"
              >
                Category
              </label>
              <select
                id="edit-category"
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as PublicationCategory)
                }
                className="mt-2 h-10 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--bg-page)] px-3 text-[14px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              >
                {PUBLICATION_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-name"
                className="block text-[13px] font-medium text-[var(--text-secondary)]"
              >
                Edition / Issue label
              </label>
              <input
                id="edit-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-2 h-10 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--bg-page)] px-3 text-[14px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="edit-date"
                className="block text-[13px] font-medium text-[var(--text-secondary)]"
              >
                Publication date
              </label>
              <input
                id="edit-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-2 h-10 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--bg-page)] px-3 font-mono text-[13px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-[12px] border border-[var(--hairline)] bg-[var(--bg-page)] p-3">
            <label className="flex items-center gap-2 text-[13px] font-medium text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={applySections}
                onChange={(e) => setApplySections(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              <span>Re-map section page ranges</span>
            </label>

            {applySections && (
              <div className="mt-3 space-y-2">
                {rules.map((rule) => (
                  <div key={rule.id} className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      value={rule.from}
                      onChange={(e) =>
                        setRules((prev) =>
                          prev.map((r) =>
                            r.id === rule.id
                              ? { ...r, from: Number(e.target.value) || 1 }
                              : r
                          )
                        )
                      }
                      className="h-8 w-16 rounded-[6px] border border-[var(--hairline-strong)] bg-[var(--bg-card)] px-2 font-mono text-[12px] tabular-nums"
                    />
                    <span className="font-mono text-[12px] text-[var(--text-muted)]">
                      –
                    </span>
                    <input
                      type="number"
                      min={1}
                      value={rule.to}
                      onChange={(e) =>
                        setRules((prev) =>
                          prev.map((r) =>
                            r.id === rule.id
                              ? { ...r, to: Number(e.target.value) || 1 }
                              : r
                          )
                        )
                      }
                      className="h-8 w-16 rounded-[6px] border border-[var(--hairline-strong)] bg-[var(--bg-card)] px-2 font-mono text-[12px] tabular-nums"
                    />
                    <input
                      type="text"
                      value={rule.section}
                      onChange={(e) =>
                        setRules((prev) =>
                          prev.map((r) =>
                            r.id === rule.id
                              ? { ...r, section: e.target.value }
                              : r
                          )
                        )
                      }
                      className="h-8 flex-1 rounded-[6px] border border-[var(--hairline-strong)] bg-[var(--bg-card)] px-2.5 text-[13px]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setRules((prev) =>
                          prev.filter((r) => r.id !== rule.id)
                        )
                      }
                      aria-label="Remove section rule"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--negative)]"
                    >
                      <Trash2 size={14} strokeWidth={1.5} aria-hidden="true" />
                    </button>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={() =>
                    setRules((prev) => {
                      const lastTo = prev[prev.length - 1]?.to ?? 0;
                      return [
                        ...prev,
                        {
                          id: `ed-${Date.now()}`,
                          from: lastTo + 1,
                          to: lastTo + 4,
                          section: "Business",
                        },
                      ];
                    })
                  }
                  className="inline-flex h-7 items-center gap-1 rounded-[6px] border border-[var(--hairline)] bg-[var(--bg-card)] px-2 text-[12px] text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
                >
                  <Plus size={13} strokeWidth={1.5} aria-hidden="true" />
                  <span>Add range</span>
                </button>
              </div>
            )}
          </div>

          {error && (
            <p role="alert" className="text-[13px] text-[var(--negative)]">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 items-center rounded-[8px] border border-[var(--hairline)] bg-[var(--bg-page)] px-4 text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-10 items-center rounded-[8px] bg-[var(--accent)] px-4 text-[13px] font-medium text-[var(--accent-text)] transition-[background-color] duration-150 hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
