"use client";

import { useState, type FormEvent } from "react";
import { Eye, EyeSlash, LockKey, ShieldCheck, WarningCircle } from "@phosphor-icons/react";

export function LoginForm({ nextPath }: { nextPath: string }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        signal: AbortSignal.timeout(30000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      const payload = (await res.json().catch(() => null)) as {
        success?: boolean;
        message?: string;
      } | null;

      if (!res.ok || !payload?.success) {
        setErrorMessage(payload?.message || "Unable to sign in. Verify your credentials.");
        setIsSubmitting(false);
        return;
      }

      // Session changes must discard Next's preserved page state, including credentials.
      const target = new URL("/dashboard", window.location.origin);
      if (nextPath.startsWith("/") && !nextPath.startsWith("//") && !nextPath.includes("\\")) {
        const requested = new URL(nextPath, target);
        if (requested.origin === target.origin) target.href = requested.href;
      }
      setPassword("");
      window.location.replace(target.href);
    } catch (error) {
      setErrorMessage(error instanceof DOMException && error.name === "TimeoutError"
        ? "Sign-in timed out. Check your connection and try again."
        : "Network error while contacting authentication server. Please try again.");
      setIsSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      method="POST"
      action="/api/auth/login"
      aria-labelledby="login-heading"
      className="bg-white border border-[var(--gov-border)] rounded-md shadow-sm p-6 sm:p-8"
    >
      <div className="flex items-center gap-2.5 pb-4 border-b border-[var(--gov-border-subtle)]">
        <span className="inline-flex h-9 w-9 items-center justify-center rounded bg-[#eff6ff] text-[#1e3a8a] border border-blue-200">
          <LockKey size={20} weight="bold" aria-hidden="true" />
        </span>
        <div>
          <h2 id="login-heading" className="text-lg font-bold text-slate-900">
            Official Personnel Sign In
          </h2>
          <p className="text-xs text-slate-600">
            Authenticate with your allotted Police Station Username &amp; Password
          </p>
        </div>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded border border-red-300 bg-[#fef2f2] px-3.5 py-3 text-sm text-[#991b1b]"
        >
          <WarningCircle size={18} weight="fill" className="shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      <div className="mt-5 space-y-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="username" className="text-sm font-semibold text-slate-800">
            Official Username <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <input
            id="username"
            name="username"
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="next"
            required
            aria-describedby="username-hint"
            className="w-full min-h-[44px] rounded border border-slate-400 bg-white px-3.5 py-2 text-base text-slate-900 placeholder:text-slate-400"
            placeholder="Enter your username"
          />
          <span id="username-hint" className="text-xs text-slate-600">
            Case-insensitive service username issued by State Admin.
          </span>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="password" className="text-sm font-semibold text-slate-800">
            Password <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <div className="relative flex items-center">
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              enterKeyHint="done"
              required
              aria-describedby="password-hint"
              className="w-full min-h-[44px] rounded border border-slate-400 bg-white pl-3.5 pr-12 py-2 text-base text-slate-900"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-pressed={showPassword}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-1.5 inline-flex h-9 w-9 items-center justify-center rounded text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              {showPassword ? (
                <EyeSlash size={18} aria-hidden="true" />
              ) : (
                <Eye size={18} aria-hidden="true" />
              )}
            </button>
          </div>
          <span id="password-hint" className="text-xs text-slate-600">
            5 consecutive failed attempts lock the account for 15 minutes.
          </span>
        </div>
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        aria-busy={isSubmitting}
        className="mt-6 w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded bg-[#1e3a8a] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#172554] disabled:cursor-wait disabled:bg-[#334e8c] transition-colors cursor-pointer"
      >
        <ShieldCheck size={18} weight="bold" aria-hidden="true" />
        <span>{isSubmitting ? "Verifying Credentials..." : "Sign In to e-Malkhana"}</span>
      </button>
    </form>
  );
}
