export const siteKey = import.meta.env?.VITE_TURNSTILE_SITE_KEY?.trim() ?? "";

type Turnstile = {
  render(node: HTMLElement, options: { sitekey: string; "error-callback": () => void }): string;
  getResponse(id: string): string | undefined;
  remove(id: string): void;
};

let loading: Promise<Turnstile> | undefined;
let widget: { node: HTMLElement; api: Turnstile; id: string } | undefined;
let requestedNode: HTMLElement | null = null;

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
  if (widget) {
    widget.api.remove(widget.id);
    widget = undefined;
  }
  if (!node) return;
  const status = node.parentElement?.querySelector("[data-suite-captcha-status]");
  const showError = () => {
    if (status) status.textContent = "Plot couldn’t load the sign-in check. Close this dialog and try again.";
  };
  try {
    const api = await loadTurnstile();
    if (node.isConnected && requestedNode === node && !widget) {
      const id = api.render(node, { sitekey: siteKey, "error-callback": showError });
      widget = { node, api, id };
    }
  } catch {
    showError();
  }
}

export function turnstileResponse(): string | undefined {
  if (widget?.node.isConnected) return widget.api.getResponse(widget.id);
}

export function signInCredentials(email: string, password: string, captchaToken?: string) {
  return { email: email.trim(), password, ...(captchaToken ? { options: { captchaToken } } : {}) };
}
