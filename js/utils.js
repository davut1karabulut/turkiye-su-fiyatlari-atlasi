/**
 * utils.js — Pure formatting, sanitization, security helpers, and UI utilities.
 * Single Responsibility: Stateless, reusable helper functions.
 */

import { COLORS } from "./config.js?v=20261221_10";

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

/** Escape untrusted text before interpolating into HTML. */
export function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Strictly validate external URLs: allow ONLY http: or https:.
 * Rejects javascript:, data:, vbscript:, file:, or malformed URLs.
 */
export function safeUrl(raw) {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.href;
    }
  } catch {
    return "";
  }
  return "";
}

/** Validate a hex color token before using it in inline style attributes. */
export function safeColor(raw, fallback = COLORS.primary) {
  return typeof raw === "string" && HEX_COLOR_RE.test(raw.trim()) ? raw.trim() : fallback;
}

export function fmtNum(val, dec = 2) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return "—";
  return Number(val).toLocaleString("tr-TR", {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec
  });
}

export function fmtPct(val, dec = 1) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return "—";
  return `%${fmtNum(val, dec)}`;
}

export function trNorm(str) {
  return String(str || "")
    .replace(/İ/g, "i")
    .replace(/I/g, "i")
    .replace(/ı/g, "i")
    .replace(/Ğ/g, "g")
    .replace(/ğ/g, "g")
    .replace(/Ü/g, "u")
    .replace(/ü/g, "u")
    .replace(/Ş/g, "s")
    .replace(/ş/g, "s")
    .replace(/Ö/g, "o")
    .replace(/ö/g, "o")
    .replace(/Ç/g, "c")
    .replace(/ç/g, "c")
    .toLowerCase();
}

export function debounce(fn, delayMs = 180) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delayMs);
  };
}

export function heatBg(val, min, max, isPct, enabled) {
  if (!enabled || val === null || val === undefined) return "";
  const isDark =
    typeof document !== "undefined" &&
    document.documentElement.getAttribute("data-theme") === "dark";
  const alpha = isDark ? 0.2 : 0.14;
  if (isPct) {
    if (val < 0) return `background: ${rankGradientColor(0, alpha)};`;
    const t = Math.min(1, Math.max(0, max > 0 ? val / max : 0));
    return `background: ${rankGradientColor(Math.min(1, 0.2 + t * 0.8), alpha)};`;
  }
  const t = max > min ? Math.min(1, Math.max(0, (val - min) / (max - min))) : 0.5;
  return `background: ${rankGradientColor(t, alpha)};`;
}

/**
 * Smooth 6-stop severity gradient:
 * #2E7D32 (Ucuz) -> #9CCC65 (Uygun) -> #FDD835 (Orta) -> #FF8F00 (Orta-üst) -> #E53935 (Pahalı) -> #B71C1C (Çok pahalı)
 */
const GRADIENT_STOPS = [
  [0.0, [46, 125, 50]],    // #2E7D32 Ucuz (Koyu yeşil)
  [0.2, [156, 204, 101]],  // #9CCC65 Uygun (Açık yeşil)
  [0.4, [253, 216, 53]],   // #FDD835 Orta (Sarı)
  [0.6, [255, 143, 0]],    // #FF8F00 Orta-üst (Turuncu)
  [0.8, [229, 57, 53]],    // #E53935 Pahalı (Kırmızı)
  [1.0, [183, 28, 28]]     // #B71C1C Çok pahalı (Koyu kırmızı)
];

const TEXT_STOPS_LIGHT = [
  [0.0, [32, 99, 36]],     // #206324 (>= 7.1:1 on white)
  [0.2, [75, 115, 27]],    // #4b731b (>= 5.4:1 on white)
  [0.4, [138, 104, 0]],    // #8a6800 (>= 5.0:1 on white)
  [0.6, [179, 92, 0]],     // #b35c00 (>= 4.6:1 on white)
  [0.8, [198, 40, 40]],    // #c62828 (>= 5.6:1 on white)
  [1.0, [154, 20, 20]]     // #9a1414 (>= 7.9:1 on white)
];

const TEXT_STOPS_DARK = [
  [0.0, [102, 187, 106]],  // #66bb6a
  [0.2, [174, 213, 129]],  // #aed581
  [0.4, [255, 224, 92]],   // #ffe05c
  [0.6, [255, 183, 77]],   // #ffb74d
  [0.8, [239, 107, 104]],  // #ef6b68
  [1.0, [255, 82, 82]]     // #ff5252
];

function interpolateStops(stops, t, alpha = 1) {
  const clamped = Math.min(1, Math.max(0, Number.isFinite(t) ? t : 0.5));
  let lo = stops[0];
  let hi = stops[stops.length - 1];
  for (let i = 0; i < stops.length - 1; i++) {
    if (clamped >= stops[i][0] && clamped <= stops[i + 1][0]) {
      lo = stops[i];
      hi = stops[i + 1];
      break;
    }
  }
  const span = hi[0] - lo[0] || 1;
  const f = (clamped - lo[0]) / span;
  const r = Math.round(lo[1][0] + (hi[1][0] - lo[1][0]) * f);
  const g = Math.round(lo[1][1] + (hi[1][1] - lo[1][1]) * f);
  const b = Math.round(lo[1][2] + (hi[1][2] - lo[1][2]) * f);
  if (alpha < 1) return `rgba(${r},${g},${b},${alpha})`;
  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
}

export function rankGradientColor(t, alpha = 1) {
  return interpolateStops(GRADIENT_STOPS, t, alpha);
}

/** True when a hex fill color is bright enough that dark ink gives better legibility than white. */
export function isLightHex(hex) {
  const h = String(hex || "").replace("#", "");
  if (h.length !== 6) return false;
  const toLin = (v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  const r = toLin(parseInt(h.slice(0, 2), 16));
  const g = toLin(parseInt(h.slice(2, 4), 16));
  const b = toLin(parseInt(h.slice(4, 6), 16));
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.34;
}

/** Theme-aware WCAG AA compliant text color matching the red-to-green severity scale. */
export function rankGradientTextColor(t) {
  const isDark =
    typeof document !== "undefined" &&
    document.documentElement.getAttribute("data-theme") === "dark";
  return interpolateStops(isDark ? TEXT_STOPS_DARK : TEXT_STOPS_LIGHT, t, 1);
}

/**
 * Compute normalized severity t in [0, 1] blending value ratio & rank position
 * so ranked charts show a smooth red -> amber -> green progression without outliers flattening colors.
 */
export function severityRatio(val, minVal, maxVal, rankIndex, totalCount) {
  const rankT = totalCount > 1 ? 1 - rankIndex / (totalCount - 1) : 0.5;
  const valT =
    val !== null && val !== undefined && maxVal > minVal
      ? (val - minVal) / (maxVal - minVal)
      : rankT;
  return Math.min(1, Math.max(0, rankT * 0.55 + valT * 0.45));
}

let toastTimer = null;
export function showToast(msg) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = String(msg ?? "");
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2400);
}
