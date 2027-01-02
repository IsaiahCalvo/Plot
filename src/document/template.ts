import type { CompanyLogo } from "./company-logo.ts";

export const EDC_ARCH_D_TEMPLATE_ID = "edc-arch-d-v1" as const;

export type PaperSize = {
  readonly name: "Arch D";
  readonly widthIn: 36;
  readonly heightIn: 24;
};

export type CompanyChrome = {
  readonly name: string;
  /** The name the title block's first contact line prints, when not DEFAULT_COMPANY_NAME. */
  readonly titleName?: string;
  readonly address: string;
  readonly phone: string;
  readonly site: string;
  readonly legalLine: string;
  /** Its logo, kept in the job (company-logo.ts). Eastern DataComm's is built into Plot. */
  readonly logo?: CompanyLogo;
};

export type Template = {
  readonly id: typeof EDC_ARCH_D_TEMPLATE_ID | string;
  readonly paper: PaperSize;
  readonly company: CompanyChrome;
};

export const ARCH_D_PAPER: PaperSize = {
  name: "Arch D",
  widthIn: 36,
  heightIn: 24,
};

export const EDC_COMPANY: CompanyChrome = {
  name: "Eastern DataComm",
  address: "44 Commerce Way, Hackensack, NJ 07601",
  // The number on every EDC sheet Isaiah issues ("P: 888-902-4091", ClickUp originals, 2026-11-09).
  phone: "888-902-4091",
  site: "easterndatacomm.com",
  legalLine:
    "This drawing is the property of Eastern DataComm. It is loaned subject to return and may not be copied or used except for the project for which it was prepared.",
};

/**
 * No firm's lines: what a Blank document gets in the desk, so a set made by anyone but Eastern DataComm does not
 * print EDC's name, address and legal line. He types his own once and every Sheet takes them (SET_WIDE_TITLE_FIELDS).
 */
export const NO_COMPANY: CompanyChrome = {
  name: "",
  titleName: "",
  address: "",
  phone: "",
  site: "",
  legalLine: "",
};

export const EDC_ARCH_D_TEMPLATE: Template = {
  id: EDC_ARCH_D_TEMPLATE_ID,
  paper: ARCH_D_PAPER,
  company: EDC_COMPANY,
};

export function templateById(id: string): Template {
  if (id === EDC_ARCH_D_TEMPLATE_ID) {
    return EDC_ARCH_D_TEMPLATE;
  }
  return EDC_ARCH_D_TEMPLATE;
}
