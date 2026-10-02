/**
 * The LENS lockdown and school clock figures (LENS, paging and clock work,
 * docs/reference/lens-design.md, clock-design.md), as that work drew them.
 * Both symbol sets use them; the Line set inks them black (figures.ts).
 */
export const LENS_FIGURES = {
  // Lockdown button: a square plate with the Stopper's octagon push button.
  lockdown: `
    <rect x="4" y="4" width="16" height="16" rx="1.4" fill="#f4f7fb" stroke="#1f4e79" stroke-width="1.6"/>
    <path d="M10.1 7.4 h3.8 l2.7 2.7 v3.8 l-2.7 2.7 h-3.8 l-2.7 -2.7 v-3.8 Z" fill="#1f4e79" stroke="#1f4e79" stroke-width="1" stroke-linejoin="round"/>`,
  // Strobe: a lens bar with flash rays above and below.
  strobe: `
    <rect x="5" y="9" width="14" height="6" rx="1.2" fill="#dbe6f0" stroke="#1f4e79" stroke-width="1.6"/>
    <path d="M8 6.6 L7 4.4 M12 6.4 V4 M16 6.6 L17 4.4 M8 17.4 L7 19.6 M12 17.6 V20 M16 17.4 L17 19.6" fill="none" stroke="#1f4e79" stroke-width="1.4" stroke-linecap="round"/>`,
  // Button box: a box with a row of round buttons.
  buttonBox: `
    <rect x="3.4" y="6.4" width="17.2" height="11.2" rx="1.2" fill="#f4f7fb" stroke="#1f4e79" stroke-width="1.6"/>
    <circle cx="8" cy="12" r="1.8" fill="#1f4e79"/>
    <circle cx="12" cy="12" r="1.8" fill="#1f4e79"/>
    <circle cx="16" cy="12" r="1.8" fill="none" stroke="#1f4e79" stroke-width="1.2"/>`,
  // LENS cabinet: a cabinet with a door seam and a lamp.
  lensPanel: `
    <rect x="4.6" y="3.6" width="14.8" height="16.8" rx="1" fill="#f4f7fb" stroke="#1f4e79" stroke-width="1.6"/>
    <path d="M7.4 8 h9.2 M7.4 11 h9.2 M7.4 14 h6" stroke="#1f4e79" stroke-width="1.3" stroke-linecap="round"/>
    <circle cx="16.2" cy="16.6" r="1.3" fill="#1f4e79"/>`,
  // Signboard: a wide display on two short legs.
  sign: `
    <rect x="2.8" y="6.4" width="18.4" height="9.2" rx="0.8" fill="#f4f7fb" stroke="#1f4e79" stroke-width="1.6"/>
    <path d="M5.6 9.4 h12.8 M5.6 12.6 h8.4 M8 15.6 v3 M16 15.6 v3" stroke="#1f4e79" stroke-width="1.3" stroke-linecap="round"/>`,
  // Clocks: a face with hands at 12 and 3; the mark says how it gets the time.
  clock: `
    <circle cx="12" cy="12" r="7.6" fill="#f4f7fb" stroke="#1f4e79" stroke-width="1.6"/>
    <path d="M12 12 V6.8 M12 12 H16.4" fill="none" stroke="#1f4e79" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M18.2 3.4 a3.2 3.2 0 0 1 2.4 2.4 M17.6 1.6 a5 5 0 0 1 4.8 4.8" fill="none" stroke="#1f4e79" stroke-width="1.2" stroke-linecap="round"/>`,
  clockIp: `
    <circle cx="12" cy="12" r="7.6" fill="#f4f7fb" stroke="#1f4e79" stroke-width="1.6"/>
    <path d="M12 12 V6.8 M12 12 H16.4" fill="none" stroke="#1f4e79" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M9.6 22.4 L12 19.8 L14.4 22.4 Z" fill="#1f4e79" stroke="#1f4e79" stroke-width="0.8" stroke-linejoin="round"/>`,
  clockWired: `
    <circle cx="12" cy="12" r="7.6" fill="#f4f7fb" stroke="#1f4e79" stroke-width="1.6"/>
    <path d="M12 12 V6.8 M12 12 H16.4" fill="none" stroke="#1f4e79" stroke-width="1.4" stroke-linecap="round"/>`,
  clockTwo: `
    <path d="M10.6 4.6 A7.4 7.4 0 0 0 10.6 19.4 Z M13.4 4.6 A7.4 7.4 0 0 1 13.4 19.4 Z" fill="#f4f7fb" stroke="#1f4e79" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M12 4.6 V1.6 M8 12 H10.6 M13.4 12 H16" fill="none" stroke="#1f4e79" stroke-width="1.3" stroke-linecap="round"/>`,
  clockGuard: `
    <rect x="3" y="3" width="18" height="18" rx="0.6" fill="none" stroke="#1f4e79" stroke-width="1.3"/>
    <path d="M3 6 L6 3 M18 3 L21 6 M21 18 L18 21 M6 21 L3 18" fill="none" stroke="#1f4e79" stroke-width="1.1" stroke-linecap="round"/>
    <circle cx="12" cy="12" r="6.2" fill="#f4f7fb" stroke="#1f4e79" stroke-width="1.5"/>
    <path d="M12 12 V7.8 M12 12 H15.4" fill="none" stroke="#1f4e79" stroke-width="1.3" stroke-linecap="round"/>`,
  clockDigital: `
    <rect x="2.6" y="7" width="18.8" height="10" rx="2" fill="#f4f7fb" stroke="#1f4e79" stroke-width="1.6"/>
    <path d="M5.4 9.6 h2.4 v4.8 h-2.4 Z M9.2 9.6 h2.4 v4.8 h-2.4 Z M14 9.6 h2.4 v4.8 h-2.4 Z M17.8 9.6 h1.2 v4.8" fill="none" stroke="#1f4e79" stroke-width="1.1" stroke-linejoin="round"/>
    <circle cx="12.8" cy="10.8" r="0.5" fill="#1f4e79"/>
    <circle cx="12.8" cy="13.2" r="0.5" fill="#1f4e79"/>`,
  clockMaster: `
    <rect x="3.4" y="8" width="17.2" height="12.4" rx="1" fill="#f4f7fb" stroke="#1f4e79" stroke-width="1.6"/>
    <circle cx="12" cy="14.2" r="4" fill="#dbe6f0" stroke="#1f4e79" stroke-width="1.2"/>
    <path d="M12 14.2 V11.6 M12 14.2 H14.2 M18.4 8 V2.2" fill="none" stroke="#1f4e79" stroke-width="1.2" stroke-linecap="round"/>`,
  repeater: `
    <rect x="3.4" y="10" width="17.2" height="10.4" rx="1" fill="#f4f7fb" stroke="#1f4e79" stroke-width="1.6"/>
    <path d="M12 10 V4.4 M8.8 5.6 a4.4 4.4 0 0 0 0 4 M15.2 5.6 a4.4 4.4 0 0 1 0 4 M6.6 4 a7.4 7.4 0 0 0 0 7.2 M17.4 4 a7.4 7.4 0 0 1 0 7.2" fill="none" stroke="#1f4e79" stroke-width="1.2" stroke-linecap="round"/>
    <path d="M7 15.2 h10" stroke="#1f4e79" stroke-width="1.3" stroke-linecap="round"/>`,
} as const;
