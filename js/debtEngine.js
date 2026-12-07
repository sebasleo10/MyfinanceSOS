/**
 * MyfinanceSOS — Motor de cálculo de deudas, presupuesto diario/semanal seguro
 * y proyección mes a mes hasta Deuda S/ 0.
 */

import { daysBetween, toLocalISODate, getCategoryMeta } from './data.js';

/**
 * Inicio de la semana actual (lunes) en YYYY-MM-DD
 */
export function getWeekStartISO(referenceDate = new Date()) {
  const d = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
  const day = d.getDay(); // 0=dom, 1=lun
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return toLocalISODate(d);
}

/**
 * Próximo cobro de sueldo (día 15 o fin de mes)
 */
export function getNextPayday(profile, referenceDate = new Date()) {
  const y = referenceDate.getFullYear();
  const m = referenceDate.getMonth();
  const day = referenceDate.getDate();
  const lastDay = new Date(y, m + 1, 0).getDate();

  if (day < 15) {
    const target = `${y}-${String(m + 1).padStart(2, '0')}-15`;
    return {
      date: target,
      amount: profile.payday15,
      label: 'Quincena (15)',
      daysLeft: Math.max(1, daysBetween(toLocalISODate(referenceDate), target)),
    };
  }
  if (day < lastDay) {
    const target = `${y}-${String(m + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    return {
      date: target,
      amount: profile.paydayEnd,
      label: 'Fin de mes',
      daysLeft: Math.max(1, daysBetween(toLocalISODate(referenceDate), target)),
    };
  }
  // If today is the last day, next payday is 15th of next month
  const nextMonth = new Date(y, m + 1, 15);
  const target = toLocalISODate(nextMonth);
  return {
    date: target,
    amount: profile.payday15,
    label: 'Quincena (15)',
    daysLeft: Math.max(1, daysBetween(toLocalISODate(referenceDate), target)),
  };
}

/**
 * Calcula métricas clave del tablero "Hoy"
 */
export function computeDashboardMetrics(state, referenceDate = new Date()) {
  const todayISO = toLocalISODate(referenceDate);
  const weekStartISO = getWeekStartISO(referenceDate);
  const currentMonth = todayISO.slice(0, 7);

  const monthlyIncome = (state.profile.payday15 || 0) + (state.profile.paydayEnd || 0);
  const monthlySubscriptions = state.subscriptions
    .filter((s) => s.active)
    .reduce((sum, s) => sum + (Number(s.amount) || 0), 0);

  const totalDebt = state.debts.reduce((sum, d) => sum + Math.max(0, Number(d.balance) || 0), 0);
  const originalTotalDebt = state.debts.reduce((sum, d) => sum + Math.max(0, Number(d.originalBalance) || 0), 0);
  const totalDebtPaid = Math.max(0, originalTotalDebt - totalDebt);
  const debtPaidPct = originalTotalDebt > 0 ? Math.min(100, (totalDebtPaid / originalTotalDebt) * 100) : 100;

  // Variable spending this week (excludes debt payments, income, and fixed subscriptions)
  const weeklyVariableSpent = state.transactions
    .filter((t) => t.type === 'expense' && t.date >= weekStartISO && t.date <= todayISO)
    .filter((t) => {
      const cat = getCategoryMeta(t.category);
      return cat.variable;
    })
    .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);

  const weeklyBudget = Number(state.profile.weeklyBudget) || 40;
  const weeklyRemaining = weeklyBudget - weeklyVariableSpent;

  // Days left in current Mon-Sun week including today
  const dow = referenceDate.getDay(); // 0=Sun, 1=Mon...
  const daysLeftInWeek = dow === 0 ? 1 : 8 - dow;
  const safeDailyBudget = Math.max(0, weeklyRemaining / daysLeftInWeek);

  // Month spending breakdown
  const monthTransactions = state.transactions.filter(
    (t) => t.date && t.date.slice(0, 7) === currentMonth
  );
  const monthVariableSpent = monthTransactions
    .filter((t) => t.type === 'expense' && getCategoryMeta(t.category).variable)
    .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  const monthTotalSpent = monthTransactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  const monthDebtPayments = monthTransactions
    .filter((t) => t.type === 'expense' && t.category === 'deuda')
    .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);

  // Clean days streak
  const cleanDays = Math.max(1, daysBetween(state.recovery.cleanStartDate || todayISO, todayISO) + 1);
  const checkedInToday = (state.recovery.checkInDates || []).includes(todayISO);

  // Next payday
  const nextPayday = getNextPayday(state.profile, referenceDate);

  // December critical checkpoint math (or current critical upcoming debt)
  const upcomingDebts = state.debts
    .filter((d) => d.balance > 0.01)
    .map((d) => ({
      ...d,
      daysUntilDue: d.nextDueDate ? daysBetween(todayISO, d.nextDueDate) : 999,
    }))
    .sort((a, b) => a.daysUntilDue - b.daysUntilDue);

  // Cash projection until Dec 31 / next critical window
  const decemberPlan = computeDecemberCheckpoint(state, referenceDate);

  return {
    todayISO,
    weekStartISO,
    monthlyIncome,
    monthlySubscriptions,
    totalDebt,
    originalTotalDebt,
    totalDebtPaid,
    debtPaidPct,
    weeklyBudget,
    weeklyVariableSpent,
    weeklyRemaining,
    weeklyPct: weeklyBudget > 0 ? Math.min(130, (weeklyVariableSpent / weeklyBudget) * 100) : 0,
    daysLeftInWeek,
    safeDailyBudget,
    monthVariableSpent,
    monthTotalSpent,
    monthDebtPayments,
    cleanDays,
    checkedInToday,
    nextPayday,
    upcomingDebts,
    decemberPlan,
  };
}

/**
 * Calcula el flujo exacto para superar el cuello de botella de Diciembre 2026
 * (Solventa S/ 825 al 31 dic + reserva Yape Crédito cuota #1 S/ 161 para el 2 ene)
 */
export function computeDecemberCheckpoint(state, referenceDate = new Date()) {
  const todayISO = toLocalISODate(referenceDate);
  const isDec2026 = todayISO.startsWith('2026-12');
  const day = referenceDate.getDate();

  const solventa = state.debts.find((d) => d.id === 'solventa');
  const yape = state.debts.find((d) => d.id === 'yape_credito');

  const solventaLeft = solventa ? Math.max(0, solventa.balance) : 0;
  const yapeFirstReserve = yape && yape.paidInstallments === 0 && yape.balance > 0 ? yape.monthlyPayment : 0;

  let remainingPaychecksDec = 0;
  if (isDec2026) {
    if (day < 15) remainingPaychecksDec += state.profile.payday15;
    if (day < 31) remainingPaychecksDec += state.profile.paydayEnd;
  }

  const daysLeftDec = isDec2026 ? Math.max(1, 31 - day + 1) : 0;
  const weeksLeftDec = daysLeftDec / 7;
  const estimatedVariableDec = Math.round(weeksLeftDec * state.profile.weeklyBudget);
  const subsDec = state.subscriptions.filter((s) => s.active).reduce((a, s) => a + s.amount, 0);

  const projectedCashIn = (state.profile.cashBalance || 0) + remainingPaychecksDec;
  const criticalObligations = solventaLeft + yapeFirstReserve;
  const projectedTotalOut = criticalObligations + estimatedVariableDec + subsDec;
  const projectedSurplus = projectedCashIn - projectedTotalOut;

  return {
    active: isDec2026 && solventaLeft > 0,
    projectedCashIn,
    solventaLeft,
    yapeFirstReserve,
    criticalObligations,
    estimatedVariableDec,
    subsDec,
    projectedSurplus,
    onTrack: projectedSurplus >= 0,
  };
}

/**
 * Simulador mes a mes hasta Deuda S/ 0
 * Estrategia óptima para Sebastián:
 * 1. Diciembre 2026: Pagar Solventa S/ 825 (31 dic) + reservar Yape #1 (S/ 161 para 2 ene)
 * 2. Enero 2027: Pagar Yape #2 (para 2 feb) + atacar Tarjeta iO (S/ 697.03) con todo el excedente
 * 3. Febrero–Junio 2027: Pagar cuotas restantes de Yape S/ 161/mes + acumular Fondo de Emergencia
 */
export function simulateDebtFreeRoadmap(state, referenceDate = new Date()) {
  const subsMonthly = state.subscriptions
    .filter((s) => s.active)
    .reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
  const monthlyVariable = Math.round((Number(state.profile.weeklyBudget) || 40) * 4.33);
  const monthlyIncome = (state.profile.payday15 || 0) + (state.profile.paydayEnd || 0);

  let solventa = Math.max(0, state.debts.find((d) => d.id === 'solventa')?.balance || 0);
  let io = Math.max(0, state.debts.find((d) => d.id === 'tarjeta_io')?.balance || 0);
  const yapeObj = state.debts.find((d) => d.id === 'yape_credito');
  let yape = Math.max(0, yapeObj?.balance || 0);
  const yapeQuota = yapeObj?.monthlyPayment || 161;

  const months = [];
  const monthNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

  let curYear = referenceDate.getFullYear();
  let curMonth = referenceDate.getMonth(); // 0-indexed
  let emergencyFund = 0;

  for (let i = 0; i < 9; i++) {
    const label = `${monthNames[curMonth]} ${curYear}`;
    const isCurrentDec2026 = curYear === 2026 && curMonth === 11;

    let inflow = monthlyIncome;
    let livingCost = subsMonthly + monthlyVariable;

    if (isCurrentDec2026) {
      const day = referenceDate.getDate();
      inflow = (state.profile.cashBalance || 0)
        + (day < 15 ? state.profile.payday15 : 0)
        + (day < 31 ? state.profile.paydayEnd : 0);
      const weeksLeft = Math.max(1, (31 - day + 1) / 7);
      livingCost = subsMonthly + Math.round(weeksLeft * (state.profile.weeklyBudget || 40));
    }

    let availableForDebt = Math.max(0, inflow - livingCost);
    let paidSolventa = 0;
    let paidYape = 0;
    let paidIO = 0;
    const milestones = [];

    // 1. Priority #1: Solventa
    if (solventa > 0 && availableForDebt > 0) {
      paidSolventa = Math.min(solventa, availableForDebt);
      solventa = +(solventa - paidSolventa).toFixed(2);
      availableForDebt = +(availableForDebt - paidSolventa).toFixed(2);
      if (solventa <= 0.01) {
        solventa = 0;
        milestones.push('Solventa liquidada');
      }
    }

    // 2. Mandatory monthly Yape Crédito installment (reserve from Dec 31 for Jan 2, then monthly)
    if (yape > 0 && availableForDebt > 0) {
      paidYape = Math.min(yape, yapeQuota, availableForDebt);
      yape = +(yape - paidYape).toFixed(2);
      availableForDebt = +(availableForDebt - paidYape).toFixed(2);
      if (yape <= 0.01) {
        yape = 0;
        milestones.push('Yape Crédito liquidado');
      }
    }

    // 3. Priority #2: Crush Tarjeta iO (leaving small buffer of S/ 60 in Dec)
    const buffer = isCurrentDec2026 ? 60 : 0;
    const ioAttackPool = Math.max(0, availableForDebt - buffer);
    if (io > 0 && ioAttackPool > 0) {
      paidIO = Math.min(io, ioAttackPool);
      io = +(io - paidIO).toFixed(2);
      availableForDebt = +(availableForDebt - paidIO).toFixed(2);
      if (io <= 0.01) {
        io = 0;
        milestones.push('Tarjeta iO en S/ 0');
      }
    }

    // Remaining goes to Emergency Fund
    if (availableForDebt > 0) {
      emergencyFund = +(emergencyFund + availableForDebt).toFixed(2);
    }

    const totalRemaining = +(solventa + io + yape).toFixed(2);
    months.push({
      key: `${curYear}-${String(curMonth + 1).padStart(2, '0')}`,
      label,
      inflow: +inflow.toFixed(2),
      livingCost: +livingCost.toFixed(2),
      paidSolventa: +paidSolventa.toFixed(2),
      paidYape: +paidYape.toFixed(2),
      paidIO: +paidIO.toFixed(2),
      totalPaid: +(paidSolventa + paidYape + paidIO).toFixed(2),
      totalRemaining,
      emergencyFund,
      milestones,
    });

    if (totalRemaining <= 0 && i >= 4) break;

    curMonth++;
    if (curMonth > 11) {
      curMonth = 0;
      curYear++;
    }
  }

  const debtFreeMonth = months.find((m) => m.totalRemaining <= 0)?.label || 'Mediados 2027';
  const ioFreeMonth = months.find((m) => m.milestones.includes('Tarjeta iO en S/ 0'))?.label || 'Feb 2027';

  return {
    months,
    debtFreeMonth,
    ioFreeMonth,
    monthlyVariable,
    subsMonthly,
    monthlyIncome,
  };
}
