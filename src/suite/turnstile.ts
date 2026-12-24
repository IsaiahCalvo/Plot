export const siteKey = import.meta.env?.VITE_TURNSTILE_SITE_KEY?.trim() ?? "";

type Turnstile = {
  render(node: HTMLElement, options: { sitekey: string; action?: string; theme?: "light" | "dark"; "error-callback": () => boolean }): string;
  getResponse(id: string): string | undefined;
  remove(id: string): void;
};

let loading: Promise<Turnstile> | undefined;
let widget: { node: HTMLElement; api: Turnstile; id: string } | undefined;
let requestedNode: HTMLElement | null = null;
/** The check on screen can't load (an ad blocker, no Cloudflare): the form goes on without it, as Survey's; the server still decides. */
let broken = false;

export function turnstileBroken(): boolean {
  return broken;
}

function loadTurnstile(): Promise<Turnstile> {
  return loading ??= new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.onload = () => {
      const api = (window as Window & { turnstile?: Turnstile }).turnstile;
      if (api) resolve(api);
      else reject(new Error("Turnstile did not load"));
    };
    script.onerror = () => reject(new Error("Turnstile did not load"));
    document.head.append(script);
  }).catch((error) => {
    loading = undefined;
    throw error;
  });
}

export async function bindTurnstile(node: HTMLElement | null): Promise<void> {
  if (!siteKey || (widget && widget.node === node)) return;
  requestedNode = node;
  broken = false;
  if (widget) {
    widget.api.remove(widget.id);
    widget = undefined;
  }
  if (!node) return;
  const giveUp = () => {
    if (requestedNode !== node) return true;
    broken = true;
    node.hidden = true;
    return true;
  };
  try {
    const api = await loadTurnstile();
    if (node.isConnected && requestedNode === node && !widget) {
      const theme = document.documentElement.dataset.theme === "light" ? "light" : "dark";
      const id = api.render(node, { sitekey: siteKey, action: node.dataset.suiteCaptcha || "login", theme, "error-callback": giveUp });
      widget = { node, api, id };
    }
  } catch {
    giveUp();
  }
}

export function turnstileResponse(): string | undefined {
  if (widget?.node.isConnected) return widget.api.getResponse(widget.id);
}

export function signInCredentials(email: string, password: string, captchaToken?: string) {
  return { email: email.trim(), password, ...(captchaToken ? { options: { captchaToken } } : {}) };
}
