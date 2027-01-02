// Plot's types for Survey's settingsSecurity.js (copied byte for byte; see README.md).
export type SignInServer = { readonly url: string; readonly publicKey: string; readonly token: string; readonly fetchImpl?: typeof fetch };
export type SignInSecurity = {
  readonly password: boolean;
  readonly twoStep: boolean;
  readonly passkeys: readonly string[] | null;
  readonly linked: readonly string[];
  readonly company: boolean;
};
export type SignInSecurityRow = {
  readonly key: "password" | "passkeys" | "two-step" | "companies" | "company";
  readonly title: string;
  readonly hint: string;
  readonly state: string;
  readonly button: string;
  readonly page: "password" | "security" | "";
};
export declare function readSignInSecurity(server: SignInServer): Promise<SignInSecurity>;
export declare function signOutEverywhereElse(server: SignInServer): Promise<unknown>;
export declare function signInSecurityRows(now: SignInSecurity | null): SignInSecurityRow[];
export declare const SIGN_OUT_ELSEWHERE: Readonly<Record<"title" | "hint" | "button" | "ask" | "done" | "failed", string>>;
export declare const SECURITY_UNREAD: string;
