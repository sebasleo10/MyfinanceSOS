/**
 * MyfinanceSOS — Renderizadores de pantallas y modales iOS
 */

import {
  CATEGORIES,
  ACCOUNTS,
  formatPEN,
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

/* =========================================================================
   TAB 1: HOY
   ========================================================================= */
export function renderHoyTab(state) {
  const m = computeDashboardMetrics(state);
  const roadmap = simulateDebtFreeRoadmap(state);
  const dec = m.decemberPlan;

  const weekBarClass = m.weeklyPct > 100 ? 'danger' : m.weeklyPct > 80 ? 'warn' : '';
  const weekPillClass = m.weeklyRemaining < 0 ? 'pill-rose' : m.weeklyPct > 80 ? 'pill-amber' : 'pill-teal';

  const recentTx = state.transactions.slice(0, 8);

  return `
    <!-- Hero Escudo Financiero -->
    <section class="card card-hero">
      <div class="hero-top">
        <div>
          <span class="hero-eyebrow">Disponible hoy</span>
          <h2 class="hero-amount tabular">${formatPEN(state.profile.cashBalance)}</h2>
        </div>
        <button class="streak-badge" data-action="open-sos" title="Ver progreso y escudo SOS">
          <span class="streak-num tabular">${m.cleanDays} ${m.cleanDays === 1 ? 'día' : 'días'}</span>
          <span class="streak-label">firme sin apostar</span>
        </button>
      </div>

      <div class="hero-grid">
        <div>
          <div class="hero-metric-label">Próximo sueldo (${esc(m.nextPayday.label)})</div>
          <div class="hero-metric-val tabular">${formatPEN(m.nextPayday.amount)} <small style="opacity:.8;font-weight:500">en ${m.nextPayday.daysLeft}d</small></div>
        </div>
        <div>
          <div class="hero-metric-label">Deuda total restante</div>
          <div class="hero-metric-val tabular">${formatPEN(m.totalDebt)}</div>
        </div>
      </div>

      <div class="hero-checkin-bar">
        ${
          m.checkedInToday
            ? `<span class="hero-checkin-done">✓ Check-in de hoy completado</span>
               <span style="opacity:.85;font-size:.74rem">Meta: ${esc(roadmap.debtFreeMonth)}</span>`
            : `<span>¿Cómo vas hoy? Registra tu día limpio</span>
               <button class="hero-checkin-btn" data-action="daily-checkin">Hoy firme ✓</button>`
        }
      </div>
    </section>

    <!-- Presupuesto Semanal Variable -->
    <section class="card">
      <div class="card-head">
        <div>
          <h3 class="card-title">Presupuesto de esta semana</h3>
          <p class="card-sub">${esc(state.profile.modeLabel)} · Transporte y salidas</p>
        </div>
        <span class="pill ${weekPillClass} tabular">
          ${m.weeklyRemaining >= 0 ? `Quedan ${formatPEN(m.weeklyRemaining)}` : `Exceso ${formatPEN(Math.abs(m.weeklyRemaining))}`}
        </span>
      </div>

      <div class="progress-track">
        <div class="progress-fill ${weekBarClass}" style="width:${Math.min(100, m.weeklyPct)}%"></div>
      </div>

      <div class="split-row tabular">
        <span>Gastado: <strong>${formatPEN(m.weeklyVariableSpent)}</strong> de ${formatPEN(m.weeklyBudget)}</span>
        <span>Hoy seguro: <strong>${formatPEN(m.safeDailyBudget)}/día</strong></span>
      </div>
    </section>

    <!-- Checkpoint Diciembre / Próxima Deuda Crítica -->
    ${
      dec.active
        ? `
        <section class="card">
          <div class="card-head">
            <div>
              <h3 class="card-title">Misión Diciembre (Paso crítico)</h3>
              <p class="card-sub">Solventa 31 dic + reserva Yape #1 (2 ene)</p>
            </div>
            <span class="pill ${dec.onTrack ? 'pill-green' : 'pill-rose'}">
              ${dec.onTrack ? 'Alcanza ✓' : 'Ajustar'}
            </span>
          </div>
          <div class="checkpoint-box ${dec.onTrack ? '' : 'warn'}">
            <p class="checkpoint-title tabular">
              Flujo dic: ${formatPEN(dec.projectedCashIn)} → Compromisos: ${formatPEN(dec.criticalObligations)}
            </p>
            <p class="checkpoint-text tabular">
              Entre tu saldo (${formatPEN(state.profile.cashBalance)}) + quincena (${formatPEN(state.profile.payday15)}) + fin de mes (${formatPEN(state.profile.paydayEnd)}), cubres <strong>Solventa (${formatPEN(dec.solventaLeft)})</strong>, reservas <strong>Yape #1 (${formatPEN(dec.yapeFirstReserve)})</strong>, suscripciones (${formatPEN(dec.subsDec)}) y tu tope semanal, quedando con <strong>${formatPEN(dec.projectedSurplus, true)}</strong> de margen.
            </p>
          </div>
        </section>
      `
        : ''
    }

    <!-- Atajos Rápidos 1-Toque -->
    <div class="quick-strip">
      <button class="chip-btn" data-action="quick-preset" data-amount="5" data-cat="transporte" data-merchant="Pasaje / Transporte">
        🚌 Pasaje S/ 5
      </button>
      <button class="chip-btn" data-action="quick-preset" data-amount="12" data-cat="comida" data-merchant="Comida / Menú">
        🍽️ Comida S/ 12
      </button>
      <button class="chip-btn" data-action="open-payday">
        💰 Recibí sueldo
      </button>
      <button class="chip-btn" data-action="go-tab" data-tab="deudas">
        🛡️ Pagar deuda
      </button>
    </div>

    <!-- Movimientos Recientes -->
    <section class="card">
      <div class="card-head">
        <div>
          <h3 class="card-title">Movimientos recientes</h3>
          <p class="card-sub">
            ${
              state.sync.appsScriptUrl
                ? `Gmail conectado (${esc(state.profile.email)})`
                : 'Manual + listo para conectar Gmail en Ajustes'
            }
          </p>
        </div>
        ${
          state.transactions.length > 0
            ? `<span class="pill pill-muted tabular">${state.transactions.length} reg.</span>`
            : ''
        }
      </div>

      ${
        recentTx.length === 0
          ? `
          <div class="empty-chart">
            <p>Sin movimientos registrados aún</p>
            <span>Usa el botón <strong>+</strong> para anotar un gasto en 2 segundos o conecta tu Gmail en <strong>Ajustes</strong> para importar BCP y BBVA automáticamente.</span>
          </div>
        `
          : `<div class="tx-list">${recentTx.map(renderTxRow).join('')}</div>`
      }
    </section>
  `;
}

function renderTxRow(tx) {
  const cat = getCategoryMeta(tx.category);
  const acc = getAccountMeta(tx.account);
  const isIncome = tx.type === 'income';
  const sign = isIncome ? '+' : '-';

  return `
    <div class="tx-row">
      <div class="tx-icon" style="background:${cat.color}1A;color:${cat.color}">
        ${catInitial(tx.category)}
      </div>
      <div class="tx-body">
        <div class="tx-merchant">${esc(tx.merchant || cat.label)}</div>
        <div class="tx-meta">
          <span>${formatShortDate(tx.date)}</span>
          <span>· ${esc(acc.short)}</span>
          ${tx.source === 'gmail' ? '<span class="pill pill-teal" style="padding:1px 6px;font-size:.65rem">Gmail</span>' : ''}
          ${tx.isRisk ? '<span class="pill pill-rose" style="padding:1px 6px;font-size:.65rem">Riesgo</span>' : ''}
        </div>
      </div>
      <div class="tx-right">
        <div class="tx-amount tabular ${isIncome ? 'income' : tx.isRisk ? 'risk' : ''}">
          ${sign}${formatPEN(tx.amount)}
        </div>
        <button class="tx-del" data-action="delete-tx" data-id="${esc(tx.id)}">Borrar</button>
      </div>
    </div>
  `;
}

function catInitial(catId) {
  const map = {
    transporte: '🚌',
    comida: '🍽️',
    salidas: '☕',
    suscripciones: '↻',
    deuda: '🛡️',
    personal: '🛍️',
    riesgo: '⚠️',
    ingreso: '💰',
  };
  return map[catId] || '•';
}

/* =========================================================================
   TAB 2: DEUDAS (MAPA A DEUDA CERO)
   ========================================================================= */
export function renderDeudasTab(state) {
  const m = computeDashboardMetrics(state);
  const roadmap = simulateDebtFreeRoadmap(state);

  return `
    <!-- Resumen Mapa a Deuda Cero -->
    <section class="card">
      <div class="card-head">
        <div>
          <h3 class="card-title">Mapa a Deuda Cero</h3>
          <p class="card-sub">Con tu sueldo de ${formatPEN(m.monthlyIncome)}/mes y S/ 0 en apuestas</p>
        </div>
        <span class="pill pill-green">${m.debtPaidPct.toFixed(0)}% pagado</span>
      </div>

      <div class="split-row tabular" style="margin-bottom:4px">
        <span style="font-size:1.35rem;font-weight:800;color:var(--text-primary)">${formatPEN(m.totalDebt)}</span>
        <span>Libre total: <strong>${esc(roadmap.debtFreeMonth)}</strong></span>
      </div>

      <div class="progress-track">
        <div class="progress-fill success" style="width:${Math.max(3, m.debtPaidPct)}%"></div>
      </div>

      <div style="margin-top:12px">
        ${renderDebtTrajectorySVG(roadmap.months, m.totalDebt)}
      </div>

      <div class="checkpoint-box" style="margin-top:10px">
        <p class="checkpoint-title">Tu orden ganador de salida</p>
        <p class="checkpoint-text">
          1° <strong>Solventa</strong> (31 dic) → 2° <strong>Tarjeta iO</strong> liquidada en <strong>${esc(roadmap.ioFreeMonth)}</strong> → 3° <strong>Yape Crédito</strong> en piloto automático (S/ 161/mes) mientras juntas tu fondo de emergencia.
        </p>
      </div>
    </section>

    <!-- Detalle de cada una de las 3 deudas -->
    ${state.debts.map((d) => renderDebtCard(d)).join('')}

    <!-- Cronograma mes a mes -->
    <section class="card">
      <div class="card-head">
        <div>
          <h3 class="card-title">Proyección mes a mes</h3>
          <p class="card-sub">Asumiendo ${formatPEN(state.profile.weeklyBudget)}/sem + ${formatPEN(roadmap.subsMonthly)} suscripciones</p>
        </div>
      </div>

      <div class="roadmap-list">
        ${roadmap.months
          .map(
            (mo) => `
          <div class="roadmap-item">
            <div>
              <div class="roadmap-month">${esc(mo.label)}</div>
              <div class="roadmap-detail tabular">
                Pagas ${formatPEN(mo.totalPaid)}
                ${mo.milestones.length ? ` · <strong style="color:var(--success)">${esc(mo.milestones.join(' · '))}</strong>` : ''}
              </div>
            </div>
            <div class="roadmap-rem tabular">
              ${
                mo.totalRemaining <= 0.01
                  ? `<span style="color:var(--success)">Deuda S/ 0</span>`
                  : `<span>${formatPEN(mo.totalRemaining)}</span>`
              }
              ${
                mo.emergencyFund > 0
                  ? `<div style="font-size:.7rem;color:var(--accent);font-weight:600">Ahorro: ${formatPEN(mo.emergencyFund)}</div>`
                  : ''
              }
            </div>
          </div>
        `
          )
          .join('')}
      </div>
    </section>
  `;
}

function renderDebtCard(debt) {
  const paid = Math.max(0, (debt.originalBalance || debt.balance) - debt.balance);
  const pct = debt.originalBalance > 0 ? Math.min(100, (paid / debt.originalBalance) * 100) : 100;
  const isPaid = debt.balance <= 0.01;
  const isIO = debt.id === 'tarjeta_io';
  const isYape = debt.id === 'yape_credito';

  const badge = isPaid
    ? '<span class="pill pill-green">Liquidada ✓</span>'
    : debt.priority === 1
      ? '<span class="pill pill-rose">Prioridad #1</span>'
      : isIO
        ? '<span class="pill pill-amber">❄️ Congelada</span>'
        : '<span class="pill pill-teal">En cuotas</span>';

  return `
    <section class="card debt-card">
      <div class="debt-head">
        <div>
          <h4 class="debt-name">${esc(debt.name)}</h4>
          <p class="card-sub tabular">Saldo actual: <strong style="color:var(--text-primary)">${formatPEN(debt.balance)}</strong></p>
        </div>
        ${badge}
      </div>

      <div class="progress-track" style="margin:2px 0">
        <div class="progress-fill ${isPaid ? 'success' : ''}" style="width:${isPaid ? 100 : Math.max(2, pct)}%"></div>
      </div>

      <div class="debt-meta-grid tabular">
        ${
          isIO
            ? `
            <div><span>Línea / Disponible</span><strong>${formatPEN(debt.creditLimit)} / ${formatPEN(Math.max(0, debt.creditLimit - debt.balance))}</strong></div>
            <div><span>Cierre / Últ. pago</span><strong>Día ${debt.closingDay} / Día ${debt.dueDay}</strong></div>
            <div><span>Resumen nov (mín. OK)</span><strong>${formatPEN(debt.billedAmount || 560.23)}</strong></div>
            <div><span>Próximo vencimiento</span><strong>${formatFullDate(debt.nextDueDate)}</strong></div>
          `
            : isYape
              ? `
            <div><span>Cuota mensual</span><strong>${formatPEN(debt.monthlyPayment)}</strong></div>
            <div><span>Cuotas pagadas</span><strong>${debt.paidInstallments || 0} de ${debt.totalInstallments || 6}</strong></div>
            <div><span>Próximo vencimiento</span><strong>${formatFullDate(debt.nextDueDate)}</strong></div>
            <div><span>Día de pago fijo</span><strong>Día 2 de cada mes</strong></div>
          `
              : `
            <div><span>Cuota única</span><strong>${formatPEN(debt.monthlyPayment)}</strong></div>
            <div><span>Fecha límite</span><strong>${formatFullDate(debt.nextDueDate)}</strong></div>
          `
        }
      </div>

      <p class="debt-note">${esc(debt.notes || '')}</p>

      ${
        !isPaid
          ? `<button class="btn btn-primary" data-action="open-debt-pay" data-debt-id="${esc(debt.id)}">
               Registrar pago a ${esc(debt.name)}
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
  const subsTotal = state.subscriptions.filter((s) => s.active).reduce((sum, s) => sum + Number(s.amount || 0), 0);

  return `
    <!-- Gasto Semanal vs Tope -->
    <section class="card">
      <div class="card-head">
        <div>
          <h3 class="card-title">Gasto variable semanal</h3>
          <p class="card-sub">Últimas 4 semanas frente a tu tope actual</p>
        </div>
        <span class="pill pill-teal tabular">Tope ${formatPEN(state.profile.weeklyBudget)}/sem</span>
      </div>
      ${renderWeeklyBarsSVG(habits.last4WeeksSeries)}
    </section>

    <!-- Motor Inteligente de Aprendizaje de Hábitos -->
    <section class="card">
      <div class="card-head">
        <div>
          <h3 class="card-title">Aprendizaje de hábitos</h3>
          <p class="card-sub">Detecta tus gastos frecuentes y adapta tu mes</p>
        </div>
        <span class="pill ${habits.recommendation.status === 'adjust_up' ? 'pill-amber' : 'pill-teal'}">
          ${habits.learnedWeeklyAvg !== null ? `Real ${formatPEN(habits.learnedWeeklyAvg)}/sem` : 'Recopilando'}
        </span>
      </div>

      <div class="checkpoint-box ${habits.recommendation.status === 'adjust_up' ? 'warn' : ''}">
        <p class="checkpoint-title">${esc(habits.recommendation.title)}</p>
        <p class="checkpoint-text">${esc(habits.recommendation.detail)}</p>
        ${
          habits.recommendation.suggestedWeeklyBudget
            ? `<div style="margin-top:10px">
                 <button class="btn btn-primary btn-sm" data-action="apply-weekly-suggestion" data-amount="${habits.recommendation.suggestedWeeklyBudget}">
                   Actualizar tope a S/ ${habits.recommendation.suggestedWeeklyBudget}/sem
                 </button>
               </div>`
            : ''
        }
      </div>

      ${
        habits.detectedHabits.length > 0
          ? `
          <div style="margin-top:14px">
            <div class="field-label" style="margin-bottom:4px">Gastos habituales detectados automáticamente</div>
            ${habits.detectedHabits
              .slice(0, 4)
              .map(
                (h) => `
              <div class="habit-card">
                <div class="split-row">
                  <strong>${esc(h.displayName)}</strong>
                  <span class="pill pill-teal">${esc(h.cadenceLabel)} · ~${formatPEN(h.avgAmount)}</span>
                </div>
                <span style="font-size:.75rem;color:var(--text-secondary)">
                  Visto ${h.occurrences} veces · Impacto aprox. ${formatPEN(h.monthlyImpact)}/mes
                </span>
                <div class="habit-actions">
                  <button class="btn btn-primary btn-sm" data-action="promote-habit" data-key="${esc(h.id)}" data-name="${esc(h.displayName)}" data-amount="${h.monthlyImpact.toFixed(2)}" data-cat="${esc(h.category)}">
                    Guardar como habitual
                  </button>
                  <button class="btn btn-secondary btn-sm" data-action="dismiss-habit" data-key="${esc(h.id)}">
                    Ignorar
                  </button>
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
    <section class="card">
      <div class="card-head">
        <div>
          <h3 class="card-title">Distribución por categoría</h3>
          <p class="card-sub">Últimos 30 días (excluye pago de deudas)</p>
        </div>
      </div>
      ${renderCategoryDonutSVG(habits.topCategories)}
    </section>

    <!-- Suscripciones y Fijos Mensuales -->
    <section class="card">
      <div class="card-head">
        <div>
          <h3 class="card-title">Suscripciones y fijos</h3>
          <p class="card-sub tabular">Total activo: <strong>${formatPEN(subsTotal)}/mes</strong></p>
        </div>
        <button class="btn btn-secondary btn-sm" data-action="open-add-sub">+ Agregar</button>
      </div>

      <div class="tx-list">
        ${state.subscriptions
          .map(
            (sub) => `
          <div class="tx-row">
            <div class="tx-icon" style="background:var(--accent-soft);color:var(--accent)">↻</div>
            <div class="tx-body">
              <div class="tx-merchant" style="${sub.active ? '' : 'text-decoration:line-through;opacity:.55'}">${esc(sub.name)}</div>
              <div class="tx-meta"><span>${esc(sub.note || `Día ${sub.billingDay || 15}`)}</span></div>
            </div>
            <div class="tx-right">
              <div class="tx-amount tabular">${formatPEN(sub.amount)}</div>
              <button class="tx-del" data-action="toggle-sub" data-id="${esc(sub.id)}">
                ${sub.active ? 'Pausar' : 'Activar'}
              </button>
              ·
              <button class="tx-del" data-action="delete-sub" data-id="${esc(sub.id)}">Quitar</button>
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
  const lastSync = state.sync.lastSyncAt
    ? new Date(state.sync.lastSyncAt).toLocaleString('es-PE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
    : 'Aún no conectado';

  return `
    <!-- Conexión Automática Gmail -->
    <section class="card">
      <div class="card-head">
        <div>
          <h3 class="card-title">Correo automático (Gmail)</h3>
          <p class="card-sub">${esc(state.profile.email)} · BCP, iO, Yape y BBVA</p>
        </div>
        <span class="pill ${state.sync.appsScriptUrl ? 'pill-green' : 'pill-amber'}">
          ${state.sync.appsScriptUrl ? 'Conectado' : 'Pendiente'}
        </span>
      </div>

      <p style="margin:0 0 12px;font-size:.8rem;color:var(--text-secondary);line-height:1.45">
        Lee tus correos bancarios cada 5 minutos (incluso los que antes mandaste a Spam), los archiva en <strong>Gastos-Auto</strong> sin ensuciar tu bandeja y los envía directo aquí.
      </p>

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
        <button class="btn btn-secondary" data-action="open-gmail-guide">Ver guía / Script</button>
      </div>
      <p style="margin:8px 0 0;font-size:.73rem;color:var(--text-secondary)">Última sincronización: ${esc(lastSync)}</p>
    </section>

    <!-- Red de Apoyo (Botón SOS) -->
    <section class="card">
      <div class="card-head">
        <div>
          <h3 class="card-title">Contacto de apoyo (Botón SOS)</h3>
          <p class="card-sub">Para escribirle en 1 toque si sientes un impulso</p>
        </div>
      </div>

      <div class="field-group">
        <label class="field-label" for="cfg-ally-name">Nombre de tu persona de confianza</label>
        <input id="cfg-ally-name" class="input" type="text" value="${esc(state.recovery.allyName)}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="cfg-ally-phone">WhatsApp (con código país, ej. 51987654321)</label>
        <input id="cfg-ally-phone" class="input" type="tel" placeholder="519XXXXXXXX" value="${esc(state.recovery.allyPhone)}" />
      </div>
      <div class="field-group">
        <label class="field-label" for="cfg-clean-date">Fecha de inicio de racha sin apostar</label>
        <input id="cfg-clean-date" class="input" type="date" value="${esc(state.recovery.cleanStartDate)}" />
      </div>
      <button class="btn btn-primary" data-action="save-ally-config">Guardar apoyo</button>
    </section>

    <!-- Perfil Financiero & Modo del Mes -->
    <section class="card">
      <div class="card-head">
        <div>
          <h3 class="card-title">Tu presupuesto y sueldo</h3>
          <p class="card-sub">Ajústalo cuando cambie el mes o empiecen clases</p>
        </div>
      </div>

      <div class="quick-strip" style="margin-bottom:12px">
        <button class="chip-btn" data-action="preset-mode" data-budget="40" data-label="Sin clases (Modo Ahorro)">🏠 Sin clases (S/ 40/sem)</button>
        <button class="chip-btn" data-action="preset-mode" data-budget="65" data-label="Con clases (Transporte + Menú)">🎒 Con clases (S/ 65/sem)</button>
        <button class="chip-btn" data-action="preset-mode" data-budget="30" data-label="Modo Estricto">🔒 Estricto (S/ 30/sem)</button>
      </div>

      <div class="row-2">
        <div class="field-group">
          <label class="field-label" for="cfg-cash">Saldo disponible hoy (S/)</label>
          <input id="cfg-cash" class="input tabular" type="number" step="0.01" value="${state.profile.cashBalance}" />
        </div>
        <div class="field-group">
          <label class="field-label" for="cfg-weekly">Tope semanal (S/)</label>
          <input id="cfg-weekly" class="input tabular" type="number" step="1" value="${state.profile.weeklyBudget}" />
        </div>
      </div>

      <div class="row-2">
        <div class="field-group">
          <label class="field-label" for="cfg-pay15">Sueldo día 15 (S/)</label>
          <input id="cfg-pay15" class="input tabular" type="number" step="0.01" value="${state.profile.payday15}" />
        </div>
        <div class="field-group">
          <label class="field-label" for="cfg-payend">Sueldo fin de mes (S/)</label>
          <input id="cfg-payend" class="input tabular" type="number" step="0.01" value="${state.profile.paydayEnd}" />
        </div>
      </div>

      <div class="field-group">
        <label class="field-label" for="cfg-mode-label">Etiqueta de etapa actual</label>
        <input id="cfg-mode-label" class="input" type="text" value="${esc(state.profile.modeLabel)}" />
      </div>

      <button class="btn btn-primary" data-action="save-profile-config">Guardar cambios</button>
    </section>

    <!-- Apariencia y Respaldo -->
    <section class="card">
      <div class="card-head">
        <div>
          <h3 class="card-title">Apariencia y respaldo</h3>
          <p class="card-sub">Tus datos viven en tu iPhone y en tu Google Drive</p>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:9px">
        <button class="btn btn-secondary" data-action="toggle-theme">
          ${state.profile.theme === 'dark' ? '☀️ Cambiar a Modo Claro' : '🌙 Cambiar a Modo Oscuro'}
        </button>
        <button class="btn btn-secondary" data-action="export-backup">⬇️ Exportar respaldo (JSON)</button>
        <button class="btn btn-soft-danger" data-action="reset-data">Restaurar datos iniciales (7 dic)</button>
      </div>
    </section>
  `;
}

/* =========================================================================
   MODALES BOTTOM-SHEET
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

      <form id="form-quick-tx">
        <input type="hidden" name="type" id="tx-type-input" value="${esc(type)}" />

        <div class="field-group">
          <label class="field-label" for="tx-amount">Monto en Soles (S/)</label>
          <input id="tx-amount" name="amount" class="input amount-input-big tabular" type="number" inputmode="decimal" step="0.01" min="0.10" required placeholder="0.00" value="${prefill.amount || ''}" />
        </div>

        <div class="preset-grid">
          <button type="button" class="preset-btn" data-action="fill-amount" data-val="5">S/ 5</button>
          <button type="button" class="preset-btn" data-action="fill-amount" data-val="10">S/ 10</button>
          <button type="button" class="preset-btn" data-action="fill-amount" data-val="15">S/ 15</button>
          <button type="button" class="preset-btn" data-action="fill-amount" data-val="20">S/ 20</button>
        </div>

        <div class="field-group">
          <label class="field-label" for="tx-merchant">¿En qué o dónde? (ayuda a aprender tus hábitos)</label>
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

        <div id="io-freeze-warning" class="checkpoint-box warn" style="display:none;margin-bottom:12px">
          <p class="checkpoint-title">❄️ Recuerda: Tarjeta iO está congelada</p>
          <p class="checkpoint-text">Si evitas usarla este mes, la liquidas en enero y te quitas ese peso de encima.</p>
        </div>

        <div class="field-group">
          <label class="field-label" for="tx-date">Fecha</label>
          <input id="tx-date" name="date" class="input" type="date" value="${prefill.date || today}" />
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

      <p style="margin:0 0 12px;font-size:.82rem;color:var(--text-secondary)" class="tabular">
        Saldo de la deuda: <strong>${formatPEN(debt.balance)}</strong> · Tu saldo disponible: <strong>${formatPEN(cashBalance)}</strong>
      </p>

      <form id="form-debt-pay">
        <input type="hidden" name="debtId" value="${esc(debt.id)}" />
        <div class="field-group">
          <label class="field-label" for="pay-amount">Monto a pagar (S/)</label>
          <input id="pay-amount" name="amount" class="input amount-input-big tabular" type="number" inputmode="decimal" step="0.01" min="1" max="${debt.balance}" required value="${suggested.toFixed(2)}" />
        </div>

        <div class="row-2" style="margin-bottom:12px">
          <button type="button" class="btn btn-secondary btn-sm" style="width:100%" data-action="fill-debt-amount" data-val="${debt.monthlyPayment.toFixed(2)}">
            Cuota (${formatPEN(debt.monthlyPayment)})
          </button>
          <button type="button" class="btn btn-secondary btn-sm" style="width:100%" data-action="fill-debt-amount" data-val="${debt.balance.toFixed(2)}">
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
      <p style="margin:0 0 14px;font-size:.82rem;color:var(--text-secondary)">
        Toca el pago que acabas de recibir para sumarlo a tu disponible y mantener tu plan exacto:
      </p>
      <div style="display:flex;flex-direction:column;gap:10px">
        <button class="btn btn-primary tabular" data-action="confirm-payday" data-amount="${profile.payday15}" data-label="Sueldo Quincena (15)">
          + Quincena día 15 (${formatPEN(profile.payday15)})
        </button>
        <button class="btn btn-primary tabular" data-action="confirm-payday" data-amount="${profile.paydayEnd}" data-label="Sueldo Fin de Mes">
          + Fin de mes (${formatPEN(profile.paydayEnd)})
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
      <form id="form-add-sub">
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
        <h3 class="sheet-title">${riskAlertTx ? '⚠️ Detectamos un movimiento sensible' : '🛡️ Pausa de 2 minutos'}</h3>
        <button class="sheet-close" data-action="close-modal" aria-label="Cerrar">×</button>
      </div>

      <div class="sos-breath-wrap">
        <p style="margin:0 0 6px;font-size:.84rem;color:var(--text-secondary)">
          El impulso sube fuerte, pero baja en pocos minutos si no actúas ahora. Respira conmigo:
        </p>

        <div id="sos-breath-circle" class="breath-circle inhale">
          <span id="sos-breath-phase" class="breath-phase">Inhala</span>
          <span id="sos-breath-sec" class="breath-sec tabular">4 s</span>
        </div>

        <div class="sos-reality-card tabular">
          • Llevas <strong>${m.cleanDays} ${m.cleanDays === 1 ? 'día' : 'días'} firme</strong>.<br/>
          • Te falta muy poco: <strong>Solventa (S/ 825)</strong> se cierra el 31 dic y <strong>Tarjeta iO</strong> queda en S/ 0 en <strong>${esc(roadmap.ioFreeMonth)}</strong>.<br/>
          • Un solo impulso no "recupera" plata; solo alarga un ciclo que ya decidiste cerrar.<br/>
          ${state.recovery.pausesCompleted > 0 ? `• Ya has superado <strong>${state.recovery.pausesCompleted}</strong> momentos difíciles.` : ''}
        </div>

        <div style="width:100%;display:flex;flex-direction:column;gap:9px">
          ${
            waHref
              ? `<a class="btn btn-primary" style="text-decoration:none" href="${waHref}" target="_blank" rel="noopener">
                   💬 Escribirle a ${esc(state.recovery.allyName)} por WhatsApp
                 </a>`
              : `<button class="btn btn-secondary" data-action="go-ally-settings">
                   Configurar WhatsApp de ${esc(state.recovery.allyName)}
                 </button>`
          }
          <button class="btn btn-secondary" data-action="complete-sos-pause">
            ✓ Ya bajó el impulso — Sigo firme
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

      <ol style="margin:0 0 12px;padding-left:18px;font-size:.82rem;color:var(--text-secondary);line-height:1.55">
        <li>Abre <strong>script.google.com</strong> con tu cuenta de <strong>Gmail afiliada a BCP/BBVA</strong> → <em>Nuevo proyecto</em>.</li>
        <li>Pega el script de abajo y cambia <code>CAMBIA_ESTA_CLAVE_SECRETA</code> por una clave tuya (ej. <code>sebas2026sos</code>).</li>
        <li>Ejecuta una vez la función <strong>setupInitial</strong> y acepta permisos de Gmail/Sheets (el script rescata incluso correos que antes mandaste a Spam).</li>
        <li>Clic en <strong>Implementar → Nueva implementación → Aplicación web</strong> (Ejecutar como: Yo · Acceso: Cualquier persona).</li>
        <li>Copia la URL terminada en <code>/exec</code> y pégala en <strong>Ajustes → Correo automático</strong>.</li>
      </ol>

      <div style="margin-bottom:10px">
        <button class="btn btn-primary" data-action="copy-gmail-script">📋 Copiar código completo (Code.gs)</button>
      </div>

      <pre class="code-preview">${esc(scriptSnippet.slice(0, 1800))}\n... (el botón de arriba copia el archivo completo)</pre>
    </div>
  `;
}
