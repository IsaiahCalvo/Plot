import type { FigureId } from "../document/device.ts";

export function figureSvg(figure: FigureId, extra = ""): string {
  const body = FIGURE_PATHS[figure];
  return `<svg class="figure-svg" viewBox="0 0 24 24" aria-hidden="true" ${extra}>${body}</svg>`;
}

const FIGURE_PATHS: { readonly [Id in FigureId]: string } = {
  camera: `
    <circle cx="12" cy="12" r="8.2" fill="#f4f7fb" stroke="#1f4e79" stroke-width="1.6"/>
    <circle cx="12" cy="12" r="3.4" fill="#1f4e79"/>
    <path d="M4.2 8.2 L7 10.1" fill="none" stroke="#1f4e79" stroke-width="1.4" stroke-linecap="round"/>`,
  cardReader: `
    <rect x="6" y="3.5" width="12" height="17" rx="1.6" fill="#f4f7fb" stroke="#1f4e79" stroke-width="1.6"/>
    <rect x="8.2" y="6" width="7.6" height="5.2" rx="0.6" fill="#dbe6f0" stroke="#1f4e79" stroke-width="1"/>
    <path d="M9 14.2 h6 M9 16.6 h4" stroke="#1f4e79" stroke-width="1.2" stroke-linecap="round"/>`,
  door: `
    <rect x="6.2" y="3.2" width="11.6" height="17.6" rx="0.6" fill="#f4f7fb" stroke="#1f4e79" stroke-width="1.6"/>
    <circle cx="15.1" cy="12.4" r="0.9" fill="#1f4e79"/>
    <path d="M6.2 3.2 L12 2.2 L17.8 3.2" fill="none" stroke="#1f4e79" stroke-width="1.2"/>`,
  contact: `
    <rect x="4.4" y="8.6" width="6.4" height="6.8" rx="0.7" fill="#f4f7fb" stroke="#1f4e79" stroke-width="1.5"/>
    <rect x="13.2" y="8.6" width="6.4" height="6.8" rx="0.7" fill="#f4f7fb" stroke="#1f4e79" stroke-width="1.5"/>
    <path d="M10.8 12 h2.4" stroke="#1f4e79" stroke-width="1.4" stroke-linecap="round"/>`,
  motion: `
    <path d="M12 3.4 L21 19.2 H3 Z" fill="#f4f7fb" stroke="#1f4e79" stroke-width="1.6" stroke-linejoin="round"/>
    <circle cx="12" cy="13.6" r="1.5" fill="#1f4e79"/>`,
  button: `
    <circle cx="12" cy="12" r="8.4" fill="#f4f7fb" stroke="#1f4e79" stroke-width="1.6"/>
    <circle cx="12" cy="12" r="4.6" fill="#dbe6f0" stroke="#1f4e79" stroke-width="1.2"/>`,
  acp: `
    <rect x="4" y="4.2" width="16" height="15.6" rx="1.2" fill="#f4f7fb" stroke="#1f4e79" stroke-width="1.6"/>
    <path d="M7 8.2 h10 M7 11.4 h10 M7 14.6 h7" stroke="#1f4e79" stroke-width="1.3" stroke-linecap="round"/>`,
  intercom: `
    <rect x="7" y="3.6" width="10" height="16.8" rx="2" fill="#f4f7fb" stroke="#1f4e79" stroke-width="1.6"/>
    <circle cx="12" cy="8.4" r="2.1" fill="#1f4e79"/>
    <path d="M9.2 13.4 h5.6 M9.2 16.2 h5.6" stroke="#1f4e79" stroke-width="1.3" stroke-linecap="round"/>`,
  switch: `
    <rect x="3.4" y="6.4" width="17.2" height="11.2" rx="1.4" fill="#f4f7fb" stroke="#1f4e79" stroke-width="1.6"/>
    <rect x="5.4" y="9.2" width="2.2" height="5.4" rx="0.3" fill="#1f4e79"/>
    <rect x="8.6" y="9.2" width="2.2" height="5.4" rx="0.3" fill="#1f4e79"/>
    <rect x="11.8" y="9.2" width="2.2" height="5.4" rx="0.3" fill="#1f4e79"/>
    <rect x="15" y="9.2" width="2.2" height="5.4" rx="0.3" fill="#1f4e79"/>`,
  chair: `
    <circle cx="12" cy="7" r="2.2" fill="none" stroke="#1f4e79" stroke-width="1.4"/>
    <rect x="7" y="11" width="10" height="8" fill="#f4f7fb" stroke="#1f4e79" stroke-width="1.4"/>`,
  table: `
    <rect x="4" y="6" width="16" height="12" fill="#f4f7fb" stroke="#1f4e79" stroke-width="1.4"/>`,
  sofa: `
    <rect x="3" y="7" width="18" height="10" rx="1.5" fill="#f4f7fb" stroke="#1f4e79" stroke-width="1.4"/>
    <path d="M7 7 v10 M17 7 v10" stroke="#1f4e79" stroke-width="1.2"/>`,
  speaker: `
    <path d="M4 9.2 h4.2 L13.6 4.6 v14.8 L8.2 14.8 H4 Z" fill="#f4f7fb" stroke="#1f4e79" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M16.2 9 a4.2 4.2 0 0 1 0 6 M18.4 6.8 a7.4 7.4 0 0 1 0 10.4" fill="none" stroke="#1f4e79" stroke-width="1.4" stroke-linecap="round"/>`,
  equipment: `
    <rect x="3.4" y="7" width="17.2" height="10" rx="1" fill="#f4f7fb" stroke="#1f4e79" stroke-width="1.6"/>
    <circle cx="7" cy="12" r="1.3" fill="#1f4e79"/>
    <path d="M10.4 10.4 h7 M10.4 13.6 h7" stroke="#1f4e79" stroke-width="1.3" stroke-linecap="round"/>`,
  wap: `
    <circle cx="12" cy="16.6" r="1.6" fill="#1f4e79"/>
    <path d="M8.2 13.4 a5.2 5.2 0 0 1 7.6 0 M6.2 10.6 a8.2 8.2 0 0 1 11.6 0 M4.4 7.8 a10.8 10.8 0 0 1 15.2 0" fill="none" stroke="#1f4e79" stroke-width="1.5" stroke-linecap="round"/>`,
};
