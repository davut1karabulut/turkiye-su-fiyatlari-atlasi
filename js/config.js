/**
 * config.js — Design tokens, chart palette, source labels, and UI constants.
 * Single Responsibility: Static configuration and theme lookup.
 */

export const COLORS = Object.freeze({
  primary: "#1a6d8c",
  primaryDark: "#13556f",
  primaryMid: "#4f95b0",
  primarySoft: "#6ba9c2",
  primaryLight: "#8fc2d6",
  amber: "#c27824",
  amberDark: "#a86419",
  amberSoft: "#e6be8a",
  rose: "#c44557",
  emerald: "#208567",
  slate: "#64748b"
});

export const PALETTE = Object.freeze([
  "#c27824",
  "#1a6d8c",
  "#c44557",
  "#208567",
  "#635ba8",
  "#2d8a96",
  "#b86446",
  "#4676ab",
  "#4d8c6e",
  "#9e5176",
  "#1f7d75",
  "#736080"
]);

export const SOURCE_LABELS = Object.freeze({
  official_pdf: "Resmî PDF",
  official_pdf_archive: "Wayback Resmî PDF",
  official_tariff: "Resmî Tarife",
  official_website: "Resmî Web Sitesi",
  official_web: "Resmî Web Sitesi",
  official_dataset: "KOSKİ Resmî Veri Seti",
  belediye_tarife_pdf: "Belediye Tarife PDF",
  council_decision: "Meclis Kararı",
  meclis_karari: "Meclis Kararı",
  faaliyet_raporu: "Faaliyet Raporu",
  wayback_official: "Wayback Arşivi",
  press_citing_decision: "Karar Haberi"
});

export const ICONS = Object.freeze({
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>'
});

export const THEME_STORAGE_KEY = "su_atlas_theme";
export const VALID_THEMES = new Set(["light", "dark"]);

export const PERIODS = Object.freeze({
  "1y": Object.freeze({ key: "1y", yearsNum: 1, startYear: "2025", endYear: "2026", label: "1 Yıl", range: "2025–2026" }),
  "3y": Object.freeze({ key: "3y", yearsNum: 3, startYear: "2023", endYear: "2026", label: "3 Yıl", range: "2023–2026" }),
  "5y": Object.freeze({ key: "5y", yearsNum: 5, startYear: "2021", endYear: "2026", label: "5 Yıl", range: "2021–2026" }),
  "7y": Object.freeze({ key: "7y", yearsNum: 7, startYear: "2019", endYear: "2026", label: "7 Yıl", range: "2019–2026" }),
  "10y": Object.freeze({ key: "10y", yearsNum: 10, startYear: "2016", endYear: "2026", label: "10 Yıl", range: "2016–2026" })
});

export function getChartTheme() {
  const dark = document.documentElement.getAttribute("data-theme") === "dark";
  return {
    text: dark ? "#cbd5e1" : "#384556",
    soft: dark ? "#94a3b8" : "#647284",
    grid: dark ? "rgba(148,163,184,0.11)" : "rgba(31,42,55,0.06)",
    tooltipBg: dark ? "#0b111d" : "#1f2a37"
  };
}
