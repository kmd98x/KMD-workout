"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { LogOut } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Top of every page: the KMD signature on the left (tap = home), the page's own buttons
 * and "log out" on the right. The page name is only there for screen
 * readers; the menu at the bottom already shows where you are.
 */
export function AppHeader({ title, children }: { title?: string; children?: ReactNode }) {
  const { signOut } = useAuthActions();
  return (
    <header className="flex min-h-11 items-center justify-between gap-3 pt-5 pb-6">
      {title && <h1 className="sr-only">{title}</h1>}
      <Link href="/" aria-label="Home" className="-m-1.5 p-1.5">
        {/* eslint-disable-next-line @next/next/no-img-element -- small static logo */}
        <img src="/kmd-logo.png" alt="KMD" width={46} height={40} className="h-auto w-11.5" />
      </Link>
      <div className="flex items-center gap-2">
        {children}
        <button
          type="button"
          onClick={() => void signOut()}
          aria-label="Uitloggen"
          title="Uitloggen"
          className="-mr-2 flex h-11 w-11 items-center justify-center text-muted hover:text-ink"
        >
          <LogOut className="h-5 w-5" strokeWidth={1.8} />
        </button>
      </div>
    </header>
  );
}
