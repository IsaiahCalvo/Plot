// Plot's types for Survey's settingsSecurity.js (copied byte for byte; see README.md).
export type SignInServer = { readonly url: string; readonly publicKey: string; readonly token: string; readonly fetchImpl?: typeof fetch };
export type SignInIdentity = { readonly provider: string; readonly identity_id?: string; readonly identity_data?: Record<string, unknown> | null };
export type SignInSecurity = {
  readonly password: boolean;
  readonly twoStep: boolean;
  readonly passkeys: readonly string[] | null;
  readonly identities: readonly SignInIdentity[];
  readonly company: boolean;
};
export type SignInSecurityRow = {
  readonly key: "password" | "passkeys" | "two-step" | "company";
  readonly name?: string;
  readonly line: string;
  readonly state: string | null;
  readonly button: string;
  readonly page: "password" | "security" | "";
};
export type SignInRow = {
  readonly key: "sign-in-google" | "sign-in-microsoft";
  readonly provider: "google" | "azure";
  readonly icon: "google" | "microsoft";
  readonly name: string;
  readonly on: boolean;
  readonly line: string | null;
  readonly action: "add" | "remove" | null;
  readonly identities: readonly SignInIdentity[];
  readonly why: string;
};
export declare function readSignInSecurity(server: SignInServer): Promise<SignInSecurity>;
export declare function signOutEverywhereElse(server: SignInServer): Promise<unknown>;
export declare function signInSecurityRows(now: SignInSecurity | null): SignInSecurityRow[];
export declare function signInRows(now: { identities: readonly SignInIdentity[] | null; hidden?: readonly string[] }): SignInRow[];
export declare function removeLoginWords(login: { readonly name: string }): { title: string; message: string; confirmLabel: string; danger: boolean };
export declare const SIGN_OUT_ELSEWHERE: Readonly<Record<"title" | "line" | "button" | "confirm" | "ask" | "done" | "failed", string>>;
export declare const SECURITY_UNREAD: string;
