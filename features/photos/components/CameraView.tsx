"use client";

import { ImageIcon, Layers, RefreshCw, Timer, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { HEAD_SPOT, captureFrame } from "../lib/image";

const TIMERS = [0, 3, 10] as const;
type Facing = "user" | "environment";

/**
 * The app's own camera, full screen. Photos taken here go straight into the
 * app: they're never saved in the phone's photo library. A circle shows
 * where to keep your head (that's where the blur goes), a timer gives time
 * to get into position, and the previous photo can be shown faintly to
 * stand the same way.
 */
export function CameraView({
  ghostUrl,
  onCapture,
  onPickFile,
  onClose,
}: {
  ghostUrl: string | null;
  onCapture: (frame: HTMLCanvasElement) => void;
  onPickFile: () => void;
  onClose: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [facing, setFacing] = useState<Facing>("user");
  const [timer, setTimer] = useState<(typeof TIMERS)[number]>(3);
  const [ghost, setGhost] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  // Start (or switch) the camera; stop it when leaving.
  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;
    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setProblem("Deze browser kan de camera niet openen. Kies een foto uit je galerij.");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facing, width: { ideal: 2560 }, height: { ideal: 2560 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const v = videoRef.current;
        if (v) {
          v.srcObject = stream;
          await v.play().catch(() => {});
          setReady(true);
          setProblem(null);
        }
      } catch (e) {
        const name = (e as { name?: string }).name;
        setProblem(
          name === "NotAllowedError"
            ? "De app mag je camera nog niet gebruiken. Sta de camera toe in je instellingen, of kies een foto uit je galerij."
            : "Er is geen camera gevonden. Kies een foto uit je galerij.",
        );
      }
    };
    void start();
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
      setReady(false);
    };
  }, [facing]);

  // Lock the page behind the camera.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const snap = useCallback(() => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    onCapture(captureFrame(v, facing === "user"));
  }, [facing, onCapture]);

  // Countdown, then the photo.
  useEffect(() => {
    if (countdown === null) return;
    if (countdown === 0) {
      snap();
      return;
    }
    const t = window.setTimeout(() => setCountdown((c) => (c === null ? null : c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [countdown, snap]);

  const shoot = () => {
    if (!ready || countdown !== null) return;
    if (timer === 0) snap();
    else setCountdown(timer);
  };

  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-200 flex flex-col bg-black text-ink" role="dialog" aria-modal="true" aria-label="Camera">
      <div className="flex items-center justify-between px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-3">
        <button type="button" onClick={onClose} aria-label="Camera sluiten" className="flex h-11 w-11 items-center justify-center">
          <X className="h-6 w-6" strokeWidth={1.7} />
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTimer(TIMERS[(TIMERS.indexOf(timer) + 1) % TIMERS.length])}
            aria-label={`Zelfontspanner: ${timer === 0 ? "uit" : `${timer} seconden`}`}
            className="flex h-10 items-center gap-1.5 rounded-full bg-white/10 px-3.5 text-[13.5px]"
          >
            <Timer className="h-4.5 w-4.5" strokeWidth={1.7} aria-hidden />
            {timer === 0 ? "Uit" : `${timer} s`}
          </button>
          {ghostUrl && (
            <button
              type="button"
              onClick={() => setGhost((g) => !g)}
              aria-pressed={ghost}
              className={`flex h-10 items-center gap-1.5 rounded-full px-3.5 text-[13.5px] ${
                ghost ? "bg-beige text-bg" : "bg-white/10"
              }`}
            >
              <Layers className="h-4.5 w-4.5" strokeWidth={1.7} aria-hidden />
              Vorige
            </button>
          )}
        </div>
      </div>

      <div className="relative mx-auto aspect-[3/4] w-full max-w-[min(100vw,calc((100dvh-15rem)*0.75))] overflow-hidden bg-[#0d0d0d]">
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className={`h-full w-full object-cover ${facing === "user" ? "-scale-x-100" : ""}`}
        />
        {ghost && ghostUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- decrypted photo, in memory only
          <img src={ghostUrl} alt="" className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35" />
        )}
        {ready && (
          <div
            aria-hidden
            className="pointer-events-none absolute rounded-full border-[1.5px] border-champagne/70"
            style={{
              left: `${(HEAD_SPOT.x - HEAD_SPOT.r) * 100}%`,
              width: `${HEAD_SPOT.r * 200}%`,
              // r is a fraction of the width; the frame is 3:4, so in
              // height terms it's r × 3/4.
              top: `${(HEAD_SPOT.y - HEAD_SPOT.r * 0.75) * 100}%`,
              aspectRatio: "1",
            }}
          />
        )}
        {problem && (
          <div className="absolute inset-0 flex items-center justify-center p-8 text-center text-[14.5px] leading-snug text-muted">
            {problem}
          </div>
        )}
        {countdown !== null && countdown > 0 && (
          <div className="absolute inset-0 flex items-center justify-center text-[96px] font-light text-white/90 tabular-nums">
            {countdown}
          </div>
        )}
      </div>

      <p className="px-6 pt-3 text-center text-[12.5px] text-white/60">
        {ready ? "Houd je hoofd in de cirkel; daar komt de vervaging." : " "}
      </p>

      <div className="mt-auto grid grid-cols-3 items-center px-8 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={onPickFile}
          className="flex flex-col items-center gap-1 justify-self-start text-[11.5px] text-white/70"
        >
          <ImageIcon className="h-6 w-6" strokeWidth={1.6} aria-hidden />
          Galerij
        </button>
        <button
          type="button"
          onClick={shoot}
          disabled={!ready}
          aria-label="Foto maken"
          className="flex h-19 w-19 items-center justify-center justify-self-center rounded-full border-4 border-white/85 disabled:opacity-40"
        >
          <span className={`h-15 w-15 rounded-full ${countdown !== null ? "bg-champagne" : "bg-white"}`} />
        </button>
        <button
          type="button"
          onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))}
          className="flex flex-col items-center gap-1 justify-self-end text-[11.5px] text-white/70"
        >
          <RefreshCw className="h-6 w-6" strokeWidth={1.6} aria-hidden />
          Draai
        </button>
      </div>
    </div>,
    document.body,
  );
}
