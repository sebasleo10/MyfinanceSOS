/**
 * MyfinanceSOS — Gráficos SVG Retina (cero dependencias, ultra rápidos en Safari iOS)
 */

import { formatPEN } from './data.js';

/**
 * Gráfico de barras: Gasto variable de las últimas 4 semanas vs tope semanal
 */
export function renderWeeklyBarsSVG(series) {
  const maxVal = Math.max(...series.map((s) => Math.max(s.spent, s.cap)), 45) * 1.18;
  const w = 320;
  const h = 152;
  const padTop = 22;
  const padBottom = 28;
  const chartH = h - padTop - padBottom;
  const cap = series[0]?.cap || 40;
  const capY = padTop + chartH - (cap / maxVal) * chartH;

  const colW = w / series.length;
  const barW = 36;

  const bars = series
    .map((item, idx) => {
      const barH = Math.max(4, (item.spent / maxVal) * chartH);
      const x = idx * colW + (colW - barW) / 2;
      const y = padTop + chartH - barH;
      const over = item.spent > item.cap;
      const fill = over ? '#E11D48' : idx === series.length - 1 ? '#0F766E' : '#14B8A6';
      const labelColor = idx === series.length - 1 ? 'var(--text-primary)' : 'var(--text-secondary)';

      return `
        <g>
          <rect x="${x}" y="${padTop}" width="${barW}" height="${chartH}" rx="10" fill="var(--surface-muted)" opacity="0.65"/>
          <rect x="${x}" y="${y}" width="${barW}" height="${barH}" rx="10" fill="${fill}"/>
          <text x="${x + barW / 2}" y="${Math.max(13, y - 6)}" text-anchor="middle" font-size="10.5" font-weight="600" fill="${over ? '#E11D48' : 'var(--text-primary)'}">
            S/${item.spent.toFixed(0)}
          </text>
          <text x="${x + barW / 2}" y="${h - 8}" text-anchor="middle" font-size="10.5" font-weight="${idx === series.length - 1 ? '700' : '500'}" fill="${labelColor}">
            ${item.label}
          </text>
        </g>
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${w} ${h}" class="chart-svg" role="img" aria-label="Gasto semanal comparado con tu tope">
      <line x1="8" y1="${capY}" x2="${w - 8}" y2="${capY}" stroke="#D97706" stroke-width="1.5" stroke-dasharray="4 4"/>
      <text x="${w - 10}" y="${Math.max(11, capY - 5)}" text-anchor="end" font-size="9.5" font-weight="600" fill="#D97706">
        Tope S/${cap.toFixed(0)}
      </text>
      ${bars}
    </svg>
  `;
}

/**
 * Gráfico de dona por categoría (últimos 30 días)
 */
export function renderCategoryDonutSVG(topCategories) {
  const total = topCategories.reduce((sum, c) => sum + c.total, 0);
  if (total <= 0) {
    return `
      <div class="empty-chart">
        <p>Aún no hay gastos registrados este mes.</p>
        <span>Cuando agregues gastos o conectes Gmail, verás aquí tu mapa real por categoría.</span>
      </div>
    `;
  }

  const size = 148;
  const r = 52;
  const cx = size / 2;
  const cy = size / 2;
  const circ = 2 * Math.PI * r;

  let offset = 0;
  const slices = topCategories
    .map((item) => {
      const frac = item.total / total;
      const dash = frac * circ;
      const seg = `
        <circle
          cx="${cx}" cy="${cy}" r="${r}"
          fill="none"
          stroke="${item.meta.color}"
          stroke-width="20"
          stroke-dasharray="${dash} ${circ - dash}"
          stroke-dashoffset="${-offset}"
          transform="rotate(-90 ${cx} ${cy})"
        />
      `;
      offset += dash;
      return seg;
    })
    .join('');

  const legend = topCategories
    .slice(0, 5)
    .map((item) => {
      const pct = Math.round((item.total / total) * 100);
      return `
        <div class="donut-legend-row">
          <span class="dot" style="background:${item.meta.color}"></span>
          <span class="legend-name">${item.meta.label}</span>
          <span class="legend-val tabular">${formatPEN(item.total)} <small>(${pct}%)</small></span>
        </div>
      `;
    })
    .join('');

  return `
    <div class="donut-layout">
      <svg viewBox="0 0 ${size} ${size}" class="donut-svg" role="img" aria-label="Distribución de gastos por categoría">
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--surface-muted)" stroke-width="20"/>
        ${slices}
        <text x="${cx}" y="${cy - 4}" text-anchor="middle" font-size="9.5" fill="var(--text-secondary)">30 días</text>
        <text x="${cx}" y="${cy + 12}" text-anchor="middle" font-size="13" font-weight="700" fill="var(--text-primary)">S/${total.toFixed(0)}</text>
      </svg>
      <div class="donut-legend">${legend}</div>
    </div>
  `;
}

/**
 * Curva de descenso de deuda mes a mes hacia S/ 0
 */
export function renderDebtTrajectorySVG(months, initialDebt) {
  const points = [
    { label: 'Hoy', remaining: initialDebt },
    ...months.slice(0, 6).map((m) => ({ label: m.label.split(' ')[0], remaining: m.totalRemaining })),
  ];

  const maxVal = Math.max(initialDebt, 100);
  const w = 320;
  const h = 148;
  const padL = 18;
  const padR = 18;
  const padTop = 22;
  const padBottom = 26;
  const plotW = w - padL - padR;
  const plotH = h - padTop - padBottom;

  const coords = points.map((pt, i) => {
    const x = padL + (i / Math.max(1, points.length - 1)) * plotW;
    const y = padTop + plotH - (pt.remaining / maxVal) * plotH;
    return { ...pt, x, y };
  });

  const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L${coords[coords.length - 1].x.toFixed(1)},${(padTop + plotH).toFixed(1)} L${coords[0].x.toFixed(1)},${(padTop + plotH).toFixed(1)} Z`;

  const dots = coords
    .map((c, i) => {
      const isZero = c.remaining <= 0.01;
      const showLabel = i === 0 || i === 1 || i === 2 || isZero || i === coords.length - 1;
      return `
        <g>
          <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="${isZero ? 5 : 3.8}" fill="${isZero ? '#059669' : '#0F766E'}" stroke="var(--card-bg)" stroke-width="2"/>
          ${
            showLabel
              ? `<text x="${c.x.toFixed(1)}" y="${Math.max(12, c.y - 8)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${isZero ? '#059669' : 'var(--text-primary)'}">S/${c.remaining.toFixed(0)}</text>`
              : ''
          }
          <text x="${c.x.toFixed(1)}" y="${h - 7}" text-anchor="middle" font-size="10" fill="var(--text-secondary)">${c.label}</text>
        </g>
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${w} ${h}" class="chart-svg" role="img" aria-label="Proyección de descenso de deuda a cero">
      <defs>
        <linearGradient id="debtGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0F766E" stop-opacity="0.28"/>
          <stop offset="100%" stop-color="#0F766E" stop-opacity="0.02"/>
        </linearGradient>
      </defs>
      <path d="${areaPath}" fill="url(#debtGrad)"/>
      <path d="${linePath}" fill="none" stroke="#0F766E" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
      ${dots}
    </svg>
  `;
}
