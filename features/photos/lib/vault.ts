"use client";

import { useEffect, useState } from "react";

/**
 * Encrypts photos before upload and decrypts them for display, with
 * AES-GCM and the per-user secret the server gives together with the
 * photos (only after a correct PIN). Decrypted photos exist only as
 * in-memory links (blob: URLs); `dispose` throws them away when the photos
 * lock.
 */

const fromBase64 = (s: string): Uint8Array<ArrayBuffer> => {
  const std = s.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(std + "=".repeat((4 - (std.length % 4)) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};
const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));

export class PhotoVault {
  private key: Promise<CryptoKey>;
  private cache = new Map<string, Promise<string>>();
  private urls: string[] = [];
  private generation = 0;

  constructor(secret: string) {
    this.key = crypto.subtle.importKey("raw", fromBase64(secret), "AES-GCM", false, ["encrypt", "decrypt"]);
  }

  async encrypt(blob: Blob): Promise<{ data: Blob; iv: string }> {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await this.key, await blob.arrayBuffer());
    return { data: new Blob([cipher], { type: "application/octet-stream" }), iv: toBase64(iv) };
  }

  /** A link to the decrypted photo, made once per file. */
  open(src: string, iv: string): Promise<string> {
    const hit = this.cache.get(src);
    if (hit) return hit;
    const gen = this.generation;
    const job = (async () => {
      const res = await fetch(src);
      if (!res.ok) throw new Error("download failed");
      const plain = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: fromBase64(iv) },
        await this.key,
        await res.arrayBuffer(),
      );
      const url = URL.createObjectURL(new Blob([plain], { type: "image/jpeg" }));
      if (gen !== this.generation) {
        URL.revokeObjectURL(url);
        throw new Error("locked");
      }
      this.urls.push(url);
      return url;
    })();
    this.cache.set(src, job);
    job.catch(() => this.cache.delete(src));
    return job;
  }

  /** Forget every decrypted photo. */
  dispose() {
    this.generation++;
    for (const u of this.urls) URL.revokeObjectURL(u);
    this.urls = [];
    this.cache.clear();
  }
}

/** The decrypted photo's link once it's ready (null while loading). */
export function useDecrypted(vault: PhotoVault | null, src: string | null, iv: string): string | null {
  const [ready, setReady] = useState<{ src: string; url: string } | null>(null);
  useEffect(() => {
    if (!vault || !src) return;
    let alive = true;
    vault.open(src, iv).then(
      (url) => {
        if (alive) setReady({ src, url });
      },
      () => {},
    );
    return () => {
      alive = false;
    };
  }, [vault, src, iv]);
  return ready && ready.src === src ? ready.url : null;
}
