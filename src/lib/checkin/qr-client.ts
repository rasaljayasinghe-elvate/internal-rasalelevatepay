import QRCode from "qrcode";
import JSZip from "jszip";
import { CHECKIN_EVENT, guestQrUrl } from "./event";
import type { GuestPublic } from "./types";

function safeFilePart(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 60) || "Guest";
}

/** ~800px card: QR + name, code, event, date. */
export async function renderGuestQrPng(
  origin: string,
  guest: GuestPublic,
  size = 800,
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);

  const qrSize = Math.floor(size * 0.62);
  const qrCanvas = document.createElement("canvas");
  await QRCode.toCanvas(qrCanvas, guestQrUrl(origin, guest.code), {
    width: qrSize,
    margin: 2,
    errorCorrectionLevel: "M",
    color: { dark: "#0F0F31", light: "#ffffff" },
  });

  const qrX = Math.floor((size - qrSize) / 2);
  const qrY = Math.floor(size * 0.08);
  ctx.drawImage(qrCanvas, qrX, qrY);

  ctx.fillStyle = "#0F0F31";
  ctx.textAlign = "center";

  let y = qrY + qrSize + Math.floor(size * 0.06);
  ctx.font = `700 ${Math.floor(size * 0.045)}px system-ui, sans-serif`;
  ctx.fillText(guest.name.slice(0, 42), size / 2, y, size * 0.9);

  y += Math.floor(size * 0.05);
  ctx.font = `600 ${Math.floor(size * 0.04)}px ui-monospace, monospace`;
  ctx.fillStyle = "#3536FD";
  ctx.fillText(guest.code, size / 2, y);

  y += Math.floor(size * 0.045);
  ctx.fillStyle = "#0F0F31";
  ctx.font = `500 ${Math.floor(size * 0.028)}px system-ui, sans-serif`;
  ctx.fillText(CHECKIN_EVENT.name, size / 2, y, size * 0.92);

  y += Math.floor(size * 0.035);
  ctx.fillStyle = "#2a2a52";
  ctx.font = `400 ${Math.floor(size * 0.026)}px system-ui, sans-serif`;
  ctx.fillText(CHECKIN_EVENT.shortDate, size / 2, y);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("PNG encode failed"))),
      "image/png",
    );
  });
}

export function guestPngFilename(guest: GuestPublic): string {
  const namePart = safeFilePart(guest.name);
  return `${guest.code}_${namePart}.png`;
}

export async function downloadGuestQrZip(
  origin: string,
  guests: GuestPublic[],
  confirmedOnly: boolean,
): Promise<void> {
  const list = confirmedOnly ? guests.filter((g) => g.confirmed) : guests;
  const zip = new JSZip();
  for (const guest of list) {
    const blob = await renderGuestQrPng(origin, guest);
    zip.file(guestPngFilename(guest), blob);
  }
  const out = await zip.generateAsync({ type: "blob" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(out);
  a.download = confirmedOnly
    ? "startup-social-qr-confirmed.zip"
    : "startup-social-qr-all.zip";
  a.click();
  URL.revokeObjectURL(a.href);
}
