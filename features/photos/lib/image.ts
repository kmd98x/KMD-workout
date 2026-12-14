/**
 * Image work for progress photos, all on the phone itself: nothing leaves
 * it before the face is blurred, the metadata is gone and the file is
 * encrypted.
 */

/** Where the blur goes: centre as a fraction of width/height, radius as a
 * fraction of the width. */
export type BlurSpot = { x: number; y: number; r: number };

/** The default spot: where the head guide sits in the camera view. */
export const HEAD_SPOT: BlurSpot = { x: 0.5, y: 0.17, r: 0.13 };

/** Portrait 3:4, like the camera view and the photo tiles. */
export const PORTRAIT = 3 / 4;

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

function ctx2d(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const g = c.getContext("2d");
  if (!g) throw new Error("no canvas");
  return g;
}

/** A chosen file as a canvas, upright (the phone's rotation applied). The
 * file's metadata, such as the location, is not carried over. */
export async function fileToCanvas(file: File, max = 2000): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const c = makeCanvas(bitmap.width * scale, bitmap.height * scale);
  ctx2d(c).drawImage(bitmap, 0, 0, c.width, c.height);
  bitmap.close();
  return c;
}

/** The camera frame as shown in the 3:4 viewfinder (object-cover), mirrored
 * for the front camera so the photo looks like what you saw. */
export function captureFrame(video: HTMLVideoElement, mirror: boolean): HTMLCanvasElement {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  // Largest 3:4 area in the middle of the frame.
  let sw = vw;
  let sh = vw / PORTRAIT;
  if (sh > vh) {
    sh = vh;
    sw = vh * PORTRAIT;
  }
  const sx = (vw - sw) / 2;
  const sy = (vh - sh) / 2;
  const c = makeCanvas(sw, sh);
  const g = ctx2d(c);
  if (mirror) {
    g.translate(c.width, 0);
    g.scale(-1, 1);
  }
  g.drawImage(video, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return c;
}

/**
 * Draws `source` at most `max` pixels on its longest side, with the spot
 * blurred so a face can't be recognised: that patch is shrunk to a few
 * pixels and blown up again (nothing of the original detail survives), with
 * a soft edge.
 */
export function renderPhoto(source: HTMLCanvasElement, spot: BlurSpot | null, max: number): HTMLCanvasElement {
  const scale = Math.min(1, max / Math.max(source.width, source.height));
  const out = makeCanvas(source.width * scale, source.height * scale);
  const g = ctx2d(out);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  g.drawImage(source, 0, 0, out.width, out.height);
  if (!spot) return out;

  const r = spot.r * out.width;
  const cx = spot.x * out.width;
  const cy = spot.y * out.height;
  const size = Math.ceil(r * 2.3);
  const x0 = Math.round(cx - size / 2);
  const y0 = Math.round(cy - size / 2);

  // Shrink the patch to ~9 px across, then enlarge it in two smooth steps.
  const tiny = makeCanvas(9, 9);
  const t = ctx2d(tiny);
  t.imageSmoothingEnabled = true;
  t.drawImage(out, x0, y0, size, size, 0, 0, tiny.width, tiny.height);
  const mid = makeCanvas(36, 36);
  const m = ctx2d(mid);
  m.imageSmoothingEnabled = true;
  m.imageSmoothingQuality = "high";
  m.drawImage(tiny, 0, 0, mid.width, mid.height);
  const patch = makeCanvas(size, size);
  const p = ctx2d(patch);
  p.imageSmoothingEnabled = true;
  p.imageSmoothingQuality = "high";
  p.drawImage(mid, 0, 0, size, size);

  // Soft round edge.
  p.globalCompositeOperation = "destination-in";
  const grad = p.createRadialGradient(size / 2, size / 2, r * 0.82, size / 2, size / 2, r * 1.12);
  grad.addColorStop(0, "rgba(0,0,0,1)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  p.fillStyle = grad;
  p.fillRect(0, 0, size, size);

  g.drawImage(patch, x0, y0);
  return out;
}

export function toJpeg(c: HTMLCanvasElement, quality = 0.86): Promise<Blob> {
  return new Promise((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/jpeg", quality),
  );
}
