/**
 * MyfinanceSOS — Authentic Dimensional Editorial UI Renderers
 */

import {
  CATEGORIES,
  ACCOUNTS,
  formatPEN,
  splitPEN,
  formatShortDate,
  formatFullDate,
  getCategoryMeta,
  getAccountMeta,
  toLocalISODate,
} from './data.js';
import { computeDashboardMetrics, simulateDebtFreeRoadmap } from './debtEngine.js';
import { analyzeSpendingHabits } from './habitEngine.js';
import { renderWeeklyBarsSVG, renderCategoryDonutSVG, renderDebtTrajectorySVG } from './charts.js';

export function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderMonochromeCatIcon(catId) {
  const icons = {
    transporte: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="13" rx="2"/><path d="M4 11h16"/><circle cx="8" cy="19" r="1.5"/><circle cx="16" cy="19" r="1.5"/></svg>',
    comida: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/></svg>',
    salidas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M17 8h1a4 4 0 0 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/></svg>',
    suscripciones: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>',
    deuda: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
    ingreso: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>',
    riesgo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
    personal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><line x1="3" y1="6" x2="21" y2="6"/></svg>',
  };
  return icons[catId] || icons.personal;
}

/* =========================================================================
   HEADER SUBBAR (Dimensional Underlined Sub-Tabs on Hoy)
   ========================================================================= */
export function renderTopSubbar(activeTab, hoySubTab) {
  if (activeTab === 'hoy') {
    return `
      <div class="sub-tabs" role="tablist" aria-label="Vistas de Hoy">
        <button class="sub-tab-btn ${hoySubTab === 'resumen' ? 'active' : ''}" role="tab" aria-selected="${hoySubTab === 'resumen'}" data-action="set-hoy-subtab" data-subtab="resumen">
          RESUMEN
        </button>
        <button class="sub-tab-btn ${hoySubTab === 'movimientos' ? 'active' : ''}" role="tab" aria-selected="${hoySubTab === 'movimientos'}" data-action="set-hoy-subtab" data-subtab="movimientos">
          MOVIMIENTOS
        </button>
      </div>
    `;
  }
  return '<div class="header-divider"></div>';
}

/* =========================================================================
   TAB 1: HOY (Authentic Dimensional Flow — Atmospheric Hero + Open Canvas)
   ========================================================================= */
export function renderHoyTab(state, hoySubTab = 'resumen') {
  const m = computeDashboardMetrics(state);
  const roadmap = simulateDebtFreeRoadmap(state);

  if (hoySubTab === 'movimientos') {
    return renderMovimientosSubView(state, m);
  }

  const dec = m.decemberPlan;
  const bal = splitPEN(state.profile.cashBalance);
  const todayLabel = formatShortDate(m.todayISO);
  const nextPayAmountInt = Math.round(m.nextPayday.amount || 494);
  const nextPayShortLabel = m.nextPayday.label.replace(' (15)', ' 15');

  // Streak 5-segment bar (inspired by Dimensional reward level bar)
  const streakSegsFilled = Math.min(5, Math.max(1, Math.ceil(m.cleanDays / 6)));
  const streakSegsHtml = Array.from({ length: 5 }, (_, i) =>
    `<div class="streak-seg ${i < streakSegsFilled ? 'lit' : ''}"></div>`
  ).join('');

  // 5-Circle Dimensional spend pressure scale (0..4 index)
  const pressureIdx = m.weeklyPct <= 10 ? 0
    : m.weeklyPct <= 35 ? 1
    : m.weeklyPct <= 65 ? 2
    : m.weeklyPct <= 95 ? 3
    : 4;
  const circleScaleHtml = [1, 2, 3, 4, 5].map((n, idx) =>
    `<span class="scale-dot s${n} ${idx === pressureIdx ? 'active' : ''}"></span>`
  ).join('');

  const recentTx = state.transactions.slice(0, 5);

  return `
    <div class="view-enter" style="display:flex;flex-direction:column;gap:24px;">
      <!-- 1. Atmospheric Frosted Mineral-Mist Hero (Dimensional "Values" aesthetic) -->
      <section class="values-hero">
        <span class="hero-whisper">Disponible hoy · ${esc(todayLabel)}</span>

        <svg class="hero-emblem-svg" width="38" height="38" viewBox="0 0 40 40" fill="none" aria-hidden="true">
          <path d="M8 9C8 15.6274 13.3726 21 20 21C26.6274 21 32 15.6274 32 9H8Z" fill="currentColor"/>
          <path d="M20 21L30 34H10L20 21Z" fill="currentColor"/>
        </svg>

        <div class="hero-balance-display tabular">
          <span class="hero-balance-int">${bal.intPart}</span>
          <span class="hero-balance-dec">${bal.decPart}</span>
        </div>

        <div class="hero-meta-whisper tabular">
          Hoy seguro ${formatPEN(m.safeDailyBudget)}/día · Meta ${esc(roadmap.debtFreeMonth)}
        </div>

        <button class="hero-cream-cta" data-action="open-quick-add">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
            <line x1="12" y1="5" x2="12" y2="19"/>
            <line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          <span>Registrar movimiento</span>
        </button>
      </section>

      <!-- 2. Periwinkle Segmented Streak Banner (Dimensional "Reward" aesthetic) -->
      <section class="streak-banner">
        <div class="streak-banner-top">
          <span class="streak-banner-title">${m.cleanDays} ${m.cleanDays === 1 ? 'día firme' : 'días firmes'} sin apostar</span>
          <span class="streak-foot-meta">${m.checkedInToday ? 'Check-in listo ✓' : 'Pendiente hoy'}</span>
        </div>
        <div class="streak-segs">${streakSegsHtml}</div>
        <div class="streak-banner-foot">
          <span class="streak-foot-meta">ESCUDO ACTIVO</span>
          <div class="streak-btn-row">
            <button class="streak-ghost-btn" data-action="open-sos">Pausa SOS</button>
            ${
              m.checkedInToday
                ? `<button class="streak-cream-btn" data-action="go-tab" data-tab="deudas">Ver plan</button>`
                : `<button class="streak-cream-btn" data-action="daily-checkin">Check-in</button>`
            }
          </div>
        </div>
      </section>

      <!-- 3. Open Canvas Portrait Tiles: Registro rápido (Dimensional "Latest results") -->
      <section>
        <div class="editorial-heading-row">
          <h2 class="editorial-h2">Registro rápido</h2>
          <button class="dim-arrow-link" data-action="open-quick-add">Otro monto →</button>
        </div>
        <div class="portrait-grid-4">
          <button class="portrait-tile" data-action="quick-preset" data-amount="5" data-cat="transporte" data-merchant="Pasaje / Transporte">
            <span class="portrait-glyph">
              <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
                <circle cx="14" cy="14" r="9" fill="currentColor"/>
                <circle cx="14" cy="14" r="3" fill="var(--bg-canvas)"/>
              </svg>
            </span>
            <span class="portrait-text">
              <span class="portrait-label">Pasaje</span>
              <span class="portrait-amt tabular">S/ 5</span>
            </span>
          </button>

          <button class="portrait-tile" data-action="quick-preset" data-amount="12" data-cat="comida" data-merchant="Comida / Menú">
            <span class="portrait-glyph">
              <svg width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                <line x1="14" y1="3" x2="14" y2="25"/>
                <line x1="3" y1="14" x2="25" y2="14"/>
                <line x1="6.2" y1="6.2" x2="21.8" y2="21.8"/>
                <line x1="21.8" y1="6.2" x2="6.2" y2="21.8"/>
              </svg>
            </span>
            <span class="portrait-text">
              <span class="portrait-label">Comida</span>
              <span class="portrait-amt tabular">S/ 12</span>
            </span>
          </button>

          <button class="portrait-tile" data-action="open-payday">
            <span class="portrait-glyph">
              <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
                <path d="M14 4L24 22H4L14 4Z" fill="currentColor"/>
                <circle cx="14" cy="17" r="2.2" fill="var(--bg-canvas)"/>
              </svg>
            </span>
            <span class="portrait-text">
              <span class="portrait-label">Sueldo</span>
              <span class="portrait-amt tabular">+${nextPayAmountInt}</span>
            </span>
          </button>

          <button class="portrait-tile" data-action="go-tab" data-tab="deudas">
            <span class="portrait-glyph">
              <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
                <rect x="6" y="5" width="4" height="18" rx="2" fill="currentColor"/>
                <rect x="12" y="5" width="4" height="18" rx="2" fill="currentColor"/>
                <rect x="18" y="5" width="4" height="18" rx="2" fill="currentColor" opacity="0.5"/>
              </svg>
            </span>
            <span class="portrait-text">
              <span class="portrait-label">Deuda</span>
              <span class="portrait-amt">Abonar</span>
            </span>
          </button>
        </div>
      </section>

      <!-- 4. Open Canvas Asymmetric Gallery: Tu panorama (Dimensional "Who are you?") -->
      <section>
        <div class="editorial-heading-row">
          <h2 class="editorial-h2">Tu panorama</h2>
        </div>

        <div class="editorial-bento">
          <!-- Left Tall Card: Weekly Budget with 3-bar spectrum + 5-circle Dimensional scale -->
          <div class="weekly-editorial-card">
            <div class="spectrum-frame" aria-hidden="true">
              <span class="spec-bar b1"></span>
              <span class="spec-bar b2"></span>
              <span class="spec-bar b3"></span>
            </div>

            <div>
              <div class="dim-stat-label">Presupuesto semanal</div>
              <div class="weekly-big-figure tabular" style="margin-top:4px;color:${m.weeklyRemaining < 0 ? 'var(--coral)' : 'var(--ink-primary)'}">
                ${m.weeklyRemaining >= 0 ? formatPEN(m.weeklyRemaining).replace('.00', '') : `-${formatPEN(Math.abs(m.weeklyRemaining)).replace('.00', '')}`}
              </div>
              <div class="weekly-caption tabular">
                ${m.weeklyRemaining >= 0 ? 'disponible' : 'excedido'} · ${formatPEN(m.weeklyVariableSpent).replace('.00', '')} de ${formatPEN(m.weeklyBudget).replace('.00', '')}
              </div>
            </div>

            <div>
              <div class="dim-circle-scale" role="progressbar" aria-valuenow="${Math.round(m.weeklyPct)}" aria-valuemin="0" aria-valuemax="100" title="${esc(state.profile.modeLabel)}">
                ${circleScaleHtml}
              </div>
              <div class="weekly-caption" style="margin-top:8px;font-size:11px;color:var(--ink-muted)">
                ${esc(state.profile.modeLabel)}
              </div>
            </div>
          </div>

          <!-- Right Stack: Próximo sueldo + Deuda total -->
          <div class="bento-stack">
            <button class="dim-stat-tile" data-action="open-payday">
              <div class="dim-stat-top">
                <span class="dim-stat-label">Próximo sueldo</span>
                <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6">
                  <circle cx="10" cy="10" r="6.5"/>
                  <circle cx="10" cy="10" r="1.5" fill="currentColor"/>
                </svg>
              </div>
              <div>
                <div class="dim-stat-val tabular">${formatPEN(m.nextPayday.amount).replace('.00', '')}</div>
                <div class="dim-stat-sub tabular">${esc(nextPayShortLabel)} · en ${m.nextPayday.daysLeft}d</div>
              </div>
            </button>

            <button class="dim-stat-tile" data-action="go-tab" data-tab="deudas">
              <div class="dim-stat-top">
                <span class="dim-stat-label">Deuda total</span>
                <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6">
                  <path d="M5 4h10l-5 6 5 6H5l5-6-5-6Z" stroke-linejoin="round"/>
                </svg>
              </div>
              <div>
                <div class="dim-stat-val tabular">${formatPEN(m.totalDebt)}</div>
                <div class="dim-stat-sub">Libre en ${esc(roadmap.debtFreeMonth)}</div>
              </div>
            </button>
          </div>
        </div>
      </section>

      <!-- 5. Open Borderless Editorial Block: Misión Diciembre -->
      ${
        dec.active
          ? `
          <section class="open-section">
            <div class="editorial-heading-row" style="margin-bottom:0;">
              <div>
                <h2 class="editorial-h2">Misión diciembre</h2>
                <p class="editorial-sub" style="margin-top:2px;">Solventa 31 dic + reserva Yape #1</p>
              </div>
              <span class="status-pill-quiet ${dec.onTrack ? '' : 'danger'}">
                ${dec.onTrack ? 'Alcanza ✓' : 'Ajustar'}
              </span>
            </div>

            <div class="open-metrics-3 tabular">
              <div class="open-metric-cell">
                <span class="open-metric-lbl">Flujo dic</span>
                <span class="open-metric-val">${formatPEN(dec.projectedCashIn).replace('.00', '')}</span>
              </div>
              <div class="open-metric-cell">
                <span class="open-metric-lbl">Compromisos</span>
                <span class="open-metric-val">${formatPEN(dec.criticalObligations).replace('.00', '')}</span>
              </div>
              <div class="open-metric-cell">
                <span class="open-metric-lbl">Margen</span>
                <span class="open-metric-val ${dec.onTrack ? 'sage' : 'coral'}">${formatPEN(dec.projectedSurplus, true).replace('.00', '')}</span>
              </div>
            </div>

            <p class="editorial-note tabular">
              Saldo hoy (${formatPEN(state.profile.cashBalance).replace('.00', '')}) + quincena (${formatPEN(state.profile.payday15).replace('.00', '')}) + fin de mes (${formatPEN(state.profile.paydayEnd).replace('.00', '')}) cubren Solventa (${formatPEN(dec.solventaLeft).replace('.00', '')}), reserva Yape #1 (${formatPEN(dec.yapeFirstReserve).replace('.00', '')}), suscripciones (${formatPEN(dec.subsDec).replace('.00', '')}) y tu tope semanal.
            </p>
          </section>
        `
          : ''
      }

      <!-- 6. Open Canvas Movimientos -->
      <section class="open-section">
        <div class="editorial-heading-row" style="margin-bottom:4px;">
          <h2 class="editorial-h2">Movimientos</h2>
          <button class="dim-arrow-link" data-action="set-hoy-subtab" data-subtab="movimientos">Ver todos →</button>
        </div>

        ${
          recentTx.length === 0
            ? `
            <div class="empty-editorial">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--ink-muted)" stroke-width="1.6" stroke-linecap="round">
                <path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4"/>
              </svg>
              <p>Aún no hay movimientos registrados. Toca un acceso en Registro rápido o vincula Gmail en Ajustes.</p>
            </div>
          `
            : `<div class="flat-list">${recentTx.map(renderTxRow).join('')}</div>`
        }
      </section>
    </div>
  `;
}

function renderMovimientosSubView(state, m) {
  const allTx = state.transactions;
  return `
    <div class="view-enter" style="display:flex;flex-direction:column;gap:20px;">
      <div class="editorial-heading-row" style="margin-bottom:0;">
        <div>
          <h2 class="editorial-h1">Movimientos</h2>
          <p class="editorial-sub">${allTx.length} registros guardados</p>
        </div>
        <button class="btn btn-primary btn-sm" data-action="open-quick-add">+ Nuevo</button>
      </div>

      <div class="open-metrics-3 tabular">
        <div class="open-metric-cell">
          <span class="open-metric-lbl">Mes variable</span>
          <span class="open-metric-val">${formatPEN(m.monthVariableSpent)}</span>
        </div>
        <div class="open-metric-cell">
          <span class="open-metric-lbl">Pagos deuda</span>
          <span class="open-metric-val sage">${formatPEN(m.monthDebtPayments)}</span>
        </div>
        <div class="open-metric-cell">
          <span class="open-metric-lbl">Gmail sync</span>
          <span class="open-metric-val ${state.sync.appsScriptUrl ? 'sage' : ''}">${state.sync.appsScriptUrl ? 'Activo' : 'Pendiente'}</span>
        </div>
      </div>

      ${
        allTx.length === 0
          ? `
          <div class="empty-editorial">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--ink-muted)" stroke-width="1.6" stroke-linecap="round">
              <path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4"/>
            </svg>
            <p>Todavía no hay movimientos registrados. Toca "+ Nuevo" o sincroniza tu Gmail.</p>
          </div>
        `
          : `<div class="flat-list">${allTx.map(renderTxRow).join('')}</div>`
      }
    </div>
  `;
}

function renderTxRow(tx) {
  const cat = getCategoryMeta(tx.category);
  const acc = getAccountMeta(tx.account);
  const isIncome = tx.type === 'income';
  const sign = isIncome ? '+' : '-';

  return `
    <div class="flat-row">
      <div class="flat-row-left">
        <div class="tx-glyph-box ${tx.isRisk ? 'risk' : isIncome ? 'income' : ''}">
          ${renderMonochromeCatIcon(tx.category)}
        </div>
        <div class="flat-row-text">
          <div class="flat-row-title">${esc(tx.merchant || cat.label)}</div>
          <div class="flat-row-sub">
            <span class="mono" style="font-size:10.5px">${formatShortDate(tx.date)}</span>
            <span>· ${esc(acc.short)}</span>
            ${tx.source === 'gmail' ? '<span class="micro-tag sage">Gmail</span>' : ''}
            ${tx.isRisk ? '<span class="micro-tag terra">Riesgo</span>' : ''}
          </div>
        </div>
      </div>
      <div class="flat-row-right">
        <span class="flat-row-amt tabular ${isIncome ? 'sage' : tx.isRisk ? 'terra' : ''}">
          ${sign}${formatPEN(tx.amount)}
        </span>
        <button class="inline-link-btn" data-action="delete-tx" data-id="${esc(tx.id)}">Borrar</button>
      </div>
    </div>
  `;
}

/* =========================================================================
   TAB 2: DEUDAS (MAPA A DEUDA CERO)
   ========================================================================= */
export function renderDeudasTab(state) {
  const m = computeDashboardMetrics(state);
  const roadmap = simulateDebtFreeRoadmap(state);
  const debtSplit = splitPEN(m.totalDebt);

  return `
    <div class="view-enter" style="display:flex;flex-direction:column;gap:22px;">
      <div>
        <h2 class="editorial-h1">Plan de salida</h2>
        <p class="editorial-sub">Sueldo ${formatPEN(m.monthlyIncome).replace('.00', '')}/mes · libre total en ${esc(roadmap.debtFreeMonth)}</p>
      </div>

      <!-- Subtle Sage-Tinted Trajectory Surface -->
      <section class="debt-hero-surface">
        <div class="debt-num-row">
          <div class="tabular">
            <span class="debt-big-int">${debtSplit.intPart}</span><span class="debt-big-dec">${debtSplit.decPart}</span>
          </div>
          <span class="status-pill-quiet tabular">${m.debtPaidPct.toFixed(0)}% pagado</span>
        </div>

        ${renderDebtTrajectorySVG(roadmap.months, m.totalDebt)}

        <p class="editorial-note" style="padding-top:10px;border-top:1px solid var(--border-subtle);">
          Orden ganador: 1° Solventa (31 dic) → 2° Tarjeta iO en ${esc(roadmap.ioFreeMonth)} → 3° Yape Crédito en piloto automático (S/ 161/mes) mientras armas tu fondo.
        </p>
      </section>

      <!-- Open Divided Debt List -->
      <section>
        <div class="editorial-heading-row" style="margin-bottom:4px;">
          <h3 class="editorial-h2">Cuentas activas</h3>
        </div>
        ${state.debts.map((d) => renderDebtItem(d)).join('')}
      </section>

      <!-- Open Month-by-Month Projection -->
      <section class="open-section">
        <div class="editorial-heading-row" style="margin-bottom:2px;">
          <h3 class="editorial-h2">Proyección mes a mes</h3>
          <span class="mono" style="font-size:10.5px;color:var(--ink-muted)">
            S/ ${Number(state.profile.weeklyBudget).toFixed(0)}/sem + S/ ${roadmap.subsMonthly.toFixed(0)}
          </span>
        </div>

        <div class="flat-list">
          ${roadmap.months
            .map((mo) => {
              const isZero = mo.totalRemaining <= 0.01;
              const summary = mo.milestones.length
                ? mo.milestones.join(' · ')
                : mo.paidIO > 0
                  ? 'iO + Yape'
                  : `Cuota Yape ${formatPEN(mo.paidYape).replace('.00', '')}`;
              return `
                <div class="flat-row">
                  <div class="flat-row-text">
                    <span class="flat-row-title ${isZero ? 'sage' : ''}">${esc(mo.label)}</span>
                    <span class="flat-row-sub">${esc(summary)}</span>
                  </div>
                  <div class="flat-row-right tabular">
                    <span class="flat-row-amt ${isZero ? 'sage' : ''}">
                      ${isZero ? 'Deuda S/ 0 ✓' : formatPEN(mo.totalRemaining).replace('.00', '')}
                    </span>
                    <span class="flat-row-meta">Ahorro ${formatPEN(mo.emergencyFund).replace('.00', '')}</span>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      </section>
    </div>
  `;
}

function renderDebtItem(debt) {
  const isPaid = debt.balance <= 0.01;
  const isSolventa = debt.id === 'solventa';
  const isIO = debt.id === 'tarjeta_io';
  const isYape = debt.id === 'yape_credito';

  const statusText = isPaid
    ? 'Liquidada · S/ 0 pendiente'
    : isSolventa
      ? 'Prioridad #1 · Liberar diciembre'
      : isIO
        ? 'Congelada · Mantener en S/ 0 uso'
        : `En cuotas · ${debt.paidInstallments || 0} de ${debt.totalInstallments || 6} pagadas`;

  const badgeClass = isPaid ? 'paid' : isSolventa ? 'priority' : '';
  const btnClass = isSolventa ? 'btn btn-primary' : 'btn btn-outline';
  const btnLabel = isYape
    ? 'Registrar cuota Yape Crédito'
    : isIO
      ? 'Registrar pago a Tarjeta iO'
      : `Registrar pago a ${debt.name}`;

  const col1Label = isIO ? 'Línea / Disponible' : isYape ? 'Cuota mensual' : 'Cuota única';
  const col1Val = isIO
    ? `S/ ${Math.round(debt.creditLimit)} / ${formatPEN(Math.max(0, debt.creditLimit - debt.balance))}`
    : isYape
      ? `${formatPEN(debt.monthlyPayment)} (día ${debt.dueDay || 2})`
      : formatPEN(debt.monthlyPayment);

  const col2Label = isSolventa ? 'Fecha límite' : 'Próximo vencimiento';
  const col2Val = formatFullDate(debt.nextDueDate);

  return `
    <div class="debt-item-row">
      <div class="debt-item-head">
        <div>
          <h4 class="debt-item-name">${esc(debt.name)}</h4>
          <div class="debt-item-badge ${badgeClass}">${esc(statusText)}</div>
        </div>
        <span class="debt-item-bal tabular">${formatPEN(debt.balance)}</span>
      </div>

      <div class="debt-specs tabular">
        <div>${col1Label}<strong>${col1Val}</strong></div>
        <div>${col2Label}<strong>${esc(col2Val)}</strong></div>
      </div>

      ${
        !isPaid
          ? `<button class="${btnClass}" data-action="open-debt-pay" data-debt-id="${esc(debt.id)}">${esc(btnLabel)}</button>`
          : ''
      }
    </div>
  `;
}

/* =========================================================================
   TAB 3: ANÁLISIS & MOTOR DE HÁBITOS
   ========================================================================= */
export function renderAnalisisTab(state) {
  const habits = analyzeSpendingHabits(state);
  const subsTotal = state.subscriptions
    .filter((s) => s.active)
    .reduce((sum, s) => sum + Number(s.amount || 0), 0);

  const recBadge = habits.learnedWeeklyAvg !== null
    ? `Real S/ ${habits.learnedWeeklyAvg.toFixed(0)}/sem`
    : 'Recopilando';

  return `
    <div class="view-enter" style="display:flex;flex-direction:column;gap:24px;">
      <div>
        <h2 class="editorial-h1">Análisis</h2>
        <p class="editorial-sub">Tendencia semanal, hábitos y gastos fijos</p>
      </div>

      <!-- Gasto Variable Semanal -->
      <section class="surface-block">
        <div class="editorial-heading-row" style="margin-bottom:0;">
          <div>
            <h3 style="margin:0;font-size:16px;font-weight:500;">Gasto variable semanal</h3>
            <p class="editorial-sub" style="margin-top:2px;font-size:12px;">Últimas 4 semanas</p>
          </div>
          <span class="mono" style="font-size:11px;color:var(--ochre)">Tope S/ ${Number(state.profile.weeklyBudget).toFixed(0)}</span>
        </div>
        ${renderWeeklyBarsSVG(habits.last4WeeksSeries)}
      </section>

      <!-- Open Habit Learning Block -->
      <section class="open-section">
        <div class="editorial-heading-row" style="margin-bottom:0;">
          <h3 class="editorial-h2">${habits.recommendation.status === 'learning' ? 'Aprendizaje de hábitos' : esc(habits.recommendation.title)}</h3>
          <span class="status-pill-quiet">${esc(recBadge)}</span>
        </div>
        <p class="editorial-note">
          ${
            habits.recommendation.status === 'learning'
              ? 'Se necesitan al menos 2 semanas de movimientos reales para calcular automáticamente tu gasto habitual y adaptar tu mes.'
              : esc(habits.recommendation.detail)
          }
        </p>

        ${
          habits.recommendation.suggestedWeeklyBudget
            ? `<button class="btn btn-primary" data-action="apply-weekly-suggestion" data-amount="${habits.recommendation.suggestedWeeklyBudget}">
                 Actualizar tope a S/ ${habits.recommendation.suggestedWeeklyBudget}/sem
               </button>`
            : ''
        }

        ${
          habits.detectedHabits.length > 0
            ? `
            <div class="flat-list">
              ${habits.detectedHabits
                .slice(0, 4)
                .map(
                  (h) => `
                <div class="flat-row">
                  <div class="flat-row-text">
                    <span class="flat-row-title">${esc(h.displayName)}</span>
                    <span class="flat-row-sub">${esc(h.cadenceLabel)} · ${h.occurrences} veces · ~${formatPEN(h.monthlyImpact)}/mes</span>
                  </div>
                  <div class="flat-row-right">
                    <div style="display:flex;gap:6px">
                      <button class="btn btn-primary btn-sm" data-action="promote-habit" data-key="${esc(h.id)}" data-name="${esc(h.displayName)}" data-amount="${h.monthlyImpact.toFixed(2)}" data-cat="${esc(h.category)}">Guardar</button>
                      <button class="btn btn-outline btn-sm" data-action="dismiss-habit" data-key="${esc(h.id)}">Ignorar</button>
                    </div>
                  </div>
                </div>
              `
                )
                .join('')}
            </div>
          `
            : ''
        }
      </section>

      <!-- Distribución por categoría -->
      <section class="open-section">
        <div class="editorial-heading-row" style="margin-bottom:2px;">
          <h3 class="editorial-h2">Por categoría</h3>
          <span class="mono" style="font-size:10.5px;color:var(--ink-muted)">Últimos 30 días</span>
        </div>
        ${renderCategoryDonutSVG(habits.topCategories)}
      </section>

      <!-- Suscripciones y Fijos -->
      <section class="open-section">
        <div class="editorial-heading-row" style="margin-bottom:4px;">
          <div>
            <h3 class="editorial-h2">Suscripciones</h3>
            <p class="editorial-sub tabular">Total activo: ${formatPEN(subsTotal)}/mes</p>
          </div>
          <button class="btn btn-primary btn-sm" data-action="open-add-sub">+ Agregar</button>
        </div>

        <div class="flat-list">
          ${state.subscriptions
            .map(
              (sub) => `
            <div class="flat-row">
              <div class="flat-row-text">
                <span class="flat-row-title ${sub.active ? '' : 'paused'}">${esc(sub.name)}</span>
                <span class="flat-row-sub">${esc(sub.note || `Día ${sub.billingDay || 15}`)}</span>
              </div>
              <div class="flat-row-right tabular">
                <span class="flat-row-amt">${formatPEN(sub.amount)}</span>
                <span class="flat-row-meta">
                  <button class="inline-link-btn" data-action="toggle-sub" data-id="${esc(sub.id)}">${sub.active ? 'Pausar' : 'Activar'}</button>
                  <span>·</span>
                  <button class="inline-link-btn" data-action="delete-sub" data-id="${esc(sub.id)}">Quitar</button>
                </span>
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      </section>
    </div>
  `;
}

/* =========================================================================
   TAB 4: AJUSTES & GMAIL AUTOMÁTICO (Clean Grouped Sections, Zero Box Spam)
   ========================================================================= */
export function renderAjustesTab(state) {
  const isConnected = Boolean(state.sync.appsScriptUrl);
  const lastSync = state.sync.lastSyncAt
    ? new Date(state.sync.lastSyncAt).toLocaleString('es-PE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
    : 'Aún no conectado';

  const curBudget = Number(state.profile.weeklyBudget) || 40;

  return `
    <div class="view-enter" style="display:flex;flex-direction:column;gap:24px;">
      <div>
        <h2 class="editorial-h1">Ajustes</h2>
        <p class="editorial-sub">Sincronización automática y preferencias</p>
      </div>

      <!-- Correo Automático (Gmail) -->
      <section class="open-section" style="padding-top:0;border-top:none;">
        <div class="editorial-heading-row" style="margin-bottom:0;">
          <div>
            <h3 class="editorial-h2">Correo automático</h3>
            <p class="editorial-sub">BCP, iO, Yape y BBVA · ${esc(lastSync)}</p>
          </div>
          <span class="mono" style="font-size:11px;color:${isConnected ? 'var(--sage)' : 'var(--ochre)'}">
            ${isConnected ? 'Conectado' : 'Pendiente'}
          </span>
        </div>

        <div class="form-stack">
          <div class="field-group">
            <label class="field-label" for="cfg-script-url">URL de Google Apps Script (/exec)</label>
            <input id="cfg-script-url" class="input" type="url" placeholder="https://script.google.com/macros/s/.../exec" value="${esc(state.sync.appsScriptUrl)}" />
          </div>
          <div class="field-group">
            <label class="field-label" for="cfg-script-token">Clave secreta (SECRET_TOKEN)</label>
            <input id="cfg-script-token" class="input" type="password" placeholder="Ej. sebas2026sos" value="${esc(state.sync.secretToken)}" />
          </div>
          <div class="row-2">
            <button class="btn btn-primary" data-action="save-sync-config">Guardar y probar</button>
            <button class="btn btn-outline" data-action="open-gmail-guide">Ver guía</button>
          </div>
        </div>
      </section>

      <!-- Contacto de Apoyo · Botón SOS -->
      <section class="open-section">
        <h3 class="editorial-h2">Contacto de apoyo</h3>
        <div class="form-stack">
          <div class="field-group">
            <label class="field-label" for="cfg-ally-name">Persona de confianza</label>
            <input id="cfg-ally-name" class="input" type="text" value="${esc(state.recovery.allyName)}" />
          </div>
          <div class="row-2">
            <div class="field-group">
              <label class="field-label" for="cfg-ally-phone">WhatsApp</label>
              <input id="cfg-ally-phone" class="input tabular" type="tel" placeholder="519XXXXXXXX" value="${esc(state.recovery.allyPhone)}" />
            </div>
            <div class="field-group">
              <label class="field-label" for="cfg-clean-date">Inicio de racha</label>
              <input id="cfg-clean-date" class="input tabular" type="date" value="${esc(state.recovery.cleanStartDate)}" />
            </div>
          </div>
          <button class="btn btn-outline" data-action="save-ally-config">Guardar apoyo</button>
        </div>
      </section>

      <!-- Tu Presupuesto y Sueldo -->
      <section class="open-section">
        <h3 class="editorial-h2">Presupuesto y sueldo</h3>
        <div class="preset-pills-3">
          <button class="preset-pill ${curBudget === 40 ? 'active' : ''}" data-action="preset-mode" data-budget="40" data-label="Sin clases · Modo Ahorro">Sin clases · 40</button>
          <button class="preset-pill ${curBudget === 65 ? 'active' : ''}" data-action="preset-mode" data-budget="65" data-label="Con clases · Transporte y menú">Con clases · 65</button>
          <button class="preset-pill ${curBudget === 30 ? 'active' : ''}" data-action="preset-mode" data-budget="30" data-label="Modo Estricto">Estricto · 30</button>
        </div>

        <div class="form-stack">
          <div class="row-2">
            <div class="field-group">
              <label class="field-label" for="cfg-cash">Saldo hoy (S/)</label>
              <input id="cfg-cash" class="input tabular" type="number" step="0.01" value="${Number(state.profile.cashBalance).toFixed(2)}" />
            </div>
            <div class="field-group">
              <label class="field-label" for="cfg-weekly">Tope semanal (S/)</label>
              <input id="cfg-weekly" class="input tabular" type="number" step="0.01" value="${Number(state.profile.weeklyBudget).toFixed(2)}" />
            </div>
          </div>
          <div class="row-2">
            <div class="field-group">
              <label class="field-label" for="cfg-pay15">Sueldo día 15</label>
              <input id="cfg-pay15" class="input tabular" type="number" step="0.01" value="${Number(state.profile.payday15).toFixed(2)}" />
            </div>
            <div class="field-group">
              <label class="field-label" for="cfg-payend">Sueldo fin de mes</label>
              <input id="cfg-payend" class="input tabular" type="number" step="0.01" value="${Number(state.profile.paydayEnd).toFixed(2)}" />
            </div>
          </div>
          <div class="field-group">
            <label class="field-label" for="cfg-mode-label">Etiqueta actual</label>
            <input id="cfg-mode-label" class="input" type="text" value="${esc(state.profile.modeLabel)}" />
          </div>
          <button class="btn btn-primary" data-action="save-profile-config">Guardar cambios</button>
        </div>
      </section>

      <!-- Apariencia y Respaldo -->
      <section class="open-section">
        <div>
          <h3 class="editorial-h2">Apariencia y respaldo</h3>
          <p class="editorial-sub">Tus datos viven en tu iPhone y en tu Google Drive</p>
        </div>
        <div class="form-stack">
          <button class="btn btn-outline" data-action="toggle-theme">
            ${state.profile.theme === 'light' ? 'Cambiar a Modo Oscuro' : 'Cambiar a Modo Claro'}
          </button>
          <button class="btn btn-outline" data-action="export-backup">Exportar respaldo (JSON)</button>
          <button class="btn btn-danger-outline" data-action="reset-data">Restaurar datos iniciales (7 dic)</button>
        </div>
      </section>
    </div>
  `;
}

/* =========================================================================
   MODALES BOTTOM-SHEET (100% Preserved Contracts)
   ========================================================================= */
export function renderQuickAddModal(prefill = {}) {
  const type = prefill.type || 'expense';
  const today = toLocalISODate();
  const expenseCats = CATEGORIES.filter((c) => c.id !== 'ingreso' && c.id !== 'riesgo');

  return `
    <div class="modal-backdrop" data-action="close-modal"></div>
    <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="Registrar movimiento">
      <div class="sheet-handle"></div>
      <div class="sheet-head">
        <h3 class="sheet-title">Registrar movimiento</h3>
        <button class="sheet-close" data-action="close-modal" aria-label="Cerrar">×</button>
      </div>

      <div class="segmented">
        <button type="button" class="seg-btn ${type === 'expense' ? 'active' : ''}" data-action="set-tx-type" data-type="expense">Gasto</button>
        <button type="button" class="seg-btn ${type === 'income' ? 'active' : ''}" data-action="set-tx-type" data-type="income">Ingreso</button>
      </div>

      <form id="form-quick-tx" class="form-stack">
        <input type="hidden" name="type" id="tx-type-input" value="${esc(type)}" />

        <div class="field-group">
          <label class="field-label" for="tx-amount">Monto en soles (S/)</label>
          <input id="tx-amount" name="amount" class="input amount-input-big tabular" type="number" inputmode="decimal" step="0.01" min="0.10" required placeholder="0.00" value="${prefill.amount || ''}" />
        </div>

        <div class="preset-grid-4">
          <button type="button" class="preset-btn" data-action="fill-amount" data-val="5">S/ 5</button>
          <button type="button" class="preset-btn" data-action="fill-amount" data-val="10">S/ 10</button>
          <button type="button" class="preset-btn" data-action="fill-amount" data-val="15">S/ 15</button>
          <button type="button" class="preset-btn" data-action="fill-amount" data-val="20">S/ 20</button>
        </div>

        <div class="field-group">
          <label class="field-label" for="tx-merchant">Concepto o comercio</label>
          <input id="tx-merchant" name="merchant" class="input" type="text" required placeholder="Ej. Pasaje, Menú, Tambo, Salida..." value="${esc(prefill.merchant || '')}" />
        </div>

        <div class="row-2">
          <div class="field-group">
            <label class="field-label" for="tx-category">Categoría</label>
            <select id="tx-category" name="category" class="select">
              ${expenseCats
                .map(
                  (c) => `<option value="${c.id}" ${prefill.category === c.id ? 'selected' : ''}>${esc(c.label)}</option>`
                )
                .join('')}
              <option value="ingreso" ${type === 'income' ? 'selected' : ''}>Ingreso / Sueldo</option>
            </select>
          </div>
          <div class="field-group">
            <label class="field-label" for="tx-account">Medio de pago</label>
            <select id="tx-account" name="account" class="select">
              ${ACCOUNTS.map((a) => `<option value="${a.id}">${esc(a.label)}</option>`).join('')}
            </select>
          </div>
        </div>

        <div id="io-freeze-warning" class="inline-alert" style="display:none">
          <strong>Tarjeta iO congelada:</strong> si evitas usarla este mes, la liquidas en enero y te quitas ese peso.
        </div>

        <div class="field-group">
          <label class="field-label" for="tx-date">Fecha</label>
          <input id="tx-date" name="date" class="input tabular" type="date" value="${prefill.date || today}" />
        </div>

        <button type="submit" class="btn btn-primary">Guardar movimiento</button>
      </form>
    </div>
  `;
}

export function renderDebtPayModal(debt, cashBalance) {
  const suggested = debt.id === 'yape_credito' ? debt.monthlyPayment : Math.min(debt.balance, Math.max(50, cashBalance));
  return `
    <div class="modal-backdrop" data-action="close-modal"></div>
    <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="Pagar deuda">
      <div class="sheet-handle"></div>
      <div class="sheet-head">
        <h3 class="sheet-title">Abonar a ${esc(debt.name)}</h3>
        <button class="sheet-close" data-action="close-modal" aria-label="Cerrar">×</button>
      </div>

      <p class="editorial-note tabular" style="margin-bottom:14px">
        Saldo de la deuda: <strong style="color:var(--ink-primary)">${formatPEN(debt.balance)}</strong> · Disponible: <strong style="color:var(--ink-primary)">${formatPEN(cashBalance)}</strong>
      </p>

      <form id="form-debt-pay" class="form-stack">
        <input type="hidden" name="debtId" value="${esc(debt.id)}" />
        <div class="field-group">
          <label class="field-label" for="pay-amount">Monto a pagar (S/)</label>
          <input id="pay-amount" name="amount" class="input amount-input-big tabular" type="number" inputmode="decimal" step="0.01" min="1" max="${debt.balance}" required value="${suggested.toFixed(2)}" />
        </div>

        <div class="row-2">
          <button type="button" class="btn btn-outline" data-action="fill-debt-amount" data-val="${debt.monthlyPayment.toFixed(2)}">
            Cuota (${formatPEN(debt.monthlyPayment)})
          </button>
          <button type="button" class="btn btn-outline" data-action="fill-debt-amount" data-val="${debt.balance.toFixed(2)}">
            Liquidar (${formatPEN(debt.balance)})
          </button>
        </div>

        <div class="field-group">
          <label class="field-label" for="pay-account">Pagado desde</label>
          <select id="pay-account" name="account" class="select">
            <option value="bcp_yape">BCP / Yape</option>
            <option value="bbva">BBVA</option>
            <option value="efectivo">Efectivo</option>
          </select>
        </div>

        <button type="submit" class="btn btn-primary">Confirmar pago y bajar deuda</button>
      </form>
    </div>
  `;
}

export function renderPaydayModal(profile) {
  return `
    <div class="modal-backdrop" data-action="close-modal"></div>
    <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="Registrar sueldo recibido">
      <div class="sheet-handle"></div>
      <div class="sheet-head">
        <h3 class="sheet-title">Registrar cobro de sueldo</h3>
        <button class="sheet-close" data-action="close-modal" aria-label="Cerrar">×</button>
      </div>
      <p class="editorial-note" style="margin-bottom:14px">
        Selecciona el pago recibido para sumarlo a tu saldo disponible:
      </p>
      <div class="form-stack">
        <button class="btn btn-primary tabular" data-action="confirm-payday" data-amount="${profile.payday15}" data-label="Sueldo Quincena (15)">
          Quincena día 15 · +${formatPEN(profile.payday15)}
        </button>
        <button class="btn btn-outline tabular" data-action="confirm-payday" data-amount="${profile.paydayEnd}" data-label="Sueldo Fin de Mes">
          Fin de mes · +${formatPEN(profile.paydayEnd)}
        </button>
      </div>
    </div>
  `;
}

export function renderAddSubModal() {
  return `
    <div class="modal-backdrop" data-action="close-modal"></div>
    <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="Nueva suscripción o gasto fijo">
      <div class="sheet-handle"></div>
      <div class="sheet-head">
        <h3 class="sheet-title">Agregar suscripción</h3>
        <button class="sheet-close" data-action="close-modal" aria-label="Cerrar">×</button>
      </div>
      <form id="form-add-sub" class="form-stack">
        <div class="field-group">
          <label class="field-label" for="sub-name">Nombre</label>
          <input id="sub-name" name="name" class="input" type="text" required placeholder="Ej. Spotify, Gimnasio, Plan celular" />
        </div>
        <div class="row-2">
          <div class="field-group">
            <label class="field-label" for="sub-amount">Monto mensual (S/)</label>
            <input id="sub-amount" name="amount" class="input tabular" type="number" step="0.01" min="1" required placeholder="20.00" />
          </div>
          <div class="field-group">
            <label class="field-label" for="sub-day">Día de cobro</label>
            <input id="sub-day" name="billingDay" class="input tabular" type="number" min="1" max="31" value="15" />
          </div>
        </div>
        <button type="submit" class="btn btn-primary">Guardar suscripción</button>
      </form>
    </div>
  `;
}

export function renderSOSModal(state, riskAlertTx = null) {
  const m = computeDashboardMetrics(state);
  const roadmap = simulateDebtFreeRoadmap(state);
  const phone = (state.recovery.allyPhone || '').replace(/\D/g, '');
  const waText = encodeURIComponent(state.recovery.allyMessage || 'Hola, necesito conversar un momento.');
  const waHref = phone ? `https://wa.me/${phone}?text=${waText}` : '';

  return `
    <div class="modal-backdrop" data-action="close-modal"></div>
    <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="Escudo SOS de pausa">
      <div class="sheet-handle"></div>
      <div class="sheet-head">
        <h3 class="sheet-title">${riskAlertTx ? 'Tómate un respiro ahora' : 'Pausa de 2 minutos'}</h3>
        <button class="sheet-close" data-action="close-modal" aria-label="Cerrar">×</button>
      </div>

      <div class="sos-breath-wrap">
        <p class="editorial-note">
          El impulso sube fuerte, pero baja en pocos minutos si no actúas ahora. Respira lento:
        </p>

        <div id="sos-breath-circle" class="breath-circle inhale">
          <span id="sos-breath-phase" class="breath-phase">Inhala</span>
          <span id="sos-breath-sec" class="breath-sec tabular">4 s</span>
        </div>

        <div class="sos-reality-list tabular">
          · Llevas <strong>${m.cleanDays} ${m.cleanDays === 1 ? 'día' : 'días'} firme</strong>.<br/>
          · <strong>Solventa (S/ 825)</strong> se cierra el 31 dic y <strong>Tarjeta iO</strong> queda en S/ 0 en <strong>${esc(roadmap.ioFreeMonth)}</strong>.<br/>
          · Un solo impulso no recupera dinero; solo alarga un ciclo que ya decidiste cerrar.<br/>
          ${state.recovery.pausesCompleted > 0 ? `· Ya has superado <strong>${state.recovery.pausesCompleted}</strong> momentos difíciles.` : ''}
        </div>

        <div class="form-stack" style="width:100%">
          ${
            waHref
              ? `<a class="btn btn-primary" href="${waHref}" target="_blank" rel="noopener">
                   Escribir a ${esc(state.recovery.allyName)} por WhatsApp
                 </a>`
              : `<button class="btn btn-outline" data-action="go-ally-settings">
                   Configurar WhatsApp de ${esc(state.recovery.allyName)}
                 </button>`
          }
          <button class="btn btn-outline" data-action="complete-sos-pause">
            Ya bajó el impulso · Sigo firme
          </button>
        </div>
      </div>
    </div>
  `;
}

export function renderGmailGuideModal(scriptSnippet) {
  return `
    <div class="modal-backdrop" data-action="close-modal"></div>
    <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="Guía de conexión Gmail">
      <div class="sheet-handle"></div>
      <div class="sheet-head">
        <h3 class="sheet-title">Conectar Gmail en 3 minutos</h3>
        <button class="sheet-close" data-action="close-modal" aria-label="Cerrar">×</button>
      </div>

      <ol class="editorial-note" style="margin:0 0 16px;padding-left:18px;line-height:1.65">
        <li>Abre <strong style="color:var(--ink-primary)">script.google.com</strong> con tu Gmail afiliado a BCP/BBVA → Nuevo proyecto.</li>
        <li>Pega el script y cambia <code class="mono">CAMBIA_ESTA_CLAVE_SECRETA</code> por una clave privada.</li>
        <li>Ejecuta <strong style="color:var(--ink-primary)">setupInitial</strong> y acepta permisos de Gmail y Sheets.</li>
        <li>Ve a <strong style="color:var(--ink-primary)">Implementar → Nueva implementación → App web</strong> (Ejecutar como: Yo · Acceso: Cualquiera).</li>
        <li>Copia la URL <code class="mono">/exec</code> y pégala en <strong style="color:var(--ink-primary)">Ajustes → Correo automático</strong>.</li>
      </ol>

      <div class="form-stack">
        <button class="btn btn-primary" data-action="copy-gmail-script">Copiar código completo (Code.gs)</button>
        <pre class="code-preview">${esc(scriptSnippet.slice(0, 1800))}\n... (el botón superior copia el archivo completo)</pre>
      </div>
    </div>
  `;
}
