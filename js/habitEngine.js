/**
 * MyfinanceSOS — Motor de Aprendizaje de Gastos Habituales
 *
 * Conforme Sebastián registra transacciones (o llegan desde Gmail),
 * este motor analiza frecuencias, promedios por semana/mes y comercios repetidos
 * para aprender sus gastos habituales y sugerir ajustes inteligentes al presupuesto.
 */

import { getCategoryMeta, daysBetween, toLocalISODate } from './data.js';
import { getWeekStartISO } from './debtEngine.js';

function normalizeMerchant(text = '') {
  return String(text)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\b(lima|peru|pe|sac|srl|eirl|sa|yape|bcp|bbva|pago|compra|consumo)\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Analiza el historial para:
 * 1. Detectar comercios/conceptos recurrentes (gastos habituales)
 * 2. Calcular la línea base real semanal de las últimas 4 semanas
 * 3. Proponer un ajuste inteligente del tope semanal si cambió el ritmo del mes
 */
export function analyzeSpendingHabits(state, referenceDate = new Date()) {
  const todayISO = toLocalISODate(referenceDate);
  const expenses = state.transactions.filter((t) => t.type === 'expense' && t.category !== 'deuda');

  // 1. Group by normalized merchant to detect recurring patterns
  const groups = new Map();
  for (const tx of expenses) {
    const key = normalizeMerchant(tx.merchant || tx.note || '');
    if (!key || key.length < 3) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(tx);
  }

  const existingSubNames = new Set(
    state.subscriptions.map((s) => normalizeMerchant(s.name))
  );
  const dismissed = new Set(state.dismissedHabits || []);

  const detectedHabits = [];

  for (const [key, list] of groups.entries()) {
    if (list.length < 2) continue;
    if (existingSubNames.has(key) || dismissed.has(key)) continue;

    const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date));
    const amounts = sorted.map((t) => Number(t.amount) || 0);
    const avgAmount = amounts.reduce((a, b) => a + b, 0) / amounts.length;

    // Measure average interval between occurrences
    let totalGap = 0;
    let gapCount = 0;
    for (let i = 1; i < sorted.length; i++) {
      const gap = Math.abs(daysBetween(sorted[i - 1].date, sorted[i].date));
      if (gap >= 2) {
        totalGap += gap;
        gapCount++;
      }
    }
    const avgGapDays = gapCount > 0 ? totalGap / gapCount : 7;

    let cadence = 'habitual';
    let cadenceLabel = 'Frecuente';
    let monthlyImpact = avgAmount * 4;

    if (avgGapDays >= 23 && avgGapDays <= 36) {
      cadence = 'mensual';
      cadenceLabel = 'Mensual';
      monthlyImpact = avgAmount;
    } else if (avgGapDays >= 5 && avgGapDays <= 10) {
      cadence = 'semanal';
      cadenceLabel = 'Semanal';
      monthlyImpact = avgAmount * 4.33;
    } else if (avgGapDays >= 11 && avgGapDays <= 22) {
      cadence = 'quincenal';
      cadenceLabel = 'Quincenal';
      monthlyImpact = avgAmount * 2;
    }

    const latest = sorted[sorted.length - 1];
    detectedHabits.push({
      id: key,
      displayName: latest.merchant || latest.note || key,
      category: latest.category,
      account: latest.account,
      occurrences: sorted.length,
      avgAmount: +avgAmount.toFixed(2),
      cadence,
      cadenceLabel,
      monthlyImpact: +monthlyImpact.toFixed(2),
      lastDate: latest.date,
    });
  }

  detectedHabits.sort((a, b) => b.occurrences - a.occurrences || b.monthlyImpact - a.monthlyImpact);

  // 2. Rolling 4-week real variable spending average (true Mon-Sun calendar weeks)
  const currentWeekStart = getWeekStartISO(referenceDate);
  const weekStarts = [0, 1, 2, 3].map((wBack) => {
    const [y, m, d] = currentWeekStart.split('-').map(Number);
    const dt = new Date(y, m - 1, d - wBack * 7);
    return toLocalISODate(dt);
  });

  const weekBuckets = new Map();
  for (const tx of expenses) {
    const cat = getCategoryMeta(tx.category);
    if (!cat.variable || !tx.date) continue;
    const [y, m, d] = tx.date.slice(0, 10).split('-').map(Number);
    const txWeekStart = getWeekStartISO(new Date(y, m - 1, d));
    const idx = weekStarts.indexOf(txWeekStart);
    if (idx !== -1) {
      weekBuckets.set(idx, (weekBuckets.get(idx) || 0) + (Number(tx.amount) || 0));
    }
  }

  const activeWeeksCount = weekBuckets.size;
  const total28 = [...weekBuckets.values()].reduce((sum, v) => sum + v, 0);
  const learnedWeeklyAvg = activeWeeksCount > 0 ? +(total28 / Math.max(1, activeWeeksCount)).toFixed(2) : null;

  // 3. Category distribution (all-time or last 30 days)
  const last30Expenses = expenses.filter((t) => {
    const diff = daysBetween(t.date, todayISO);
    return diff >= 0 && diff <= 30;
  });
  const categoryTotals = new Map();
  for (const tx of last30Expenses) {
    categoryTotals.set(tx.category, (categoryTotals.get(tx.category) || 0) + (Number(tx.amount) || 0));
  }
  const topCategories = [...categoryTotals.entries()]
    .map(([category, total]) => ({
      category,
      meta: getCategoryMeta(category),
      total: +total.toFixed(2),
    }))
    .sort((a, b) => b.total - a.total);

  // 4. Smart adaptive budget recommendation
  const currentCap = Number(state.profile.weeklyBudget) || 40;
  let recommendation = {
    status: 'learning',
    title: 'Aprendiendo tus hábitos',
    detail: `Con al menos 2 semanas de movimientos reales, MyfinanceSOS calculará tu gasto habitual automáticamente (ahora trabajas con tu tope inicial de S/ ${currentCap.toFixed(0)}/sem).`,
    suggestedWeeklyBudget: null,
  };

  if (activeWeeksCount >= 2 && learnedWeeklyAvg !== null) {
    const delta = learnedWeeklyAvg - currentCap;
    if (Math.abs(delta) <= 5) {
      recommendation = {
        status: 'aligned',
        title: 'Tu tope calza perfecto con tu realidad',
        detail: `Tu promedio real es S/ ${learnedWeeklyAvg.toFixed(2)}/sem frente a tu meta de S/ ${currentCap.toFixed(0)}/sem. Mantén este ritmo para llegar a Deuda S/ 0 sin sobresaltos.`,
        suggestedWeeklyBudget: null,
      };
    } else if (delta > 5) {
      const safeSuggestion = Math.min(Math.ceil(learnedWeeklyAvg / 5) * 5, 75);
      recommendation = {
        status: 'adjust_up',
        title: 'Detectamos un cambio de ritmo mensual',
        detail: `Tus últimas ${activeWeeksCount} semanas promedian S/ ${learnedWeeklyAvg.toFixed(2)}/sem (por encima de S/ ${currentCap.toFixed(0)}). Si ya empezaste clases o tienes más salidas, puedes ajustar tu tope realista a S/ ${safeSuggestion}/sem sin poner en riesgo Yape ni tus deudas.`,
        suggestedWeeklyBudget: safeSuggestion,
      };
    } else {
      const tighterSuggestion = Math.max(25, Math.ceil(learnedWeeklyAvg / 5) * 5);
      recommendation = {
        status: 'saving',
        title: 'Estás gastando menos de tu tope',
        detail: `Tu promedio real es S/ ${learnedWeeklyAvg.toFixed(2)}/sem (S/ ${Math.abs(delta).toFixed(2)} menos que tu tope). Ese margen extra acelera el pago de tu Tarjeta iO.`,
        suggestedWeeklyBudget: tighterSuggestion < currentCap ? tighterSuggestion : null,
      };
    }
  }

  return {
    detectedHabits,
    learnedWeeklyAvg,
    activeWeeksCount,
    topCategories,
    recommendation,
    last4WeeksSeries: [3, 2, 1, 0].map((idx) => ({
      label: idx === 0 ? 'Esta sem.' : idx === 1 ? 'Sem. -1' : `Sem. -${idx}`,
      spent: +(weekBuckets.get(idx) || 0).toFixed(2),
      cap: currentCap,
    })),
  };
}
