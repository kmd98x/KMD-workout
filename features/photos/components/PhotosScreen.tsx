"use client";

import { useAction, useMutation, useQuery } from "convex/react";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/convex/_generated/api";
import { AppHeader } from "@/shared/ui/AppHeader";
import { useSheet } from "@/shared/ui/SheetHost";
import { PhotoGallery } from "./PhotoGallery";
import { PinPad } from "./PinPad";
import { PinSetup } from "./PinSetup";
import { ResetPinSheet } from "./ResetPinSheet";

/** Locks again by itself after this long, even while the screen is open. */
const AUTO_LOCK_MS = 30 * 60 * 1000;

const clock = (ts: number) =>
  new Date(ts).toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" });

/**
 * "Voortgangsfoto's": before/after photos behind a PIN. The key that opens
 * them lives only in this screen's memory, so leaving the screen, switching
 * apps, reloading or 30 minutes passing all lock them again.
 */
export function PhotosScreen() {
  const status = useQuery(api.photos.status);
  const unlock = useAction(api.photos.unlock);
  const lockMutation = useMutation(api.photos.lock);
  const { push, closeAll } = useSheet();

  const [key, setKey] = useState<string | null>(null);
  const [changingPin, setChangingPin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const keyRef = useRef<string | null>(null);
  // True while the phone's camera or photo picker is open: that briefly
  // hides the page, which must not lock the photos.
  const pickingRef = useRef(false);

  useEffect(() => {
    keyRef.current = key;
  }, [key]);

  const lockNow = useCallback(() => {
    const k = keyRef.current;
    if (!k) return;
    keyRef.current = null;
    setKey(null);
    setChangingPin(false);
    closeAll();
    void lockMutation({ key: k });
  }, [closeAll, lockMutation]);

  // Lock when the app goes to the background, and after AUTO_LOCK_MS.
  useEffect(() => {
    if (!key) return;
    const onVisibility = () => {
      if (document.visibilityState === "hidden" && !pickingRef.current) lockNow();
      if (document.visibilityState === "visible") pickingRef.current = false;
    };
    document.addEventListener("visibilitychange", onVisibility);
    const timer = window.setTimeout(lockNow, AUTO_LOCK_MS);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearTimeout(timer);
    };
  }, [key, lockNow]);

  // Leaving the screen locks them too.
  useEffect(
    () => () => {
      const k = keyRef.current;
      if (k) void lockMutation({ key: k });
    },
    [lockMutation],
  );

  const tryPin = async (pin: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await unlock({ pin });
      if (res.ok) {
        setKey(res.key);
        setAttempt((a) => a + 1);
        return;
      }
      // When it has to wait, the status below says until when.
      setError(
        res.lockedUntil
          ? null
          : res.triesLeft === 1
            ? "Onjuiste pincode. Nog 1 poging, daarna moet je even wachten."
            : `Onjuiste pincode. Nog ${res.triesLeft} pogingen.`,
      );
    } catch {
      setError("Dat lukte niet. Controleer je verbinding en probeer het opnieuw.");
    } finally {
      setBusy(false);
      setAttempt((a) => a + 1);
    }
  };

  // After too many wrong tries the pad waits; check the clock now and then.
  const lockedUntil = status?.lockedUntil ?? null;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!lockedUntil) return;
    const t = window.setInterval(() => setNow(Date.now()), 5000);
    return () => window.clearInterval(t);
  }, [lockedUntil]);
  const waiting = lockedUntil && lockedUntil > now ? lockedUntil : null;

  return (
    <div className="pt-2">
      <AppHeader title="Voortgangsfoto's" />
      <Link
        href="/stats"
        className="-mt-2 mb-5 inline-flex items-center gap-1.5 py-1 text-[14px] text-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={1.8} aria-hidden />
        Lichaam
      </Link>

      {status === undefined || status === null ? (
        <div className="mx-auto h-110 max-w-80 animate-pulse rounded-card bg-surface" />
      ) : !status.hasPin ? (
        <PinSetup onDone={setKey} />
      ) : key && changingPin ? (
        <PinSetup
          currentKey={key}
          onDone={(k) => {
            setKey(k);
            setChangingPin(false);
          }}
          onCancel={() => setChangingPin(false)}
        />
      ) : key ? (
        <PhotoGallery
          photoKey={key}
          onLock={lockNow}
          onExpired={lockNow}
          onChangePin={() => setChangingPin(true)}
          onPicking={() => {
            pickingRef.current = true;
          }}
        />
      ) : (
        <PinPad
          title="Je foto's zijn vergrendeld"
          message="Voer je pincode in om ze te bekijken."
          error={error ?? (waiting ? `Te vaak een verkeerde pincode. Probeer het om ${clock(waiting)} opnieuw.` : null)}
          busy={busy}
          disabled={!!waiting}
          resetSignal={attempt}
          onComplete={(pin) => void tryPin(pin)}
          footer={
            <button
              type="button"
              onClick={() => push("photo-reset-pin", <ResetPinSheet />)}
              className="py-1 text-muted underline-offset-4 hover:text-ink hover:underline"
            >
              Pincode vergeten?
            </button>
          }
        />
      )}
    </div>
  );
}
