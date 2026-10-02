import type { Product } from "./catalog.ts";

/**
 * The Components key under a panel view: one number per distinct part,
 * written "Maker, Description, Model" as Schneider's SEC-H03 key.
 */

export interface KeyItem {
  readonly n: number;
  readonly text: string;
}

export class Key {
  readonly items: KeyItem[] = [];
  private readonly byText = new Map<string, number>();

  /** The number for this part, adding it the first time. */
  of(product: Pick<Product, "maker" | "description" | "model">, note = ""): number {
    const text = [product.maker, product.description, product.model].filter(Boolean).join(", ") + note;
    const known = this.byText.get(text);
    if (known) return known;
    const n = this.items.length + 1;
    this.items.push({ n, text });
    this.byText.set(text, n);
    return n;
  }

  /** A plain part with no maker or model ("Wire trough, 1.5 x 2 in"). */
  plain(text: string): number {
    return this.of({ maker: "", description: text, model: "" });
  }
}
