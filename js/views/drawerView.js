/**
 * views/drawerView.js — Slide-over province detail drawer with lazy-loaded PDF evidence support.
 */

import { SOURCE_LABELS } from "../config.js?v=20261221_10";
import { esc, fmtNum, safeUrl } from "../utils.js?v=20261221_10";
import { setHtml, setText } from "./dom.js?v=20261221_10";

export function renderDrawerContent(store, province, evidence = null, isLoadingEvidence = false) {
  const m = store.mode();
  const per = store.period();
  const pStats = store.periodStats(province);
  const pRank = store.getPeriodZamRank(province.slug);
  const pRankTotal = store.getPeriodRankable().length;
  const vals = store.vals(province);
  const rg = m.regions.find((r) => r.slug === province.region_slug);
  const rr = store.regRank26(province);
  const notes = evidence?.notes || province.notes || "";

  setText("drawerTitle", province.il);
  setText("drawerKurum", `${province.kurum} · ${province.region} Bölgesi`);
  setHtml(
    "drawerBadges",
    `
    <span class="badge ${province.type === "buyuksehir" ? "badge-blue" : "badge-slate"}">${province.type === "buyuksehir" ? "Büyükşehir SKİ" : "İl Belediyesi"}</span>
    <span class="badge badge-slate">${esc(province.region)}${rr ? ` #${rr[0]}/${rr[1]}` : ""}</span>
    <span class="badge ${province.filled_count === 11 ? "badge-emerald" : "badge-amber"}">${province.filled_count}/11 Su+Atıksu</span>
    ${store.rank26(province) ? `<span class="badge badge-slate">TR 2026: #${store.rank26(province)}/${m.summary.count_2026}</span>` : ""}
    ${pRank ? `<span class="badge badge-rose">${esc(per.label)} Zam: #${pRank}/${pRankTotal}</span>` : ""}
    `
  );

  const yearRowsHtml = store.years
    .map((y) => {
      const base = province.details?.[y] || {};
      const ev = evidence?.years?.[y] || {};
      const price = base.price ?? province.prices[y] ?? null;
      const atiksu = base.atiksu ?? province.atiksu[y] ?? null;
      const total = base.total_su_atiksu ?? province.totals[y] ?? null;

      if (price !== null || total !== null) {
        const sourceType = ev.source_type || base.source_type;
        const st = SOURCE_LABELS[sourceType] || sourceType || "Resmî Kaynak";
        const topHtml =
          total !== null
            ? price !== null && atiksu !== null
              ? `<strong class="mono">${fmtNum(total)} ₺/m³</strong>
                 <span class="atiksu-sub">Su: ${fmtNum(price)} ₺<br/>Atıksu: ${fmtNum(atiksu)} ₺</span>`
              : `<strong class="mono">${fmtNum(total)} ₺/m³</strong>
                 <span class="atiksu-sub">Birleşik Su+Atıksu${atiksu !== null ? `<br/>Atıksu: ${fmtNum(atiksu)} ₺` : ""}</span>`
            : `<strong class="mono">${fmtNum(price)} ₺/m³</strong>
               <span class="atiksu-sub">Sadece Saf Su</span>`;

        const url = safeUrl(base.source_url || province.official_site);
        const linkHtml = url
          ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">${esc(base.source_title || url)} ↗</a>`
          : `<span>${esc(base.source_title || "")}</span>`;

        const tier = ev.tier || base.tier;
        const eff = ev.eff || base.eff;
        const taxNote = ev.tax_note || base.tax_note;
        const quote = ev.evidence_quote || base.evidence_quote;

        return `
          <div class="drawer-year-row">
            <strong class="mono">${esc(y)}</strong>
            <div>${topHtml}</div>
            <div>
              ${linkHtml}
              <div class="drawer-year-meta">
                <span class="badge badge-slate">${esc(st)}</span>
                ${tier ? ` ${esc(tier)} · ` : " "}${eff ? `Yürürlük: ${esc(eff)}` : ""}
                ${taxNote ? `<br/>${esc(taxNote)}` : ""}
              </div>
              ${
                quote
                  ? `<details class="evidence-details"><summary>Belge alıntısı</summary><div class="evidence-quote">“${esc(quote)}”</div></details>`
                  : isLoadingEvidence
                  ? `<div class="drawer-year-meta">Belge alıntısı yükleniyor…</div>`
                  : ""
              }
            </div>
          </div>
        `;
      }

      const missReason = ev.missing_reason || base.missing_reason || (isLoadingEvidence ? "Detay yükleniyor…" : "Bu yıl için çevrimiçi resmî kayıt bulunamadı.");
      return `
        <div class="drawer-year-row is-missing">
          <strong class="mono">${esc(y)}</strong>
          <span class="empty-cell mono">Arşivde Yok</span>
          <div class="drawer-year-meta">${esc(missReason)}</div>
        </div>
      `;
    })
    .join("");

  setHtml(
    "drawerBody",
    `
    <div class="drawer-kpis">
      <div class="drawer-kpi">
        <span>${esc(per.startYear)} ${esc(m.short_label)}</span>
        <strong class="mono">${vals[per.startYear] !== null ? `${fmtNum(vals[per.startYear])} ₺` : "Yok"}</strong>
      </div>
      <div class="drawer-kpi">
        <span>2026 ${esc(m.short_label)}</span>
        <strong class="mono">${vals["2026"] !== null ? `${fmtNum(vals["2026"])} ₺` : "Yok"}</strong>
      </div>
      <div class="drawer-kpi">
        <span>${esc(province.region)} Ort.</span>
        <strong class="mono">${rg?.avg_2026 !== null && rg?.avg_2026 !== undefined ? `${fmtNum(rg.avg_2026)} ₺` : "—"}</strong>
      </div>
      <div class="drawer-kpi">
        <span>${esc(per.range)}</span>
        <strong class="mono ${pStats.pct !== null ? (pStats.pct < 0 ? "neg-pct" : "pos-pct") : ""}">${pStats.pct !== null ? `${fmtNum(pStats.kat)}x` : "—"}</strong>
      </div>
    </div>

    ${province.filled_count_any > 0 ? `<div class="drawer-chart-wrap"><canvas id="drawerChartCanvas" role="img" aria-label="${esc(province.il)} 2016–2026 yıllık su ve atıksu fiyat grafiği"></canvas></div>` : ""}
    ${notes ? `<div class="drawer-note">${esc(notes)}</div>` : ""}

    <h3 class="drawer-section-title">2016–2026 Resmî Tarife Kanıtları</h3>
    <div>${yearRowsHtml}</div>
    `
  );
}
