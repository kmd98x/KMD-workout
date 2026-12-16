import { fileToCanvas } from "@/features/photos/lib/image";

/** Longest side of a food photo. Enough for Claude to read a label. */
const MAX_SIDE = 1280;

/**
 * A photo from the camera or the library as a small JPEG (about 0.2 MB):
 * upright, shrunk, and without the file's metadata such as the location.
 */
export async function fileToJpeg(file: File): Promise<Blob> {
  const canvas = await fileToCanvas(file, MAX_SIDE);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no image"))), "image/jpeg", 0.78)
  );
}
