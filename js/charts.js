/**
 * MyfinanceSOS — Gráficos SVG Dimensional (limpios, táctiles, cero dependencias)
 */

import { formatPEN } from './data.js';

export function renderWeeklyBarsSVG(series) {
  const cap = series[0]?.cap || 40;
  const maxVal = Math.max(...series.map((s) => Math.max(s.spent, s.cap)), cap * 1.15) * 1.15;
  const w = 321;
  const h = 110;
  const padTop = 18;
  const padBottom = 8;
  const chartH = h - padTop - padBottom;
  const baseY = padTop + chartH;
  const capY = padTop + chartH - (cap / maxVal) * chartH;

  const colW = w / series.length;
  const barW = 28;

  const bars = series
    .map((item, idx) => {
      const isCurrent = idx === series.length - 1;
      const over = item.spent > item.cap;
      const barH = item.spent > 0 ? Math.max(8, (item.spent / maxVal) * chartH) : 5;
      const x = idx * colW + (colW - barW) / 2;
      const y = baseY - barH;
      const fill = over
        ? 'var(--coral)'
        : isCurrent
          ? (item.spent > 0 ? 'var(--ink-primary)' : 'var(--indigo)')
          : (item.spent > 0 ? 'var(--border-strong)' : 'var(--bg-pill)');

      const valLabel = item.spent > 0
        ? `<text x="${(x + barW / 2).toFixed(1)}" y="${Math.max(11, y - 6).toFixed(1)}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="9.5" fill="${over ? 'var(--coral)' : 'var(--ink-secondary)'}">S/${item.spent.toFixed(0)}</text>`
        : '';

      return `
        <g>
          <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW}" height="${barH.toFixed(1)}" rx="4" fill="${fill}" />
          ${valLabel}
        </g>
      `;
    })
    .join('');

  const axisRow = series
    .map((item, idx) => {
      const cls = idx === series.length - 1 ? 'active-label' : '';
      return `<span class="${cls}">${item.label}</span>`;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${w} ${h}" class="chart-svg" role="img" aria-label="Gasto semanal comparado con tu tope">
      <line x1="0" y1="${capY.toFixed(1)}" x2="${w}" y2="${capY.toFixed(1)}" stroke="var(--ochre)" stroke-width="1" stroke-dasharray="3 4" opacity="0.85" />
      <line x1="0" y1="${baseY}" x2="${w}" y2="${baseY}" stroke="var(--border-subtle)" stroke-width="1" />
      ${bars}
    </svg>
    <div class="chart-axis-row bars">${axisRow}</div>
  `;
}

export function renderCategoryDonutSVG(topCategories) {
  const total = topCategories.reduce((sum, c) => sum + c.total, 0);
  if (total <= 0) {
    return `
      <div class="empty-editorial">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--ink-muted)" stroke-width="1.6" stroke-linecap="round">
          <path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4"/>
        </svg>
        <p>Aún no hay gastos registrados este mes.</p>
      </div>
    `;
  }

  const size = 120;
  const r = 44;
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
          stroke-width="13"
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
          <span class="legend-val tabular">${formatPEN(item.total)} (${pct}%)</span>
        </div>
      `;
    })
    .join('');

  return `
    <div class="donut-layout">
      <svg viewBox="0 0 ${size} ${size}" class="donut-svg" role="img" aria-label="Distribución de gastos por categoría">
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--bg-pill)" stroke-width="13" />
        ${slices}
        <text x="${cx}" y="${cy - 4}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="8.5" fill="var(--ink-secondary)">30 DÍAS</text>
        <text x="${cx}" y="${cy + 11}" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="12.5" font-weight="500" fill="var(--ink-primary)">S/${total.toFixed(0)}</text>
      </svg>
      <div class="donut-legend">${legend}</div>
    </div>
  `;
}

export function renderDebtTrajectorySVG(months, initialDebt) {
  const points = [
    { label: 'Hoy', remaining: initialDebt },
    ...months.slice(0, 6).map((m) => ({ label: m.label.split(' ')[0], remaining: m.totalRemaining })),
  ];

  const maxVal = Math.max(initialDebt, 100);
  const w = 321;
  const h = 96;
  const padL = 8;
  const padR = 8;
  const padTop = 12;
  const padBottom = 10;
  const plotW = w - padL - padR;
  const plotH = h - padTop - padBottom;
  const baseY = padTop + plotH;

  const coords = points.map((pt, i) => {
    const x = padL + (i / Math.max(1, points.length - 1)) * plotW;
    const y = padTop + plotH - (pt.remaining / maxVal) * plotH;
    return { ...pt, x, y };
  });

  const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L${coords[coords.length - 1].x.toFixed(1)},${baseY} L${coords[0].x.toFixed(1)},${baseY} Z`;

  const dots = coords
    .map((c, i) => {
      const isFirst = i === 0;
      const isZero = c.remaining <= 0.01 && i === coords.length - 1;
      const isKeyMid = i === 1 || i === 2;
      if (!isFirst && !isZero && !isKeyMid) return '';
      const r = isFirst || isZero ? 3.8 : 2.4;
      const fill = isZero ? 'var(--sage)' : isFirst ? 'var(--ink-primary)' : 'var(--ink-secondary)';
      return `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="${r}" fill="${fill}" />`;
    })
    .join('');

  const axisRow = points
    .map((pt, i) => {
      const isZero = pt.remaining <= 0.01 && i === points.length - 1;
      return `<span class="${isZero ? 'sage-label' : ''}">${pt.label}</span>`;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${w} ${h}" class="chart-svg" role="img" aria-label="Proyección de descenso de deuda a cero">
      <defs>
        <linearGradient id="dimDebtFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--sage)" stop-opacity="0.24" />
          <stop offset="100%" stop-color="var(--sage)" stop-opacity="0.0" />
        </linearGradient>
      </defs>
      <line x1="0" y1="${padTop}" x2="${w}" y2="${padTop}" stroke="var(--border-subtle)" stroke-width="0.75" />
      <line x1="0" y1="${(padTop + plotH / 2).toFixed(1)}" x2="${w}" y2="${(padTop + plotH / 2).toFixed(1)}" stroke="var(--border-subtle)" stroke-width="0.75" />
      <line x1="0" y1="${baseY}" x2="${w}" y2="${baseY}" stroke="var(--border-subtle)" stroke-width="1" />
      <path d="${areaPath}" fill="url(#dimDebtFill)" />
      <path d="${linePath}" fill="none" stroke="var(--ink-primary)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
      ${dots}
    </svg>
    <div class="chart-axis-row">${axisRow}</div>
  `;
}
