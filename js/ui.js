/**
 * MyfinanceSOS — Renderizadores de pantallas y modales (Diseño Dimensional)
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
   HEADER SUBBAR (Sub-tabs on Hoy, 1px hairline elsewhere)
   ========================================================================= */
export function renderTopSubbar(activeTab, hoySubTab) {
  if (activeTab === 'hoy') {
    return `
      <div class="sub-tabs" role="tablist" aria-label="Vistas de Hoy">
        <button class="sub-tab-btn ${hoySubTab === 'resumen' ? 'active' : ''}" role="tab" aria-selected="${hoySubTab === 'resumen'}" data-action="set-hoy-subtab" data-subtab="resumen">
          <span>RESUMEN</span>
          <span class="sub-tab-line"></span>
        </button>
        <button class="sub-tab-btn ${hoySubTab === 'movimientos' ? 'active' : ''}" role="tab" aria-selected="${hoySubTab === 'movimientos'}" data-action="set-hoy-subtab" data-subtab="movimientos">
          <span>MOVIMIENTOS</span>
          <span class="sub-tab-line"></span>
        </button>
      </div>
    `;
  }
  return '<div class="header-divider"></div>';
}

/* =========================================================================
   TAB 1: HOY (RESUMEN & MOVIMIENTOS)
   ========================================================================= */
export function renderHoyTab(state, hoySubTab = 'resumen') {
  const m = computeDashboardMetrics(state);
  const roadmap = simulateDebtFreeRoadmap(state);

  if (hoySubTab === 'movimientos') {
    return renderMovimientosSubView(state, m);
  }

  const dec = m.decemberPlan;
  const bal = splitPEN(state.profile.cashBalance);
  const todayLabel = formatShortDate(m.todayISO).toUpperCase();
  const nextPayAmountInt = Math.round(m.nextPayday.amount || 494);
  const nextPayShortLabel = m.nextPayday.label.replace(' (15)', ' 15');

  // 7-segment weekly track
  const filledSegments = m.weeklyBudget > 0
    ? Math.min(7, Math.round((m.weeklyVariableSpent / m.weeklyBudget) * 7))
    : 0;
  const segTone = m.weeklyPct > 100 ? 'danger' : m.weeklyPct > 75 ? 'warn' : 'filled';
  const segmentsHtml = Array.from({ length: 7 }, (_, i) => {
    const cls = i < filledSegments ? `seg-slot ${segTone}` : 'seg-slot';
    return `<div class="${cls}"></div>`;
  }).join('');

  const recentTx = state.transactions.slice(0, 6);

  return `
    <!-- Hero — Disponible hoy -->
    <section class="dim-card dim-card-hero">
      <div class="hero-top">
        <p class="kicker kicker-lg">DISPONIBLE HOY · ${esc(todayLabel)}</p>
        <button class="streak-chip" data-action="open-sos" title="Ver escudo SOS y racha">
          <span class="dot-sage" aria-hidden="true"></span>
          <span>${m.cleanDays} ${m.cleanDays === 1 ? 'día' : 'días'} sin apostar</span>
        </button>
      </div>

      <div class="balance-numeral tabular">
        <span class="balance-int">${bal.intPart}</span>
        <span class="balance-dec">${bal.decPart}</span>
      </div>

      <div class="hairline"></div>

      <div class="hoy-seguro-row">
        <span class="hoy-seguro-text tabular">
          Hoy seguro: <strong>${formatPEN(m.safeDailyBudget)}/día</strong>
        </span>
        ${
          m.checkedInToday
            ? `<span class="checkin-status">
                 <img src="./assets/icons/check-icon.svg" alt="" width="12" height="12" />
                 <span>Check-in listo</span>
               </span>`
            : `<button class="checkin-action-btn" data-action="daily-checkin">Hacer check-in</button>`
        }
      </div>

      <button class="btn btn-primary btn-hero" data-action="open-quick-add">
        <img class="icon-inverse-keep" src="./assets/icons/plus-icon.svg" alt="" width="14" height="14" />
        <span>Registrar movimiento</span>
      </button>
    </section>

    <!-- Bento 2 Columnas — Próx. Sueldo y Deuda Total -->
    <section class="bento-grid">
      <button class="bento-card" data-action="open-payday">
        <div class="bento-top">
          <span class="kicker">PRÓX. SUELDO</span>
          <img class="icon-invert-light" src="./assets/icons/glyph-prox-sueldo.svg" alt="" width="15" height="15" />
        </div>
        <div>
          <div class="bento-val tabular">${formatPEN(m.nextPayday.amount)}</div>
          <div class="bento-sub tabular">${esc(nextPayShortLabel)} · en ${m.nextPayday.daysLeft}d</div>
        </div>
      </button>

      <button class="bento-card" data-action="go-tab" data-tab="deudas">
        <div class="bento-top">
          <span class="kicker">DEUDA TOTAL</span>
          <img class="icon-invert-light" src="./assets/icons/glyph-deuda-total.svg" alt="" width="15" height="15" />
        </div>
        <div>
          <div class="bento-val tabular">${formatPEN(m.totalDebt)}</div>
          <div class="bento-sub">Meta: ${esc(roadmap.debtFreeMonth)}</div>
        </div>
      </button>
    </section>

    <!-- Registro Rápido (1 Toque) -->
    <section style="display:flex;flex-direction:column;gap:8px">
      <div class="section-kicker-row">
        <span class="kicker kicker-lg">REGISTRO RÁPIDO</span>
        <span class="kicker" style="color:var(--ink-muted)">1 TOQUE</span>
      </div>
      <div class="quick-grid">
        <button class="quick-tile" data-action="quick-preset" data-amount="5" data-cat="transporte" data-merchant="Pasaje / Transporte">
          <img class="icon-invert-light" src="./assets/icons/icon-pasaje.svg" alt="" width="18" height="18" />
          <span class="quick-tile-name">Pasaje</span>
          <span class="quick-tile-sub">S/ 5</span>
        </button>
        <button class="quick-tile" data-action="quick-preset" data-amount="12" data-cat="comida" data-merchant="Comida / Menú">
          <img class="icon-invert-light" src="./assets/icons/icon-comida.svg" alt="" width="18" height="18" />
          <span class="quick-tile-name">Comida</span>
          <span class="quick-tile-sub">S/ 12</span>
        </button>
        <button class="quick-tile" data-action="open-payday">
          <img class="icon-invert-light" src="./assets/icons/icon-sueldo.svg" alt="" width="18" height="18" />
          <span class="quick-tile-name">Sueldo</span>
          <span class="quick-tile-sub">+${nextPayAmountInt}</span>
        </button>
        <button class="quick-tile" data-action="go-tab" data-tab="deudas">
          <img class="icon-invert-light" src="./assets/icons/icon-deuda.svg" alt="" width="18" height="18" />
          <span class="quick-tile-name">Deuda</span>
          <span class="quick-tile-sub">Abonar</span>
        </button>
      </div>
    </section>

    <!-- Presupuesto Semanal (7 tramos) -->
    <section class="dim-card">
      <div class="card-title-row">
        <div>
          <p class="kicker">PRESUPUESTO SEMANAL</p>
          <h3 class="card-heading">${esc(state.profile.modeLabel)}</h3>
        </div>
        <span class="mono" style="font-size:11.5px;font-weight:500;color:${m.weeklyRemaining < 0 ? 'var(--accent-terra)' : 'var(--ink-bone)'}">
          ${m.weeklyRemaining >= 0 ? `Quedan ${formatPEN(m.weeklyRemaining)}` : `Exceso ${formatPEN(Math.abs(m.weeklyRemaining))}`}
        </span>
      </div>

      <div class="seg-track" role="progressbar" aria-valuenow="${Math.round(m.weeklyPct)}" aria-valuemin="0" aria-valuemax="100">
        ${segmentsHtml}
      </div>

      <div class="meta-foot-row tabular">
        <span>Gastado: ${formatPEN(m.weeklyVariableSpent)} de ${formatPEN(m.weeklyBudget)}</span>
        <span class="meta-foot-muted">Transporte y salidas</span>
      </div>
    </section>

    <!-- Misión Diciembre · Paso Crítico -->
    ${
      dec.active
        ? `
        <section class="dim-card">
          <div class="card-title-row center">
            <div>
              <p class="kicker">MISIÓN DICIEMBRE · PASO CRÍTICO</p>
              <h3 class="card-heading">Solventa 31 dic + Yape #1</h3>
            </div>
            <span class="status-inline ${dec.onTrack ? '' : 'danger'}">
              ${dec.onTrack ? '<img src="./assets/icons/check-icon.svg" alt="" width="12" height="12" />' : ''}
              <span>${dec.onTrack ? 'ALCANZA' : 'AJUSTAR'}</span>
            </span>
          </div>

          <div class="hairline"></div>

          <div class="ledger-3 tabular">
            <div class="ledger-cell">
              <span class="ledger-label">FLUJO DIC</span>
              <span class="ledger-val">${formatPEN(dec.projectedCashIn)}</span>
            </div>
            <div class="ledger-cell">
              <span class="ledger-label">COMPROMISOS</span>
              <span class="ledger-val">${formatPEN(dec.criticalObligations)}</span>
            </div>
            <div class="ledger-cell">
              <span class="ledger-label">MARGEN</span>
              <span class="ledger-val ${dec.onTrack ? 'sage' : 'terra'}">${formatPEN(dec.projectedSurplus, true)}</span>
            </div>
          </div>

          <div class="hairline"></div>

          <p class="body-copy tabular">
            Saldo hoy (${formatPEN(state.profile.cashBalance).replace('.00', '')}) + quincena (${formatPEN(state.profile.payday15).replace('.00', '')}) + fin de mes (${formatPEN(state.profile.paydayEnd).replace('.00', '')}) cubren Solventa (${formatPEN(dec.solventaLeft).replace('.00', '')}), reserva Yape #1 (${formatPEN(dec.yapeFirstReserve).replace('.00', '')}), fijos (${formatPEN(dec.subsDec).replace('.00', '')}) y tope semanal.
          </p>
        </section>
      `
        : ''
    }

    <!-- Movimientos -->
    <div class="section-header-bar">
      <h2 class="section-heading">Movimientos</h2>
      <button class="link-mono" data-action="set-hoy-subtab" data-subtab="movimientos">Ver todos →</button>
    </div>

    ${
      recentTx.length === 0
        ? `
        <div class="empty-dashed">
          <img class="icon-invert-light" src="./assets/icons/star-empty.svg" alt="" width="18" height="18" />
          <p>Sin movimientos registrados aún. Usa Registro rápido o conecta Gmail en Ajustes.</p>
        </div>
      `
        : `
        <section class="dim-card">
          <div class="flat-list">${recentTx.map(renderTxRow).join('')}</div>
        </section>
      `
    }
  `;
}

function renderMovimientosSubView(state, m) {
  const allTx = state.transactions;
  return `
    <div class="card-title-row center">
      <div>
        <p class="kicker kicker-lg">HISTORIAL COMPLETO · ${allTx.length} REG.</p>
        <h2 class="screen-title">Movimientos</h2>
      </div>
      <button class="btn btn-primary btn-sm" data-action="open-quick-add">+ Nuevo</button>
    </div>

    <section class="dim-card">
      <div class="ledger-3 tabular">
        <div class="ledger-cell">
          <span class="ledger-label">MES VARIABLE</span>
          <span class="ledger-val">${formatPEN(m.monthVariableSpent)}</span>
        </div>
        <div class="ledger-cell">
          <span class="ledger-label">PAGOS DEUDA</span>
          <span class="ledger-val sage">${formatPEN(m.monthDebtPayments)}</span>
        </div>
        <div class="ledger-cell">
          <span class="ledger-label">GMAIL SYNC</span>
          <span class="ledger-val ${state.sync.appsScriptUrl ? 'sage' : ''}">${state.sync.appsScriptUrl ? 'Activo' : 'Pendiente'}</span>
        </div>
      </div>
    </section>

    ${
      allTx.length === 0
        ? `
        <div class="empty-dashed">
          <img class="icon-invert-light" src="./assets/icons/star-empty.svg" alt="" width="18" height="18" />
          <p>Todavía no hay movimientos registrados. Toca "+ Nuevo" o sincroniza tu Gmail.</p>
        </div>
      `
        : `
        <section class="dim-card">
          <div class="flat-list">${allTx.map(renderTxRow).join('')}</div>
        </section>
      `
    }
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
            <span class="mono" style="font-size:10px">${formatShortDate(tx.date)}</span>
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
    <div class="screen-head">
      <p class="kicker kicker-lg">MAPA A DEUDA CERO</p>
      <h2 class="screen-title">Plan de salida</h2>
    </div>

    <!-- Mapa a Deuda Cero Card -->
    <section class="dim-card">
      <div class="card-title-row center">
        <div class="balance-numeral tabular">
          <span class="debt-numeral-int">${debtSplit.intPart}</span>
          <span class="debt-numeral-dec">${debtSplit.decPart}</span>
        </div>
        <span class="kicker kicker-lg kicker-sage tabular">${m.debtPaidPct.toFixed(0)}% PAGADO</span>
      </div>

      <div class="meta-foot-row tabular">
        <span>Sueldo ${formatPEN(m.monthlyIncome).replace('.00', '')}/mes · S/ 0 apuestas</span>
        <span class="mono" style="font-size:10.5px;font-weight:500;color:var(--ink-bone)">Libre: ${esc(roadmap.debtFreeMonth)}</span>
      </div>

      ${renderDebtTrajectorySVG(roadmap.months, m.totalDebt)}

      <div class="hairline"></div>

      <p class="body-copy">
        Orden ganador: 1° Solventa (31 dic) → 2° Tarjeta iO en ${esc(roadmap.ioFreeMonth)} → 3° Yape Crédito automático (S/ 161/mes) mientras juntas tu fondo.
      </p>
    </section>

    <!-- 3 Deudas Reales -->
    ${state.debts.map((d) => renderDebtCard(d)).join('')}

    <!-- Proyección Mes a Mes -->
    <section class="dim-card">
      <div class="card-title-row center">
        <p class="kicker">PROYECCIÓN MES A MES</p>
        <span class="mono" style="font-size:9.5px;color:var(--ink-muted)">
          S/ ${Number(state.profile.weeklyBudget).toFixed(0)}/sem + S/ ${roadmap.subsMonthly.toFixed(0)}
        </span>
      </div>

      <div class="hairline"></div>

      <div class="flat-list">
        ${roadmap.months
          .map((mo) => {
            const isZero = mo.totalRemaining <= 0.01;
            const summary = mo.milestones.length
              ? mo.milestones.join(' · ')
              : mo.paidIO > 0
                ? `iO + Yape`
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
  `;
}

function renderDebtCard(debt) {
  const isPaid = debt.balance <= 0.01;
  const isSolventa = debt.id === 'solventa';
  const isIO = debt.id === 'tarjeta_io';
  const isYape = debt.id === 'yape_credito';

  const kickerText = isPaid
    ? 'LIQUIDADA · S/ 0 PENDIENTE'
    : isSolventa
      ? 'PRIORIDAD #1 · LIBERAR DIC'
      : isIO
        ? 'CONGELADA · S/ 0 USO'
        : `EN CUOTAS · ${debt.paidInstallments || 0} DE ${debt.totalInstallments || 6}`;

  const kickerClass = isPaid ? 'kicker-sage' : isSolventa ? 'kicker-terra' : '';
  const btnClass = isSolventa ? 'btn btn-primary' : 'btn btn-outline';
  const btnLabel = isYape
    ? 'Registrar cuota Yape Crédito'
    : isIO
      ? 'Registrar pago a Tarjeta iO'
      : `Registrar pago a ${debt.name}`;

  const col1Label = isIO ? 'LÍNEA / DISP.' : isYape ? 'CUOTA MENSUAL' : 'CUOTA ÚNICA';
  const col1Val = isIO
    ? `S/ ${Math.round(debt.creditLimit)} / ${formatPEN(Math.max(0, debt.creditLimit - debt.balance))}`
    : isYape
      ? `${formatPEN(debt.monthlyPayment)} (día ${debt.dueDay || 2})`
      : formatPEN(debt.monthlyPayment);

  const col2Label = isSolventa ? 'FECHA LÍMITE' : 'PRÓX. VENCIMIENTO';
  const col2Val = formatFullDate(debt.nextDueDate);

  return `
    <section class="dim-card">
      <div class="card-title-row center">
        <div>
          <p class="kicker ${kickerClass}">${esc(kickerText)}</p>
          <h3 class="card-heading card-heading-lg">${esc(debt.name)}</h3>
        </div>
        <span class="debt-amt-right tabular">${formatPEN(debt.balance)}</span>
      </div>

      <div class="hairline"></div>

      <div class="ledger-2 tabular">
        <div class="ledger-cell">
          <span class="ledger-label muted">${col1Label}</span>
          <span class="ledger-val-dim">${col1Val}</span>
        </div>
        <div class="ledger-cell">
          <span class="ledger-label muted">${col2Label}</span>
          <span class="ledger-val-dim">${esc(col2Val)}</span>
        </div>
      </div>

      ${
        !isPaid
          ? `<button class="${btnClass}" data-action="open-debt-pay" data-debt-id="${esc(debt.id)}">
               ${esc(btnLabel)}
             </button>`
          : ''
      }
    </section>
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
    ? `REAL S/ ${habits.learnedWeeklyAvg.toFixed(0)}/SEM`
    : 'RECOPILANDO';
  const recBadgeClass = habits.recommendation.status === 'adjust_up' ? 'kicker-ochre' : 'kicker-sage';

  return `
    <div class="screen-head">
      <p class="kicker kicker-lg">GRÁFICOS Y HÁBITOS</p>
      <h2 class="screen-title">Análisis financiero</h2>
    </div>

    <!-- Gasto Variable Semanal -->
    <section class="dim-card">
      <div class="card-title-row center">
        <div>
          <p class="kicker">ÚLTIMAS 4 SEMANAS</p>
          <h3 class="card-heading card-heading-md">Gasto variable semanal</h3>
        </div>
        <span class="kicker kicker-ochre tabular">TOPE S/ ${Number(state.profile.weeklyBudget).toFixed(0)}</span>
      </div>

      ${renderWeeklyBarsSVG(habits.last4WeeksSeries)}
    </section>

    <!-- Aprendizaje de Hábitos -->
    <section class="dim-card">
      <div class="card-title-row center">
        <p class="kicker">APRENDIZAJE DE HÁBITOS</p>
        <span class="kicker ${recBadgeClass}">${recBadge}</span>
      </div>

      <h3 class="card-heading card-heading-md" style="margin:0">
        ${habits.recommendation.status === 'learning' ? 'Detecta tus gastos frecuentes' : esc(habits.recommendation.title)}
      </h3>

      <p class="body-copy body-copy-md">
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
          <div class="hairline"></div>
          <p class="kicker">PATRONES DETECTADOS AUTOMÁTICAMENTE</p>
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

    <!-- Distribución por Categoría -->
    <section class="dim-card">
      <p class="kicker">ÚLTIMOS 30 DÍAS · EXCLUYE DEUDAS</p>
      <h3 class="card-heading card-heading-md" style="margin:0">Distribución por categoría</h3>
      ${renderCategoryDonutSVG(habits.topCategories)}
    </section>

    <!-- Suscripciones y Fijos -->
    <section class="dim-card">
      <div class="card-title-row center">
        <div>
          <p class="kicker">SUSCRIPCIONES Y FIJOS</p>
          <h3 class="card-heading tabular">Total activo: ${formatPEN(subsTotal)}/mes</h3>
        </div>
        <button class="btn btn-primary btn-sm" data-action="open-add-sub">+ Agregar</button>
      </div>

      <div class="hairline"></div>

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
  `;
}

/* =========================================================================
   TAB 4: AJUSTES & GMAIL AUTOMÁTICO
   ========================================================================= */
export function renderAjustesTab(state) {
  const isConnected = Boolean(state.sync.appsScriptUrl);
  const lastSync = state.sync.lastSyncAt
    ? new Date(state.sync.lastSyncAt).toLocaleString('es-PE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
    : 'Aún no conectado';

  const curBudget = Number(state.profile.weeklyBudget) || 40;

  return `
    <div class="screen-head">
      <p class="kicker kicker-lg">GMAIL Y PREFERENCIAS</p>
      <h2 class="screen-title">Ajustes</h2>
    </div>

    <!-- Correo Automático (Gmail) -->
    <section class="dim-card">
      <div class="card-title-row center">
        <p class="kicker">CORREO AUTOMÁTICO (GMAIL)</p>
        <span class="kicker ${isConnected ? 'kicker-sage' : 'kicker-ochre'}">
          ${isConnected ? 'CONECTADO' : 'PENDIENTE'}
        </span>
      </div>

      <p class="body-copy body-copy-md">BCP, iO, Yape y BBVA · ${esc(lastSync)}</p>

      <div class="field-group">
        <label class="field-label" for="cfg-script-url">URL DE GOOGLE APPS SCRIPT (/EXEC)</label>
        <input id="cfg-script-url" class="input" type="url" placeholder="https://script.google.com/macros/s/.../exec" value="${esc(state.sync.appsScriptUrl)}" />
      </div>

      <div class="field-group">
        <label class="field-label" for="cfg-script-token">CLAVE SECRETA (SECRET_TOKEN)</label>
        <input id="cfg-script-token" class="input" type="password" placeholder="Ej. sebas2026sos" value="${esc(state.sync.secretToken)}" />
      </div>

      <div class="row-2">
        <button class="btn btn-primary" data-action="save-sync-config">Guardar y probar</button>
        <button class="btn btn-outline" data-action="open-gmail-guide">Ver guía</button>
      </div>
    </section>

    <!-- Contacto de Apoyo · Botón SOS -->
    <section class="dim-card">
      <p class="kicker">CONTACTO DE APOYO · BOTÓN SOS</p>

      <div class="field-group">
        <label class="field-label" for="cfg-ally-name">PERSONA DE CONFIANZA</label>
        <input id="cfg-ally-name" class="input" type="text" value="${esc(state.recovery.allyName)}" />
      </div>

      <div class="row-2">
        <div class="field-group">
          <label class="field-label" for="cfg-ally-phone">WHATSAPP</label>
          <input id="cfg-ally-phone" class="input tabular" type="tel" placeholder="519XXXXXXXX" value="${esc(state.recovery.allyPhone)}" />
        </div>
        <div class="field-group">
          <label class="field-label" for="cfg-clean-date">INICIO RACHA</label>
          <input id="cfg-clean-date" class="input tabular" type="date" value="${esc(state.recovery.cleanStartDate)}" />
        </div>
      </div>

      <button class="btn btn-outline" data-action="save-ally-config">Guardar apoyo</button>
    </section>

    <!-- Tu Presupuesto y Sueldo -->
    <section class="dim-card">
      <p class="kicker">TU PRESUPUESTO Y SUELDO</p>

      <div class="preset-pills-3">
        <button class="preset-pill ${curBudget === 40 ? 'active' : ''}" data-action="preset-mode" data-budget="40" data-label="Sin clases · Modo Ahorro">Sin clases · 40</button>
        <button class="preset-pill ${curBudget === 65 ? 'active' : ''}" data-action="preset-mode" data-budget="65" data-label="Con clases · Transporte y menú">Con clases · 65</button>
        <button class="preset-pill ${curBudget === 30 ? 'active' : ''}" data-action="preset-mode" data-budget="30" data-label="Modo Estricto">Estricto · 30</button>
      </div>

      <div class="row-2">
        <div class="field-group">
          <label class="field-label" for="cfg-cash">SALDO HOY (S/)</label>
          <input id="cfg-cash" class="input tabular" type="number" step="0.01" value="${Number(state.profile.cashBalance).toFixed(2)}" />
        </div>
        <div class="field-group">
          <label class="field-label" for="cfg-weekly">TOPE SEMANAL (S/)</label>
          <input id="cfg-weekly" class="input tabular" type="number" step="0.01" value="${Number(state.profile.weeklyBudget).toFixed(2)}" />
        </div>
      </div>

      <div class="row-2">
        <div class="field-group">
          <label class="field-label" for="cfg-pay15">SUELDO DÍA 15</label>
          <input id="cfg-pay15" class="input tabular" type="number" step="0.01" value="${Number(state.profile.payday15).toFixed(2)}" />
        </div>
        <div class="field-group">
          <label class="field-label" for="cfg-payend">SUELDO FIN DE MES</label>
          <input id="cfg-payend" class="input tabular" type="number" step="0.01" value="${Number(state.profile.paydayEnd).toFixed(2)}" />
        </div>
      </div>

      <div class="field-group">
        <label class="field-label" for="cfg-mode-label">ETAPA ACTUAL</label>
        <input id="cfg-mode-label" class="input" type="text" value="${esc(state.profile.modeLabel)}" />
      </div>

      <button class="btn btn-primary" data-action="save-profile-config">Guardar cambios</button>
    </section>

    <!-- Apariencia y Respaldo -->
    <section class="dim-card" style="gap:9px">
      <p class="kicker">APARIENCIA Y RESPALDO</p>
      <p class="body-copy">Tus datos viven en tu iPhone y en tu Google Drive</p>

      <button class="btn btn-outline" data-action="toggle-theme">
        ${state.profile.theme === 'light' ? 'Cambiar a Modo Oscuro' : 'Cambiar a Modo Claro'}
      </button>
      <button class="btn btn-outline" data-action="export-backup">Exportar respaldo (JSON)</button>
      <button class="btn btn-danger-outline" data-action="reset-data">Restaurar datos iniciales (7 dic)</button>
    </section>
  `;
}

/* =========================================================================
   MODALES BOTTOM-SHEET (DIMENSIONAL)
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
          <label class="field-label" for="tx-amount">MONTO EN SOLES (S/)</label>
          <input id="tx-amount" name="amount" class="input amount-input-big tabular" type="number" inputmode="decimal" step="0.01" min="0.10" required placeholder="0.00" value="${prefill.amount || ''}" />
        </div>

        <div class="preset-grid-4">
          <button type="button" class="preset-btn" data-action="fill-amount" data-val="5">S/ 5</button>
          <button type="button" class="preset-btn" data-action="fill-amount" data-val="10">S/ 10</button>
          <button type="button" class="preset-btn" data-action="fill-amount" data-val="15">S/ 15</button>
          <button type="button" class="preset-btn" data-action="fill-amount" data-val="20">S/ 20</button>
        </div>

        <div class="field-group">
          <label class="field-label" for="tx-merchant">CONCEPTO O COMERCIO</label>
          <input id="tx-merchant" name="merchant" class="input" type="text" required placeholder="Ej. Pasaje, Menú, Tambo, Salida..." value="${esc(prefill.merchant || '')}" />
        </div>

        <div class="row-2">
          <div class="field-group">
            <label class="field-label" for="tx-category">CATEGORÍA</label>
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
            <label class="field-label" for="tx-account">MEDIO DE PAGO</label>
            <select id="tx-account" name="account" class="select">
              ${ACCOUNTS.map((a) => `<option value="${a.id}">${esc(a.label)}</option>`).join('')}
            </select>
          </div>
        </div>

        <div id="io-freeze-warning" class="inline-alert" style="display:none">
          <strong>Tarjeta iO congelada:</strong> si evitas usarla este mes, la liquidas en enero y te quitas ese peso.
        </div>

        <div class="field-group">
          <label class="field-label" for="tx-date">FECHA</label>
          <input id="tx-date" name="date" class="input tabular" type="date" value="${prefill.date || today}" />
        </div>

        <button type="submit" class="btn btn-primary btn-hero">Guardar movimiento</button>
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

      <p class="body-copy body-copy-md tabular" style="margin-bottom:12px">
        Saldo de la deuda: <strong style="color:var(--ink-bone)">${formatPEN(debt.balance)}</strong> · Disponible: <strong style="color:var(--ink-bone)">${formatPEN(cashBalance)}</strong>
      </p>

      <form id="form-debt-pay" class="form-stack">
        <input type="hidden" name="debtId" value="${esc(debt.id)}" />
        <div class="field-group">
          <label class="field-label" for="pay-amount">MONTO A PAGAR (S/)</label>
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
          <label class="field-label" for="pay-account">PAGADO DESDE</label>
          <select id="pay-account" name="account" class="select">
            <option value="bcp_yape">BCP / Yape</option>
            <option value="bbva">BBVA</option>
            <option value="efectivo">Efectivo</option>
          </select>
        </div>

        <button type="submit" class="btn btn-primary btn-hero">Confirmar pago y bajar deuda</button>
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
      <p class="body-copy body-copy-md" style="margin-bottom:14px">
        Selecciona el pago recibido para sumarlo a tu saldo disponible:
      </p>
      <div class="form-stack">
        <button class="btn btn-primary btn-hero tabular" data-action="confirm-payday" data-amount="${profile.payday15}" data-label="Sueldo Quincena (15)">
          Quincena día 15 · +${formatPEN(profile.payday15)}
        </button>
        <button class="btn btn-outline btn-hero tabular" data-action="confirm-payday" data-amount="${profile.paydayEnd}" data-label="Sueldo Fin de Mes">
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
        <h3 class="sheet-title">Agregar suscripción / fijo</h3>
        <button class="sheet-close" data-action="close-modal" aria-label="Cerrar">×</button>
      </div>
      <form id="form-add-sub" class="form-stack">
        <div class="field-group">
          <label class="field-label" for="sub-name">NOMBRE</label>
          <input id="sub-name" name="name" class="input" type="text" required placeholder="Ej. Spotify, Gimnasio, Plan celular" />
        </div>
        <div class="row-2">
          <div class="field-group">
            <label class="field-label" for="sub-amount">MONTO MENSUAL (S/)</label>
            <input id="sub-amount" name="amount" class="input tabular" type="number" step="0.01" min="1" required placeholder="20.00" />
          </div>
          <div class="field-group">
            <label class="field-label" for="sub-day">DÍA DE COBRO</label>
            <input id="sub-day" name="billingDay" class="input tabular" type="number" min="1" max="31" value="15" />
          </div>
        </div>
        <button type="submit" class="btn btn-primary btn-hero">Guardar suscripción</button>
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
        <div>
          <p class="kicker kicker-terra">${riskAlertTx ? 'ALERTA DE MOVIMIENTO SENSIBLE' : 'ESCUDO FINANCIERO · PAUSA'}</p>
          <h3 class="sheet-title">${riskAlertTx ? 'Tómate un respiro ahora' : 'Pausa de 2 minutos'}</h3>
        </div>
        <button class="sheet-close" data-action="close-modal" aria-label="Cerrar">×</button>
      </div>

      <div class="sos-breath-wrap">
        <p class="body-copy body-copy-md">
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
              ? `<a class="btn btn-primary btn-hero" href="${waHref}" target="_blank" rel="noopener">
                   Escribir a ${esc(state.recovery.allyName)} por WhatsApp
                 </a>`
              : `<button class="btn btn-outline btn-hero" data-action="go-ally-settings">
                   Configurar WhatsApp de ${esc(state.recovery.allyName)}
                 </button>`
          }
          <button class="btn btn-outline btn-hero" data-action="complete-sos-pause">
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
        <div>
          <p class="kicker">SINCRONIZACIÓN AUTOMÁTICA</p>
          <h3 class="sheet-title">Conectar Gmail en 3 minutos</h3>
        </div>
        <button class="sheet-close" data-action="close-modal" aria-label="Cerrar">×</button>
      </div>

      <ol class="body-copy body-copy-md" style="margin:0 0 14px;padding-left:18px;line-height:1.6">
        <li>Abre <strong style="color:var(--ink-bone)">script.google.com</strong> con tu Gmail afiliado a BCP/BBVA → Nuevo proyecto.</li>
        <li>Pega el script y cambia <code class="mono">CAMBIA_ESTA_CLAVE_SECRETA</code> por una clave privada.</li>
        <li>Ejecuta <strong style="color:var(--ink-bone)">setupInitial</strong> y acepta permisos de Gmail y Sheets.</li>
        <li>Ve a <strong style="color:var(--ink-bone)">Implementar → Nueva implementación → App web</strong> (Ejecutar como: Yo · Acceso: Cualquiera).</li>
        <li>Copia la URL <code class="mono">/exec</code> y pégala en <strong style="color:var(--ink-bone)">Ajustes → Correo automático</strong>.</li>
      </ol>

      <div class="form-stack">
        <button class="btn btn-primary" data-action="copy-gmail-script">Copiar código completo (Code.gs)</button>
        <pre class="code-preview">${esc(scriptSnippet.slice(0, 1800))}\n... (el botón superior copia el archivo completo)</pre>
      </div>
    </div>
  `;
}
