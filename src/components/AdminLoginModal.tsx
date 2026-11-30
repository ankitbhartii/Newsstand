"use client";

import { FormEvent, useState } from "react";
import { Lock, X } from "lucide-react";
import { encryptedFetchJson } from "@/lib/cryptoTransport";
import { useModalBehavior } from "@/lib/useModalBehavior";

interface AdminLoginModalProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated: (username: string) => void;
}

/** Sign-in modal for admin access to upload and manage newspaper issues. */
export function AdminLoginModal({
  open,
  onClose,
  onAuthenticated,
}: AdminLoginModalProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useModalBehavior(open, onClose, submitting);

  if (!open) {
    return null;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!username.trim() || !password) {
      setError("Enter both admin username and password");
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      const { ok, data } = await encryptedFetchJson<{
        authenticated?: boolean;
        username?: string;
        error?: string;
      }>("/api/admin/login", {
        method: "POST",
        body: { username: username.trim(), password },
      });

      if (!ok || !data.authenticated) {
        setError(data.error || "Invalid admin credentials");
        setSubmitting(false);
        return;
      }

      onAuthenticated(data.username || username.trim());
      setUsername("");
      setPassword("");
      setSubmitting(false);
      onClose();
    } catch {
      setError("Could not reach the authentication endpoint");
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-login-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
      className="animate-fade-in fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
    >
      <div className="animate-scale-up w-full max-w-md rounded-[16px] border border-[var(--hairline-strong)] bg-[var(--bg-card)] p-6 shadow-[0_24px_64px_rgba(0,0,0,0.4)]">
        <div className="flex items-center justify-between border-b border-[var(--hairline)] pb-4">
          <div className="flex items-center gap-2">
            <Lock
              size={16}
              strokeWidth={1.5}
              aria-hidden="true"
              className="text-[var(--accent)]"
            />
            <h2
              id="admin-login-title"
              className="text-[18px] font-medium text-[var(--text-primary)]"
            >
              Admin Sign In
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close admin sign in"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
          >
            <X size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        <p className="mt-4 text-[13px] leading-5 text-[var(--text-secondary)]">
          Sign in with an administrator account to upload, categorize, or remove
          newspaper issues. Readers can browse and read without signing in
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="admin-username"
              className="block text-[13px] font-medium text-[var(--text-secondary)]"
            >
              Username
            </label>
            <input
              id="admin-username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="admin"
              className="mt-2 h-10 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--bg-page)] px-3 text-[14px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="block text-[13px] font-medium text-[var(--text-secondary)]"
            >
              Password
            </label>
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-2 h-10 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--bg-page)] px-3 text-[14px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          {error && (
            <p role="alert" className="text-[13px] text-[var(--negative)]">
              {error}
            </p>
          )}

          <p className="font-mono text-[11px] text-[var(--text-muted)]">
            Local default: admin / admin123 (override via ADMIN_USERNAME and
            ADMIN_PASSWORD in .env.local)
          </p>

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
              disabled={submitting}
              className="inline-flex h-10 items-center rounded-[8px] bg-[var(--accent)] px-4 text-[13px] font-medium text-[var(--accent-text)] transition-[background-color] duration-150 hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              {submitting ? "Signing in..." : "Sign in"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
