/**
 * charts.js — Chart.js lifecycle & rendering manager.
 * Single Responsibility: Owns all 7 Chart.js instances and canvas rendering.
 * Dependency Inversion: Receives store & interaction callbacks via constructor.
 */

import { COLORS, PALETTE, getChartTheme } from "./config.js";
import { fmtNum, fmtPct, rankGradientColor, safeColor, severityRatio } from "./utils.js";

function configureChartDefaults() {
  if (!window.Chart) return;
  const Chart = window.Chart;
  Chart.defaults.font.family = '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  Chart.defaults.plugins.tooltip.cornerRadius = 10;
  Chart.defaults.plugins.tooltip.padding = 10;
  Chart.defaults.plugins.tooltip.titleFont = { weight: "700", size: 12 };
  Chart.defaults.plugins.tooltip.bodyFont = { size: 12 };
  Chart.defaults.plugins.tooltip.displayColors = true;
  Chart.defaults.plugins.tooltip.boxPadding = 4;
}

function setText(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

export class ChartManager {
  constructor(store, { onSelectProvince, onSelectRegion }) {
    this.store = store;
    this.onSelectProvince = onSelectProvince;
    this.onSelectRegion = onSelectRegion;
    this.instances = new Map();
    configureChartDefaults();
  }

  _replace(key, canvas, config) {
    if (!canvas || !window.Chart) return null;
    const prev = this.instances.get(key);
    if (prev) prev.destroy();
    const chart = new window.Chart(canvas, config);
    this.instances.set(key, chart);
    return chart;
  }

  destroy(key) {
    const prev = this.instances.get(key);
    if (prev) {
      prev.destroy();
      this.instances.delete(key);
    }
  }

  renderRegionCharts(sortedRegions) {
    const s = this.store;
    const m = s.mode();
    const per = s.period();
    const pYears = s.periodYears();
    const mLabel = m.short_label;
    const th = getChartTheme();
    const trYearAvg = m.summary.by_year?.[s.regionYear]?.avg ?? null;

    setText(
      "regionBarTitle",
      s.regionSort === "zam"
        ? `7 Bölge ${per.label} Ortalama ${mLabel} Zam Sıralaması (${per.range})`
        : `${s.regionYear} Yılı 7 Bölge Ortalama ${mLabel} Sıralaması`
    );
    setText(
      "regionBarSub",
      s.regionSort === "zam"
        ? `${per.range} sıralanabilir illerin bölge ortalaması`
        : `Türkiye ortalaması: ${fmtNum(trYearAvg)} TL/m³`
    );

    const regAvgPlugin = {
      id: "regAvgPlugin",
      afterDatasetsDraw(chart) {
        if (s.regionSort !== "avg" || !trYearAvg || !chart.scales.x) return;
        const x = chart.scales.x.getPixelForValue(trYearAvg);
        const { top, bottom } = chart.chartArea;
        const c = chart.ctx;
        c.save();
        c.strokeStyle = COLORS.rose;
        c.lineWidth = 1.5;
        c.setLineDash([5, 4]);
        c.beginPath();
        c.moveTo(x, top);
        c.lineTo(x, bottom);
        c.stroke();
        c.fillStyle = COLORS.rose;
        c.font = "600 11px 'JetBrains Mono', monospace";
        c.fillText(`TR Ort: ${fmtNum(trYearAvg)} ₺`, x + 5, top - 6);
        c.restore();
      }
    };

    const regValues = sortedRegions.map((r) => (s.regionSort === "zam" ? r.period_avg_zam : r.yr_avg));
    const validRegVals = regValues.filter((v) => v !== null && v !== undefined);
    const regMin = validRegVals.length ? Math.min(...validRegVals) : 0;
    const regMax = validRegVals.length ? Math.max(...validRegVals) : 1;
    const regColors = sortedRegions.map((_, idx) =>
      rankGradientColor(severityRatio(regValues[idx], regMin, regMax, idx, sortedRegions.length))
    );

    this._replace("regionBar", document.getElementById("regionBarChart"), {
      type: "bar",
      data: {
        labels: sortedRegions.map(
          (r, idx) => `${idx + 1}. ${r.slug === "dogu_anadolu" ? `★ ${r.name}` : r.name}`
        ),
        datasets: [
          {
            label: s.regionSort === "zam" ? `${per.label} Ort. Zam (%)` : `${s.regionYear} Ort. ${mLabel} (TL/m³)`,
            data: regValues,
            backgroundColor: regColors,
            borderRadius: 6,
            barThickness: 22
          }
        ]
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 220 },
        layout: { padding: { top: 20, right: 16 } },
        onClick: (_, els) => {
          if (els.length && this.onSelectRegion) {
            this.onSelectRegion(sortedRegions[els[0].index].slug);
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: th.tooltipBg,
            callbacks: {
              label: (item) => {
                const rg = sortedRegions[item.dataIndex];
                if (s.regionSort === "zam") {
                  return `${per.label} Ort. Zam: ${fmtPct(rg.period_avg_zam, 1)} (${rg.period_rankable_count} il) · 2026 Ort: ${fmtNum(rg.avg_2026)} ₺`;
                }
                return `${s.regionYear} Ort: ${fmtNum(rg.yr_avg)} TL/m³ (Medyan: ${fmtNum(rg.yr_median)} ₺ · ${rg.yr_count}/${rg.total_provinces} il)`;
              }
            }
          }
        },
        scales: {
          x: {
            grid: { color: th.grid },
            ticks: {
              color: th.soft,
              font: { family: "JetBrains Mono", size: 11 },
              callback: (v) => (s.regionSort === "zam" ? `%${fmtNum(v, 0)}` : `${fmtNum(v, 0)} ₺`)
            }
          },
          y: {
            grid: { display: false },
            ticks: { color: th.text, font: { family: "Plus Jakarta Sans", size: 12, weight: 700 } }
          }
        }
      },
      plugins: [regAvgPlugin]
    });

    // 7-Region Period Trend Line Chart
    setText("regionTrendTitle", `7 Bölge ${per.label} ${mLabel} Ortalaması (${per.range})`);

    const trendDatasets = m.regions.map((rg) => {
      const col = safeColor(rg.color, COLORS.primary);
      return {
        label: rg.slug === "dogu_anadolu" ? "★ Doğu Anadolu Ort." : rg.name,
        data: pYears.map((y) => rg.by_year?.[y]?.avg ?? null),
        borderColor: col,
        backgroundColor: col,
        borderWidth: rg.slug === "dogu_anadolu" ? 2.8 : 1.9,
        pointRadius: rg.slug === "dogu_anadolu" ? 3.8 : 2.3,
        tension: 0.22,
        spanGaps: true
      };
    });

    if (s.regionShowVan) {
      const van = s.getProvince("van");
      if (van) {
        trendDatasets.unshift({
          label: "★ Van (VASKİ)",
          data: pYears.map((y) => s.vals(van)[y]),
          borderColor: COLORS.amber,
          backgroundColor: COLORS.amber,
          borderDash: [5, 3],
          borderWidth: 3,
          pointRadius: 4,
          tension: 0.22,
          spanGaps: true
        });
      }
    }

    this._replace("regionTrend", document.getElementById("regionTrendChart"), {
      type: "line",
      data: { labels: pYears, datasets: trendDatasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 220 },
        layout: { padding: { left: 8, right: 8, top: 6 } },
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: {
            position: "bottom",
            labels: {
              color: th.text,
              usePointStyle: true,
              boxWidth: 8,
              padding: 10,
              font: { family: "Plus Jakarta Sans", size: 11 }
            }
          },
          tooltip: {
            backgroundColor: th.tooltipBg,
            callbacks: {
              label: (item) =>
                `${item.dataset.label}: ${item.raw !== null ? `${fmtNum(item.raw)} TL/m³` : "Veri yok"}`
            }
          }
        },
        scales: {
          x: {
            grid: { color: th.grid },
            ticks: { color: th.text, font: { family: "JetBrains Mono", size: 11, weight: 600 } }
          },
          y: {
            grid: { color: th.grid },
            ticks: {
              color: th.soft,
              font: { family: "JetBrains Mono", size: 11 },
              callback: (v) => `${fmtNum(v, 0)} ₺`
            }
          }
        }
      }
    });
  }

  renderTrendChart() {
    const s = this.store;
    const th = getChartTheme();
    const m = s.mode();
    const per = s.period();
    const pYears = s.periodYears();
    const pYoyKeys = s.periodYoyKeys();
    const mLabel = m.short_label;

    const titleText =
      s.trendMode === "price"
        ? `Çoklu İl ${per.label} ${mLabel} Seyri (${per.range})`
        : s.trendMode === "yoy"
        ? `Çoklu İl Yıllık ${mLabel} Zam Oranları (${per.range})`
        : `Çoklu İl ${per.label} ${mLabel} Endeksi (${per.startYear} = 100)`;
    setText("trendChartTitle", titleText);

    const labels = s.trendMode === "yoy" ? pYoyKeys.map((k) => k.replace("-", "→")) : pYears;

    const datasets = s.trendSlugs
      .map((slug, idx) => {
        const p = s.getProvince(slug);
        if (!p) return null;
        const color = slug === "van" ? COLORS.amber : PALETTE[(idx + 1) % PALETTE.length];
        let vals;
        if (s.trendMode === "price") {
          vals = pYears.map((y) => s.vals(p)[y]);
        } else if (s.trendMode === "yoy") {
          vals = pYoyKeys.map((k) => s.yoy(p)[k]);
        } else {
          const base = s.vals(p)[per.startYear];
          vals = pYears.map((y) => {
            const v = s.vals(p)[y];
            return base && base > 0 && v !== null ? Number(((v / base) * 100).toFixed(1)) : null;
          });
        }
        return {
          label: slug === "van" ? "★ Van" : p.il,
          data: vals,
          borderColor: color,
          backgroundColor: color,
          borderWidth: slug === "van" ? 3.2 : 2.1,
          pointRadius: slug === "van" ? 4.5 : 3.2,
          pointHoverRadius: 6.5,
          tension: 0.22,
          spanGaps: true,
          borderRadius: 5
        };
      })
      .filter(Boolean);

    if (s.showTrAvg && s.trendMode !== "yoy") {
      const avgVals = pYears.map((y) => m.summary.by_year?.[y]?.avg ?? null);
      const baseAvg = avgVals[0];
      const dataArr =
        s.trendMode === "price"
          ? avgVals
          : avgVals.map((v) => (baseAvg && v !== null ? Number(((v / baseAvg) * 100).toFixed(1)) : null));
      datasets.push({
        label: "Türkiye Ortalaması",
        data: dataArr,
        borderColor: COLORS.slate,
        backgroundColor: COLORS.slate,
        borderDash: [6, 4],
        borderWidth: 2,
        pointRadius: 2.3,
        tension: 0.22,
        spanGaps: true
      });
    }

    this._replace("trend", document.getElementById("trendChart"), {
      type: s.trendMode === "yoy" ? "bar" : "line",
      data: { labels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 220 },
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: {
            position: "bottom",
            labels: {
              color: th.text,
              usePointStyle: true,
              boxWidth: 8,
              padding: 12,
              font: { family: "Plus Jakarta Sans", size: 12 }
            }
          },
          tooltip: {
            backgroundColor: th.tooltipBg,
            callbacks: {
              label: (item) => {
                const v = item.raw;
                if (v === null || v === undefined) return `${item.dataset.label}: Arşivde yok`;
                if (s.trendMode === "price") return `${item.dataset.label}: ${fmtNum(v)} TL/m³`;
                if (s.trendMode === "yoy") return `${item.dataset.label}: ${fmtPct(v)}`;
                return `${item.dataset.label}: ${fmtNum(v, 1)} (${fmtNum(v / 100, 2)}x)`;
              }
            }
          }
        },
        scales: {
          x: {
            grid: { color: th.grid },
            ticks: { color: th.text, font: { family: "JetBrains Mono", size: 11, weight: 600 } }
          },
          y: {
            grid: { color: th.grid },
            ticks: {
              color: th.soft,
              font: { family: "JetBrains Mono", size: 11 },
              callback: (v) =>
                s.trendMode === "price" ? `${fmtNum(v, 0)} ₺` : s.trendMode === "yoy" ? `%${fmtNum(v, 0)}` : fmtNum(v, 0)
            }
          }
        }
      }
    });
  }

  renderZamChart() {
    const s = this.store;
    const th = getChartTheme();
    const m = s.mode();
    const { list, periodLabel } = s.getZamSeries();

    setText("zamChartTitle", `${periodLabel} ${m.short_label} Zam Sıralaması (${list.length} İl)`);

    const inner = document.getElementById("zamChartInner");
    if (inner) inner.style.height = `${Math.max(440, list.length * 24 + 48)}px`;

    const labels = list.map((x, idx) => `${idx + 1}. ${x.slug === "van" ? "★ Van" : x.il}`);
    const values = list.map((x) => (s.zamMetric === "pct" ? x.pct : x.kat));
    const minV = values.length ? Math.min(...values) : 0;
    const maxV = values.length ? Math.max(...values) : 1;
    const colors = list.map((_, idx) =>
      rankGradientColor(severityRatio(values[idx], minV, maxV, idx, list.length))
    );

    this._replace("zam", document.getElementById("zamChart"), {
      type: "bar",
      data: {
        labels,
        datasets: [
          {
            label: s.zamMetric === "pct" ? "Zam (%)" : "Artış (Kat)",
            data: values,
            backgroundColor: colors,
            borderColor: list.map((x) => (x.slug === "van" ? th.text : "transparent")),
            borderWidth: list.map((x) => (x.slug === "van" ? 1.5 : 0)),
            borderRadius: 5,
            barThickness: 14
          }
        ]
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        layout: { padding: { left: 12, right: 16 } },
        onClick: (_, els) => {
          if (els.length && this.onSelectProvince) {
            this.onSelectProvince(list[els[0].index].slug);
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: th.tooltipBg,
            callbacks: {
              label: (item) => {
                const row = list[item.dataIndex];
                return `${fmtPct(row.pct)} (${fmtNum(row.kat)} kat) · ${fmtNum(row.p0)} → ${fmtNum(row.p26)} TL/m³ · ${row.region}`;
              }
            }
          }
        },
        scales: {
          x: {
            position: "top",
            grid: { color: th.grid },
            ticks: {
              color: th.soft,
              font: { family: "JetBrains Mono", size: 11 },
              callback: (v) => (s.zamMetric === "pct" ? `%${fmtNum(v, 0)}` : `${fmtNum(v, 1)}x`)
            }
          },
          y: {
            grid: { display: false },
            ticks: { autoSkip: false, color: th.text, font: { family: "Plus Jakarta Sans", size: 11, weight: 600 } }
          }
        }
      }
    });
  }

  renderBarYearChart() {
    const s = this.store;
    const th = getChartTheme();
    const m = s.mode();
    const { list, yrAll, activeRegion, scopeAvg } = s.getBarYearSeries();
    const scopeLabel = activeRegion ? `${activeRegion.name} · ` : "";

    setText("barYearTitle", `${s.barYear} Yılı ${scopeLabel}${m.short_label} Fiyatları (${list.length} İl)`);
    setText(
      "barYearSub",
      `${activeRegion ? activeRegion.name : "Türkiye"} ortalaması: ${fmtNum(scopeAvg)} TL/m³`
    );

    const inner = document.getElementById("bar2026Inner");
    if (inner) inner.style.height = `${Math.max(320, list.length * 22 + 52)}px`;

    const values = list.map((x) => x.val);
    const minV = values.length ? Math.min(...values) : 0;
    const maxV = values.length ? Math.max(...values) : 1;
    const n = list.length;
    const colors = list.map((x, idx) => {
      // Keep highest price = red (rank 0) and lowest price = green (rank n-1) even when sorted ascending
      const descIdx = s.bar2026Dir === "asc" ? n - 1 - idx : idx;
      return rankGradientColor(severityRatio(x.val, minV, maxV, descIdx, n));
    });

    const rankBySlug = new Map(yrAll.map((z, i) => [z.slug, i + 1]));

    const avgLinePlugin = {
      id: "avgLinePlugin",
      afterDatasetsDraw(chart) {
        if (!scopeAvg || !chart.scales.x) return;
        const x = chart.scales.x.getPixelForValue(scopeAvg);
        const { top, bottom } = chart.chartArea;
        const c = chart.ctx;
        c.save();
        c.strokeStyle = COLORS.rose;
        c.lineWidth = 1.5;
        c.setLineDash([5, 4]);
        c.beginPath();
        c.moveTo(x, top);
        c.lineTo(x, bottom);
        c.stroke();
        c.fillStyle = COLORS.rose;
        c.font = "600 11px 'JetBrains Mono', monospace";
        c.fillText(`Ort: ${fmtNum(scopeAvg)} ₺`, x + 5, 14);
        c.restore();
      }
    };

    this._replace("barYear", document.getElementById("bar2026Chart"), {
      type: "bar",
      data: {
        labels: list.map((x, idx) => {
          const displayRank = s.bar2026Dir === "asc" ? n - idx : idx + 1;
          return `${displayRank}. ${x.slug === "van" ? "★ Van" : x.il}`;
        }),
        datasets: [
          {
            label: `${s.barYear} ${m.short_label} (TL/m³)`,
            data: values,
            backgroundColor: colors,
            borderColor: list.map((x) => (x.slug === "van" ? th.text : "transparent")),
            borderWidth: list.map((x) => (x.slug === "van" ? 1.5 : 0)),
            borderRadius: 4,
            barThickness: 13
          }
        ]
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        layout: { padding: { top: 24, left: 14, right: 20 } },
        onClick: (_, els) => {
          if (els.length && this.onSelectProvince) {
            this.onSelectProvince(list[els[0].index].slug);
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: th.tooltipBg,
            callbacks: {
              label: (item) => {
                const row = list[item.dataIndex];
                const rank = rankBySlug.get(row.slug) || "—";
                const brk = s.isTotal()
                  ? row.su !== null && row.atiksu !== null
                    ? ` (Su ${fmtNum(row.su)} + Atıksu ${fmtNum(row.atiksu)})`
                    : " (Birleşik Su+Atıksu)"
                  : row.atiksu !== null
                  ? ` (+${fmtNum(row.atiksu)} atıksu)`
                  : "";
                return `${fmtNum(row.val)} TL/m³${brk} · ${row.region} · TR #${rank}/${yrAll.length}`;
              }
            }
          }
        },
        scales: {
          x: {
            position: "top",
            grid: { color: th.grid },
            ticks: { color: th.soft, font: { family: "JetBrains Mono", size: 11 }, callback: (v) => `${v} ₺` }
          },
          y: {
            grid: { display: false },
            ticks: { autoSkip: false, color: th.text, font: { family: "Plus Jakarta Sans", size: 11, weight: 600 } }
          }
        }
      },
      plugins: [avgLinePlugin]
    });
  }

  renderCompareChart(activeProvinces) {
    const s = this.store;
    const th = getChartTheme();
    const m = s.mode();
    const pYears = s.periodYears();

    this._replace("compare", document.getElementById("compareChart"), {
      type: "line",
      data: {
        labels: pYears,
        datasets: activeProvinces.map((p, idx) => {
          const color = p.slug === "van" ? COLORS.amber : PALETTE[(idx + 1) % PALETTE.length];
          return {
            label: p.slug === "van" ? "★ Van" : p.il,
            data: pYears.map((y) => s.vals(p)[y]),
            borderColor: color,
            backgroundColor: color,
            borderWidth: p.slug === "van" ? 3 : 2.1,
            pointRadius: 3.8,
            tension: 0.22,
            spanGaps: true
          };
        })
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 220 },
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { position: "bottom", labels: { color: th.text, usePointStyle: true } },
          tooltip: {
            backgroundColor: th.tooltipBg,
            callbacks: {
              label: (item) =>
                `${item.dataset.label}: ${
                  item.raw !== null ? `${fmtNum(item.raw)} TL/m³ (${m.short_label})` : "Veri yok"
                }`
            }
          }
        },
        scales: {
          x: {
            grid: { color: th.grid },
            ticks: { color: th.text, font: { family: "JetBrains Mono", size: 11, weight: 600 } }
          },
          y: {
            grid: { color: th.grid },
            ticks: { color: th.soft, font: { family: "JetBrains Mono", size: 11 }, callback: (v) => `${v} ₺` }
          }
        }
      }
    });
  }

  renderDrawerChart(province) {
    const s = this.store;
    const canvas = document.getElementById("drawerChartCanvas");
    if (!canvas || !province || province.filled_count_any <= 0) {
      this.destroy("drawer");
      return;
    }

    const th = getChartTheme();
    const hasSplit = s.years.some((y) => province.prices[y] !== null && province.atiksu[y] !== null && province.atiksu[y] > 0);
    const hasCombinedOnly = s.years.some((y) => province.prices[y] === null && province.totals[y] !== null);
    const datasets = [];

    if (hasSplit || !hasCombinedOnly) {
      datasets.push({
        label: "Saf Su (TL/m³)",
        data: s.years.map((y) => province.prices[y]),
        backgroundColor: province.slug === "van" ? COLORS.amber : COLORS.primary,
        borderRadius: 4
      });
      if (hasSplit) {
        datasets.push({
          label: "Atıksu (TL/m³)",
          data: s.years.map((y) => province.atiksu[y]),
          backgroundColor: province.slug === "van" ? COLORS.amberSoft : COLORS.primaryLight,
          borderRadius: 4
        });
      }
    }

    if (hasCombinedOnly) {
      datasets.push({
        label: "Birleşik Su+Atıksu (TL/m³)",
        data: s.years.map((y) => (province.prices[y] === null ? province.totals[y] : null)),
        backgroundColor: province.slug === "van" ? COLORS.amberDark : COLORS.primaryDark,
        borderRadius: 4
      });
    }

    this._replace("drawer", canvas, {
      type: "bar",
      data: { labels: s.years, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 180 },
        plugins: {
          legend: {
            display: datasets.length > 1,
            position: "bottom",
            labels: { color: th.text, boxWidth: 10, font: { size: 11 } }
          }
        },
        scales: {
          x: {
            stacked: true,
            grid: { display: false },
            ticks: { color: th.text, font: { family: "JetBrains Mono", size: 10, weight: 600 } }
          },
          y: {
            stacked: true,
            grid: { color: th.grid },
            ticks: { color: th.soft, font: { family: "JetBrains Mono", size: 10 }, callback: (v) => `${v} ₺` }
          }
        }
      }
    });
  }
}
