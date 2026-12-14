/**
 * utils.js — Pure formatting, sanitization, security helpers, and UI utilities.
 * Single Responsibility: Stateless, reusable helper functions.
 */

import { COLORS } from "./config.js";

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
  if (isPct) {
    if (val < 0) return "background: rgba(32,133,103,0.12);";
    const t = Math.min(1, Math.max(0, max > 0 ? val / max : 0));
    return `background: rgba(196,69,87,${(0.03 + t * 0.18).toFixed(2)});`;
  }
  const t = max > min ? Math.min(1, Math.max(0, (val - min) / (max - min))) : 0;
  return `background: rgba(26,109,140,${(0.03 + t * 0.17).toFixed(2)});`;
}

/**
 * Smooth green -> warm amber -> coral -> soft red color gradient.
 * t = 0 => lowest / cheapest (soft emerald green)
 * t = 1 => highest / most expensive (soft crimson red)
 */
const GRADIENT_STOPS = [
  [0.0, [32, 133, 103]],   // #208567 soft emerald
  [0.35, [132, 166, 78]],  // #84a64e soft olive-green
  [0.65, [212, 148, 56]],  // #d49438 warm amber
  [1.0, [196, 69, 87]]     // #c44557 soft crimson
];

const TEXT_STOPS_LIGHT = [
  [0.0, [21, 106, 79]],    // #156a4f (>= 6.2:1 on white)
  [0.35, [77, 107, 26]],   // #4d6b1a (>= 5.9:1 on white)
  [0.65, [154, 90, 12]],   // #9a5a0c (>= 5.4:1 on white)
  [1.0, [176, 52, 71]]     // #b03447 (>= 5.4:1 on white)
];

const TEXT_STOPS_DARK = [
  [0.0, [84, 207, 165]],   // #54cfa5 (>= 8.4:1 on #161f30)
  [0.35, [168, 209, 102]], // #a8d166 (>= 9.7:1 on #161f30)
  [0.65, [240, 179, 92]],  // #f0b35c (>= 8.8:1 on #161f30)
  [1.0, [242, 124, 141]]   // #f27c8d (>= 6.4:1 on #161f30)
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
