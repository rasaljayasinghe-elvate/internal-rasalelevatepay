/**
 * Client-side resize + JPEG compress to a square data URI for door gallery photos.
 * Target ~256×256 so ushers can upload from a phone in 2 taps.
 */

const TARGET_SIZE = 256;
const JPEG_QUALITY = 0.72;

export async function compressImageFileToDataUri(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please choose an image file.");
  }

  const bitmap = await createImageBitmap(file);
  try {
    const size = Math.min(bitmap.width, bitmap.height);
    const sx = Math.max(0, Math.floor((bitmap.width - size) / 2));
    const sy = Math.max(0, Math.floor((bitmap.height - size) / 2));

    const canvas = document.createElement("canvas");
    canvas.width = TARGET_SIZE;
    canvas.height = TARGET_SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable.");

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      bitmap,
      sx,
      sy,
      size,
      size,
      0,
      0,
      TARGET_SIZE,
      TARGET_SIZE,
    );

    const dataUri = canvas.toDataURL("image/jpeg", JPEG_QUALITY);
    if (!dataUri.startsWith("data:image/jpeg;base64,")) {
      throw new Error("Failed to compress image.");
    }
    return dataUri;
  } finally {
    bitmap.close();
  }
}
