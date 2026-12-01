"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ArrowLeft, ExternalLink, FileText } from "lucide-react";

interface AdobeViewerApis {
  gotoLocation: (pageNumber: number) => Promise<void>;
}

interface AdobeViewerInstance {
  getAPIs: () => Promise<AdobeViewerApis>;
}

interface AdobeDcView {
  previewFile: (
    content: {
      content: { location: { url: string } };
      metaData: { fileName: string };
    },
    config: Record<string, unknown>
  ) => Promise<AdobeViewerInstance>;
}

declare global {
  interface Window {
    AdobeDC?: {
      View: new (options: {
        clientId: string;
        divId: string;
      }) => AdobeDcView;
    };
  }
}

interface AdobePdfViewerProps {
  pdfUrl: string;
  fileName: string;
  currentPageNumber?: number;
  onBackToVector: () => void;
}

/**
 * Official Adobe PDF Embed API viewer (uses NEXT_PUBLIC_ADOBE_CLIENT_ID when
 * configured in Vercel / .env.local), with full-height iframe wrapper and
 * page synchronization with thumbnails and section tabs.
 */
export function AdobePdfViewer({
  pdfUrl,
  fileName,
  currentPageNumber = 1,
  onBackToVector,
}: AdobePdfViewerProps) {
  const containerId = `adobe-pdf-view-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const clientId = process.env.NEXT_PUBLIC_ADOBE_CLIENT_ID ?? "";
  const mountedRef = useRef(false);
  const apisRef = useRef<AdobeViewerApis | null>(null);
  const initialPageRef = useRef(currentPageNumber);
  const [sdkError, setSdkError] = useState<string | null>(null);

  useEffect(() => {
    initialPageRef.current = currentPageNumber;
  }, [currentPageNumber]);

  useEffect(() => {
    if (!clientId || !pdfUrl) return;
    mountedRef.current = true;
    apisRef.current = null;

    const scriptId = "adobe-pdf-embed-sdk";
    let scriptEl = document.getElementById(
      scriptId
    ) as HTMLScriptElement | null;

    function initViewer() {
      if (!mountedRef.current || !window.AdobeDC?.View) return;
      try {
        const view = new window.AdobeDC.View({
          clientId,
          divId: containerId,
        });
        const previewPromise = view.previewFile(
          {
            content: { location: { url: pdfUrl } },
            metaData: { fileName },
          },
          {
            embedMode: "FULL_WINDOW",
            defaultViewMode: "FIT_WIDTH",
            showDownloadPDF: true,
            showPrintPDF: true,
            showAnnotationTools: true,
            enableSearchAPIs: true,
          }
        );

        Promise.resolve(previewPromise)
          .then((adobeViewer) => adobeViewer?.getAPIs?.())
          .then((apis) => {
            if (!mountedRef.current || !apis) return;
            apisRef.current = apis;
            if (initialPageRef.current > 1) {
              void apis.gotoLocation(initialPageRef.current).catch(() => null);
            }
          })
          .catch(() => null);
      } catch {
        setSdkError(
          "Adobe PDF Embed failed to initialize for this domain. Check your Adobe Client ID domain allowlist."
        );
      }
    }

    if (window.AdobeDC?.View) {
      initViewer();
    } else {
      document.addEventListener("adobe_dc_view_sdk.ready", initViewer);
      if (!scriptEl) {
        scriptEl = document.createElement("script");
        scriptEl.id = scriptId;
        scriptEl.src = "https://documentservices.adobe.com/view-sdk/viewer.js";
        scriptEl.async = true;
        scriptEl.onerror = () =>
          setSdkError("Could not reach Adobe PDF Embed SDK script.");
        document.body.appendChild(scriptEl);
      }
    }

    return () => {
      mountedRef.current = false;
      apisRef.current = null;
      document.removeEventListener("adobe_dc_view_sdk.ready", initViewer);
    };
  }, [clientId, containerId, fileName, pdfUrl]);

  useEffect(() => {
    if (!apisRef.current || currentPageNumber < 1) return;
    void apisRef.current.gotoLocation(currentPageNumber).catch(() => null);
  }, [currentPageNumber]);

  if (!clientId || sdkError) {
    return (
      <div className="flex flex-1 items-center justify-center bg-[var(--bg-page)] p-6">
        <div className="max-w-lg rounded-[16px] border border-[var(--hairline-strong)] bg-[var(--bg-card)] p-6 shadow-[var(--shadow-card)] sm:p-8">
          <div className="flex items-center gap-2.5 text-[var(--accent)]">
            <FileText size={20} strokeWidth={1.5} aria-hidden="true" />
            <span className="font-mono text-[12px] font-medium uppercase tracking-wider">
              Adobe PDF Embed API Setup
            </span>
          </div>

          <h2 className="mt-3 font-serif text-[28px] leading-tight text-[var(--text-primary)]">
            {sdkError ? "Adobe Embed Domain Notice" : "Connect Your Adobe Client ID"}
          </h2>

          <p className="mt-3 text-[14px] leading-6 text-[var(--text-secondary)]">
            {sdkError ??
              "Adobe's official Acrobat Embed SDK requires a free Client ID bound to your deployment hostname."}
          </p>

          <ol className="mt-4 list-decimal space-y-2 pl-5 text-[13px] leading-5 text-[var(--text-secondary)]">
            <li>
              Generate a free key at Adobe Developer Console → PDF Embed API and
              bind your domain (`newsstand-psi.vercel.app`).
            </li>
            <li>
              Add{" "}
              <code className="rounded bg-[var(--bg-raised)] px-1.5 py-0.5 font-mono text-[12px] text-[var(--text-primary)]">
                NEXT_PUBLIC_ADOBE_CLIENT_ID
              </code>{" "}
              to Vercel Environment Variables and `.env.local`, then redeploy.
            </li>
          </ol>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onBackToVector}
              className="inline-flex h-10 items-center gap-2 rounded-[8px] bg-[var(--btn-primary-bg)] px-4 text-[13px] font-medium text-[var(--btn-primary-text)] hover:bg-[var(--btn-primary-hover)]"
            >
              <ArrowLeft size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>Use Built-In Vector PDF Reader</span>
            </button>
            <a
              href={pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-1.5 rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--bg-page)] px-4 text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
            >
              <span>Open PDF in Browser</span>
              <ExternalLink size={14} strokeWidth={1.5} aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-0 flex-1 overflow-hidden bg-[var(--bg-raised)]">
      <div id={containerId} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
