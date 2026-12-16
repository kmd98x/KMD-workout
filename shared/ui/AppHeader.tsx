"use client";

import { UserRound } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { AccountSheet } from "@/features/account/AccountSheet";
import { useSheet } from "./SheetHost";

/**
 * Top of every page: the KMD logo (signature with silhouette) on the left (tap = home), the page's own buttons
 * and the account button (new password, log out) on the right. The page name is only there for screen
 * readers; the menu at the bottom already shows where you are.
 */
export function AppHeader({ title, children }: { title?: string; children?: ReactNode }) {
  const { push } = useSheet();
  return (
    <header className="flex min-h-11 items-center justify-between gap-3 pt-1 pb-6">
      {title && <h1 className="sr-only">{title}</h1>}
      <Link href="/" aria-label="Home" className="-m-1.5 p-1.5">
        {/* eslint-disable-next-line @next/next/no-img-element -- small static logo */}
        <img src="/kmd-logo-2.png" alt="KMD" width={68} height={80} className="h-20 w-auto" />
      </Link>
      <div className="flex items-center gap-2">
        {children}
        <button
          type="button"
          onClick={() => push("account", <AccountSheet />)}
          aria-label="Account: wachtwoord wijzigen of uitloggen"
          title="Account"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-2 text-muted hover:text-ink"
        >
          <UserRound className="h-5 w-5" strokeWidth={1.8} />
        </button>
      </div>
    </header>
  );
}
