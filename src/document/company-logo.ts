import { imageMime, imageSize } from "./image-size.ts";
import type { TypicalImage } from "./typicals.ts";
import { decodeUnderlayBytes } from "./underlay.ts";

/**
 * A firm's own logo, for any firm (Settings > Company > Logo and address, KAL-1088). Eastern DataComm's is a drawing
 * built into Plot (print-logo.ts); every other firm's is a picture kept in the job, once, so everyone who opens the
 * job sees it. It belongs to one firm's name: type another name in the title block and that firm's logo goes.
 */
export type CompanyLogo = { readonly name: string; readonly image: TypicalImage };

/** The suite's limit on a logo, in letters of the picture's own text. */
export const COMPANY_LOGO_MAX_CHARS = 400_000;

const plain = (name: string | undefined): string => (name ?? "").trim().toLowerCase().replace(/\s+/g, " ");

/** The logo as a job keeps it, or nothing when it is missing, damaged or too big. */
export function companyLogoOf(value: unknown): CompanyLogo | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const { name, image } = value as Record<string, unknown>;
  if (typeof name !== "string" || !plain(name) || typeof image !== "object" || image === null) return undefined;
  const { bytesBase64, mimeType } = image as Record<string, unknown>;
  const widthPx = Number((image as Record<string, unknown>).widthPx);
  const heightPx = Number((image as Record<string, unknown>).heightPx);
  if (typeof bytesBase64 !== "string" || !bytesBase64 || bytesBase64.length > COMPANY_LOGO_MAX_CHARS || !/^[A-Za-z0-9+/]+=*$/.test(bytesBase64)) return undefined;
  if (!(widthPx > 0) || !(heightPx > 0) || (mimeType !== "image/png" && mimeType !== "image/jpeg")) return undefined;
  return { name: name.trim().slice(0, 200), image: { kind: "image", mimeType, bytesBase64, widthPx, heightPx, source: "Company logo" } };
}

/** The company's picture, a data address, as a job's logo. Its size is read from the picture itself. */
export function companyLogoFrom(name: string, address: string): CompanyLogo | undefined {
  const bytesBase64 = /^data:image\/(?:png|jpeg);base64,([A-Za-z0-9+/]+=*)$/.exec(address)?.[1];
  if (!bytesBase64) return undefined;
  try {
    const bytes = decodeUnderlayBytes(bytesBase64);
    const size = imageSize(bytes);
    return size ? companyLogoOf({ name, image: { mimeType: imageMime(bytes), bytesBase64, widthPx: size.width, heightPx: size.height } }) : undefined;
  } catch {
    return undefined;
  }
}

/** The logo that goes with the firm a page names. */
export function logoForFirm(logo: CompanyLogo | undefined, firm: string | undefined): TypicalImage | undefined {
  return logo && plain(firm) === plain(logo.name) ? logo.image : undefined;
}

/** A picture's size inside a box, its shape kept. */
export function fitPicture(image: Pick<TypicalImage, "widthPx" | "heightPx">, w: number, h: number): { w: number; h: number } {
  const scale = Math.min(w / image.widthPx, h / image.heightPx);
  return { w: image.widthPx * scale, h: image.heightPx * scale };
}
