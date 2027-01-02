import { DETAILS_MAX } from "../suite/company-details.ts";

/** The largest a company's logo is kept, in pixels: sharp at 300 to the inch on the title block (KAL-1088). */
const MAX_W = 800;
const MAX_H = 300;
export const LOGO_ACCEPT = "image/png,image/jpeg,image/webp,image/svg+xml,.png,.jpg,.jpeg,.webp,.svg";
export const LOGO_UNREAD = "Plot can’t read that picture. Save it as a PNG or JPEG and try again.";
export const LOGO_TOO_BIG = "That picture is too big to keep as a logo. Try a simpler or smaller one.";

/** A logo's size once it fits. A drawing (SVG) has no pixels of its own, so it grows to the box; a picture never does. */
export function logoSize(w: number, h: number, drawing = false): { w: number; h: number } {
  const fit = Math.min(MAX_W / w, MAX_H / h);
  const scale = drawing ? fit : Math.min(1, fit);
  return { w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)) };
}

/**
 * The first of these that the server takes: a PNG, which keeps a see-through ground and sharp letters, then a JPEG,
 * each a little plainer than the one before.
 */
export function smallestLogo(draw: (type: "image/png" | "image/jpeg", quality?: number) => string): string | null {
  const png = draw("image/png");
  if (png.length <= DETAILS_MAX.logo) return png;
  for (const quality of [0.92, 0.8, 0.6]) {
    const jpeg = draw("image/jpeg", quality);
    if (jpeg.length <= DETAILS_MAX.logo) return jpeg;
  }
  return null;
}

async function pictureIn(file: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const picture = new Image();
    picture.src = url;
    await picture.decode();
    return picture;
  } finally {
    // The decoded picture stays drawable without its address.
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
}

/** The picked file as the data address the company keeps. Throws the words to show when it can't be used. */
export async function companyLogoAddress(file: File): Promise<string> {
  const picture = await pictureIn(file).catch(() => null);
  const canvas = document.createElement("canvas");
  if (!picture?.naturalWidth || !picture.naturalHeight) throw new Error(LOGO_UNREAD);
  const size = logoSize(picture.naturalWidth, picture.naturalHeight, file.type === "image/svg+xml");
  canvas.width = size.w;
  canvas.height = size.h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error(LOGO_UNREAD);
  const address = smallestLogo((type, quality) => {
    ctx.clearRect(0, 0, size.w, size.h);
    if (type === "image/jpeg") {
      // A JPEG has no see-through ground: it takes the paper's white.
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, size.w, size.h);
    }
    ctx.drawImage(picture, 0, 0, size.w, size.h);
    return canvas.toDataURL(type, quality);
  });
  if (!address) throw new Error(LOGO_TOO_BIG);
  return address;
}
