"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function LoginForm({ onSignedIn }: { onSignedIn?: () => void } = {}) {
  const { signIn } = useAuthActions();
  const router = useRouter();
  // Only signing in: new accounts are made by the owner, not from the app.
  const flow = "signIn" as "signIn" | "signUp";
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        setSubmitting(true);
        const formData = new FormData(e.currentTarget);
        formData.set("flow", flow);
        signIn("password", formData)
          .then(() => {
            // Navigate explicitly instead of relying on proxy.ts's
            // authenticated-hits-/login redirect: that redirect races with
            // Convex Auth's own post-sign-in router-cache invalidation and
            // can leave the URL/history stuck on /login (home renders, but
            // usePathname() still reports /login, hiding BottomNav) until a
            // manual reload. A real client navigation avoids the race.
            if (onSignedIn) onSignedIn();
            else router.replace("/");
          })
          .catch(() => {
            setError(
              flow === "signIn"
                ? "Onjuist e-mailadres of wachtwoord."
                : "Account aanmaken lukt niet. Controleer de toegangscode, of probeer een ander e-mailadres."
            );
          })
          .finally(() => setSubmitting(false));
      }}
    >
      <div className="flex flex-col gap-1.5">
        <label className="text-[11px] font-medium text-muted" htmlFor="email">
          E-mailadres
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          className="w-full rounded-[6px] border border-transparent bg-surface-2 px-3.5 py-3 text-base text-ink outline-none focus:border-beige/60"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label className="text-[11px] font-medium text-muted" htmlFor="password">
          Wachtwoord
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          autoComplete={flow === "signIn" ? "current-password" : "new-password"}
          className="w-full rounded-[6px] border border-transparent bg-surface-2 px-3.5 py-3 text-base text-ink outline-none focus:border-beige/60"
        />
      </div>
      {flow === "signUp" && (
        <div className="flex flex-col gap-1.5">
          <label className="text-[11px] font-medium text-muted" htmlFor="signupCode">
            Toegangscode
          </label>
          <input
            id="signupCode"
            name="signupCode"
            type="password"
            required
            autoComplete="off"
            className="w-full rounded-[6px] border border-transparent bg-surface-2 px-3.5 py-3 text-base text-ink outline-none focus:border-beige/60"
          />
          <p className="text-[12px] text-muted-2">Een nieuw account kan alleen met de code van de eigenaar.</p>
        </div>
      )}
      {error && <p className="text-sm text-danger">{error}</p>}
      <button
        type="submit"
        disabled={submitting}
        className="mt-2 w-full rounded-[6px] bg-beige py-4 text-[13px] font-bold tracking-[0.12em] text-bg disabled:opacity-40"
      >
        {flow === "signIn" ? "Inloggen" : "Account aanmaken"}
      </button>
    </form>
  );
}
