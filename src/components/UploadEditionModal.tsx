"use client";

import { FormEvent, useRef, useState } from "react";
import { AlertTriangle, FileUp, Plus, Trash2, X } from "lucide-react";
import {
  PUBLICATION_CATEGORIES,
  SUGGESTED_MAGAZINES,
  SUGGESTED_PUBLICATIONS,
  type NewspaperEdition,
  type PublicationCategory,
  type ServerStorageStatus,
} from "@/data/epaper";
import { inspectPdfForUpload, prepareImagePages } from "@/lib/pdfLoader";
import { useModalBehavior } from "@/lib/useModalBehavior";

export interface PreparedUploadSubmission {
  edition: NewspaperEdition;
  pdfFile?: File;
  thumbnailBlobs?: Array<{ pageNumber: number; blob: Blob }>;
  imageAssets?: Array<{
    pageNumber: number;
    imageBlob: Blob;
    thumbnailBlob: Blob;
  }>;
}

interface SectionRangeRule {
  id: string;
  from: number;
  to: number;
  section: string;
}

type FormatKind = "newspaper" | "magazine";

interface UploadEditionModalProps {
  open: boolean;
  storageStatus?: ServerStorageStatus | null;
  existingPublications?: Array<{
    name: string;
    category: PublicationCategory;
  }>;
  onClose: () => void;
  onEditionCreated: (
    payload: PreparedUploadSubmission,
    onUploadProgress?: (message: string) => void
  ) => Promise<void>;
}

const NEWSPAPER_DEFAULT_RULES: SectionRangeRule[] = [
  { id: "np-1", from: 1, to: 1, section: "Front Page" },
  { id: "np-2", from: 2, to: 4, section: "National" },
];

const MAGAZINE_DEFAULT_RULES: SectionRangeRule[] = [
  { id: "mag-1", from: 1, to: 1, section: "Cover" },
  { id: "mag-2", from: 2, to: 6, section: "Features" },
  { id: "mag-3", from: 7, to: 12, section: "Essays & Culture" },
];

function getTodayIsoLocal(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Admin modal for publishing a Newspaper or Magazine issue with custom names and section mapping. */
export function UploadEditionModal({
  open,
  storageStatus,
  existingPublications = [],
  onClose,
  onEditionCreated,
}: UploadEditionModalProps) {
  const pubInputRef = useRef<HTMLInputElement>(null);
  const [formatKind, setFormatKind] = useState<FormatKind>("newspaper");
  const [publication, setPublication] = useState("The Hindu");
  const [isCustomPublication, setIsCustomPublication] = useState(false);
  const [category, setCategory] =
    useState<PublicationCategory>("National Dailies");
  const [editionName, setEditionName] = useState("Morning Edition");
  const [issueDate, setIssueDate] = useState(getTodayIsoLocal);
  const [sectionLabel, setSectionLabel] = useState("General");
  const [sectionRules, setSectionRules] = useState<SectionRangeRule[]>(
    NEWSPAPER_DEFAULT_RULES
  );
  const [files, setFiles] = useState<File[]>([]);
  const [draggingOver, setDraggingOver] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useModalBehavior(open, onClose, loading);

  if (!open) {
    return null;
  }

  function handleSwitchFormat(nextFormat: FormatKind) {
    setFormatKind(nextFormat);
    setIsCustomPublication(false);
    if (nextFormat === "magazine") {
      setPublication("The Economist");
      setCategory("Magazines");
      setEditionName("December 2026");
      setSectionLabel("Articles");
      setSectionRules(MAGAZINE_DEFAULT_RULES);
    } else {
      setPublication("The Hindu");
      setCategory("National Dailies");
      setEditionName("Morning Edition");
      setSectionLabel("General");
      setSectionRules(NEWSPAPER_DEFAULT_RULES);
    }
  }

  const basePresets =
    formatKind === "magazine" ? SUGGESTED_MAGAZINES : SUGGESTED_PUBLICATIONS;

  const customFromLibrary = existingPublications.filter((p) =>
    formatKind === "magazine"
      ? p.category === "Magazines"
      : p.category !== "Magazines"
  );

  const mergedQuickSelect = Array.from(
    new Map(
      [...basePresets, ...customFromLibrary].map((p) => [
        p.name.toLowerCase(),
        p,
      ])
    ).values()
  );

  function resolveSectionForPage(pageNumber: number): string {
    const match = sectionRules.find(
      (r) =>
        pageNumber >= r.from && pageNumber <= r.to && r.section.trim() !== ""
    );
    return match ? match.section.trim() : sectionLabel.trim() || "Main Issue";
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (files.length === 0) {
      setError("Select a PDF file or one or more page images");
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const firstFile = files[0];
      const isPdf =
        firstFile.type === "application/pdf" ||
        firstFile.name.toLowerCase().endsWith(".pdf");

      const trimmedPublication =
        publication.trim() || firstFile.name.replace(/\.[^.]+$/, "");

      const editionMeta: NewspaperEdition = {
        id: `uploaded-${Date.now()}`,
        publication: trimmedPublication,
        category,
        name:
          editionName.trim() ||
          (formatKind === "magazine" ? "Latest Issue" : "Morning Edition"),
        city:
          editionName.trim() ||
          (formatKind === "magazine" ? "Magazine" : "Uploaded"),
        date: issueDate,
        isUploaded: true,
        sourceFileName: firstFile.name,
        pages: [],
      };

      if (isPdf) {
        const preparedPdf = await inspectPdfForUpload(
          firstFile,
          sectionLabel.trim(),
          (current, total) =>
            setProgress(`Indexing PDF page ${current} of ${total}`)
        );

        if (preparedPdf.pages.length === 0) {
          setError("No readable pages were found in the selected PDF");
          setLoading(false);
          return;
        }

        editionMeta.pages = preparedPdf.pages.map((p) => ({
          ...p,
          section: resolveSectionForPage(p.pageNumber),
        }));

        await onEditionCreated(
          {
            edition: editionMeta,
            pdfFile: preparedPdf.pdfFile,
            thumbnailBlobs: preparedPdf.thumbnailBlobs,
          },
          (msg) => setProgress(msg)
        );
      } else {
        const preparedImages = await prepareImagePages(
          files,
          sectionLabel.trim(),
          (current, total) =>
            setProgress(`Optimizing image ${current} of ${total}`)
        );

        if (preparedImages.length === 0) {
          setError("No readable images were selected");
          setLoading(false);
          return;
        }

        editionMeta.pages = preparedImages.map((item) => ({
          ...item.page,
          section: resolveSectionForPage(item.page.pageNumber),
        }));

        await onEditionCreated(
          {
            edition: editionMeta,
            imageAssets: preparedImages.map((item) => ({
              pageNumber: item.page.pageNumber,
              imageBlob: item.imageBlob,
              thumbnailBlob: item.thumbnailBlob,
            })),
          },
          (msg) => setProgress(msg)
        );
      }

      setFiles([]);
      setProgress(null);
      setLoading(false);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : "Could not read or upload the selected PDF or image files"
      );
      setProgress(null);
      setLoading(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
      className="animate-fade-in fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
    >
      <div className="animate-scale-up subtle-scrollbar max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-[16px] border border-[var(--hairline-strong)] bg-[var(--bg-card)] p-6 shadow-[0_24px_64px_rgba(0,0,0,0.4)]">
        <div className="flex items-center justify-between border-b border-[var(--hairline)] pb-4">
          <h2
            id="upload-modal-title"
            className="text-[20px] font-medium text-[var(--text-primary)]"
          >
            Publish {formatKind === "magazine" ? "magazine" : "newspaper"}{" "}
            issue
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close upload dialog"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
          >
            <X size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        {storageStatus && !storageStatus.persistent && (
          <div
            role="status"
            className="mt-4 flex items-start gap-2.5 rounded-[10px] border border-amber-500/40 bg-amber-500/10 p-3 text-[12px] leading-5 text-amber-300"
          >
            <AlertTriangle
              size={16}
              strokeWidth={1.5}
              aria-hidden="true"
              className="mt-0.5 shrink-0 text-amber-400"
            />
            <div>
              <span className="font-medium text-amber-200">
                Vercel Blob storage not connected:
              </span>{" "}
              This deployment is falling back to temporary{" "}
              <code className="rounded bg-black/30 px-1 font-mono">/tmp</code>{" "}
              storage, so page images may return 404 across serverless
              instances or reset on redeploy. Connect a Public Blob Store (
              <code className="rounded bg-black/30 px-1 font-mono">
                BLOB_READ_WRITE_TOKEN
              </code>{" "}
              or{" "}
              <code className="rounded bg-black/30 px-1 font-mono">
                BLOB_STORE_ID
              </code>
              ) in Vercel Dashboard → Storage, then redeploy.
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="inline-flex rounded-[8px] border border-[var(--hairline)] bg-[var(--bg-page)] p-1">
            {(["newspaper", "magazine"] as const).map((kind) => {
              const active = formatKind === kind;
              return (
                <button
                  key={kind}
                  type="button"
                  onClick={() => handleSwitchFormat(kind)}
                  className={`h-8 rounded-[6px] px-3 text-[13px] font-medium capitalize transition-[background-color,color] duration-150 ${
                    active
                      ? "bg-[var(--bg-card)] text-[var(--accent)] shadow-[var(--shadow-card)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {kind}
                </button>
              );
            })}
          </div>

          <div>
            <span className="block text-[12px] text-[var(--text-muted)]">
              Quick-select {formatKind} or write custom name
            </span>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {mergedQuickSelect.map((item) => {
                const isSelected =
                  !isCustomPublication && publication === item.name;
                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => {
                      setIsCustomPublication(false);
                      setPublication(item.name);
                      setCategory(item.category);
                    }}
                    className={`h-7 rounded-[6px] border px-2.5 text-[12px] transition-[background-color,color,border-color] duration-150 ${
                      isSelected
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] font-medium text-[var(--accent)]"
                        : "border-[var(--hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {item.name}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  setIsCustomPublication(true);
                  setPublication("");
                  setTimeout(() => pubInputRef.current?.focus(), 0);
                }}
                className={`inline-flex h-7 items-center gap-1 rounded-[6px] border px-2.5 text-[12px] transition-[background-color,color,border-color] duration-150 ${
                  isCustomPublication
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] font-medium text-[var(--accent)]"
                    : "border-dashed border-[var(--hairline-strong)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Plus size={12} strokeWidth={1.5} aria-hidden="true" />
                <span>Custom name</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="upload-publication-name"
                className="block text-[13px] font-medium text-[var(--text-secondary)]"
              >
                {formatKind === "magazine"
                  ? "Magazine name"
                  : "Publication name"}
              </label>
              <input
                ref={pubInputRef}
                id="upload-publication-name"
                type="text"
                value={publication}
                onChange={(e) => {
                  setPublication(e.target.value);
                  setIsCustomPublication(
                    !mergedQuickSelect.some((p) => p.name === e.target.value)
                  );
                }}
                placeholder={
                  formatKind === "magazine"
                    ? "Write any magazine name"
                    : "Write any publication name"
                }
                className="mt-2 h-10 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--bg-page)] px-3 text-[14px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="upload-category"
                className="block text-[13px] font-medium text-[var(--text-secondary)]"
              >
                Category
              </label>
              <select
                id="upload-category"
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="upload-edition-name"
                className="block text-[13px] font-medium text-[var(--text-secondary)]"
              >
                {formatKind === "magazine"
                  ? "Issue / Volume"
                  : "Edition / City"}
              </label>
              <input
                id="upload-edition-name"
                type="text"
                value={editionName}
                onChange={(e) => setEditionName(e.target.value)}
                className="mt-2 h-10 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--bg-page)] px-3 text-[14px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="upload-issue-date"
                className="block text-[13px] font-medium text-[var(--text-secondary)]"
              >
                Publication date
              </label>
              <input
                id="upload-issue-date"
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="mt-2 h-10 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--bg-page)] px-3 font-mono text-[13px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="upload-section-label"
                className="block text-[13px] font-medium text-[var(--text-secondary)]"
              >
                Fallback section
              </label>
              <input
                id="upload-section-label"
                type="text"
                value={sectionLabel}
                onChange={(e) => setSectionLabel(e.target.value)}
                className="mt-2 h-10 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--bg-page)] px-3 text-[14px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-[12px] border border-[var(--hairline)] bg-[var(--bg-page)] p-3">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-medium text-[var(--text-secondary)]">
                Section page mapping
              </span>
              <button
                type="button"
                onClick={() =>
                  setSectionRules((prev) => {
                    const lastTo = prev[prev.length - 1]?.to ?? 0;
                    return [
                      ...prev,
                      {
                        id: `rule-${Date.now()}`,
                        from: lastTo + 1,
                        to: lastTo + 4,
                        section:
                          formatKind === "magazine" ? "Reviews" : "Business",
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

            <div className="mt-2 space-y-2">
              {sectionRules.map((rule) => (
                <div key={rule.id} className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    value={rule.from}
                    onChange={(e) =>
                      setSectionRules((prev) =>
                        prev.map((r) =>
                          r.id === rule.id
                            ? { ...r, from: Number(e.target.value) || 1 }
                            : r
                        )
                      )
                    }
                    aria-label="From page"
                    className="h-8 w-16 rounded-[6px] border border-[var(--hairline-strong)] bg-[var(--bg-card)] px-2 font-mono text-[12px] tabular-nums text-[var(--text-primary)]"
                  />
                  <span className="font-mono text-[12px] text-[var(--text-muted)]">
                    –
                  </span>
                  <input
                    type="number"
                    min={1}
                    value={rule.to}
                    onChange={(e) =>
                      setSectionRules((prev) =>
                        prev.map((r) =>
                          r.id === rule.id
                            ? { ...r, to: Number(e.target.value) || 1 }
                            : r
                        )
                      )
                    }
                    aria-label="To page"
                    className="h-8 w-16 rounded-[6px] border border-[var(--hairline-strong)] bg-[var(--bg-card)] px-2 font-mono text-[12px] tabular-nums text-[var(--text-primary)]"
                  />
                  <input
                    type="text"
                    value={rule.section}
                    onChange={(e) =>
                      setSectionRules((prev) =>
                        prev.map((r) =>
                          r.id === rule.id
                            ? { ...r, section: e.target.value }
                            : r
                        )
                      )
                    }
                    placeholder="Section name"
                    className="h-8 flex-1 rounded-[6px] border border-[var(--hairline-strong)] bg-[var(--bg-card)] px-2.5 text-[13px] text-[var(--text-primary)]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setSectionRules((prev) =>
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
            </div>
          </div>

          <div>
            <label
              htmlFor="upload-file-input"
              onDragOver={(e) => {
                e.preventDefault();
                setDraggingOver(true);
              }}
              onDragLeave={() => setDraggingOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDraggingOver(false);
                const dropped = Array.from(e.dataTransfer.files);
                if (dropped.length > 0) {
                  setFiles(dropped);
                  setError(null);
                }
              }}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-[12px] border border-dashed px-4 py-6 text-center transition-[border-color,background-color] duration-150 ${
                draggingOver
                  ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                  : "border-[var(--hairline-strong)] bg-[var(--bg-page)] hover:border-[var(--accent)] hover:bg-[var(--bg-raised)]"
              }`}
            >
              <FileUp
                size={20}
                strokeWidth={1.5}
                aria-hidden="true"
                className="text-[var(--text-muted)]"
              />
              <span className="mt-2 text-[14px] font-medium text-[var(--text-primary)]">
                Drop or choose PDF or page images
              </span>
              <span className="mt-1 text-[12px] text-[var(--text-muted)]">
                Images are stored as separate assets on the server
              </span>
              <input
                id="upload-file-input"
                type="file"
                accept="application/pdf,image/*"
                multiple
                onChange={(e) => {
                  const picked = e.target.files ? Array.from(e.target.files) : [];
                  setFiles(picked);
                  setError(null);
                }}
                className="sr-only"
              />
            </label>

            {files.length > 0 && (
              <p className="mt-2 font-mono text-[12px] text-[var(--text-secondary)]">
                {files.length === 1
                  ? files[0].name
                  : `${files.length} image files selected`}
              </p>
            )}
          </div>

          {progress && (
            <p className="font-mono text-[12px] text-[var(--accent)]">
              {progress}
            </p>
          )}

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
              disabled={loading}
              className="inline-flex h-10 items-center rounded-[8px] bg-[var(--accent)] px-4 text-[13px] font-medium text-[var(--accent-text)] transition-[background-color] duration-150 hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              {loading ? "Processing issue..." : "Publish to Newsstand"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
