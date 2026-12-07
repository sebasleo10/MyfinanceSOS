/**
 * MyfinanceSOS — Perfil financiero inicial, catálogos y utilidades de formato
 * Todos los montos en Soles peruanos (S/).
 */

export const STORAGE_KEY = 'myfinancesos_state_v1';

export const CATEGORIES = [
  { id: 'transporte', label: 'Transporte', color: '#8FA89B', icon: 'bus', variable: true },
  { id: 'comida', label: 'Comida', color: '#C8A773', icon: 'utensils', variable: true },
  { id: 'salidas', label: 'Salidas / Ocio', color: '#D8D4C7', icon: 'coffee', variable: true },
  { id: 'suscripciones', label: 'Suscripciones', color: '#9A958C', icon: 'repeat', variable: false },
  { id: 'deuda', label: 'Pago de Deuda', color: '#F5F3E8', icon: 'shield-check', variable: false },
  { id: 'personal', label: 'Personal / Varios', color: '#68645D', icon: 'bag', variable: true },
  { id: 'riesgo', label: 'Alerta de Impulso', color: '#D46A5E', icon: 'alert', variable: true },
  { id: 'ingreso', label: 'Ingreso / Sueldo', color: '#8FA89B', icon: 'wallet', variable: false },
];

export const ACCOUNTS = [
  { id: 'bcp_yape', label: 'BCP / Yape', short: 'Yape/BCP', warn: false },
  { id: 'bbva', label: 'BBVA', short: 'BBVA', warn: false },
  { id: 'efectivo', label: 'Efectivo', short: 'Efectivo', warn: false },
  { id: 'tarjeta_io', label: 'Tarjeta iO', short: 'iO (Congelada)', warn: true },
];

export const RISK_KEYWORDS = [
  'betsson', 'inkabet', 'doradobet', 'betano', 'te apuesto', 'intralot',
  'stake', '1xbet', 'meridianbet', 'solbet', 'betsafe', 'caliente',
  'apuesta', 'apuestas', 'casino', 'poker', 'ruleta', 'tragamonedas',
  'atlantic city', 'fiesta casino', 'golden palace', 'rushbet', 'coolbet',
  'bet365', 'pinnacle', 'sportbet', 'wplay', 'juegging', 'novibet',
];

export function createInitialState() {
  return {
    version: 1,
    createdAt: '2026-12-07T10:00:00-05:00',
    profile: {
      name: 'Personal',
      email: 'Gmail vinculado (BCP / BBVA)',
      cashBalance: 94.00,
      payday15: 494.00,
      paydayEnd: 741.00,
      weeklyBudget: 40.00,
      weeklyTransportRef: 10.00,
      modeLabel: 'Sin clases · Modo Ahorro',
      usdExchangeRate: 3.78,
      theme: 'dark', // 'dark' (Dimensional default) | 'light'
      designVersion: 2,
    },
    recovery: {
      cleanStartDate: '2026-12-07',
      checkInDates: ['2026-12-07'],
      allyName: 'Mi amiga de confianza',
      allyPhone: '',
      allyMessage: 'Hola, estoy teniendo un impulso difícil ahora y prefiero escribirte antes de hacer una tontería. ¿Podemos conversar un ratito?',
      pausesCompleted: 0,
    },
    debts: [
      {
        id: 'solventa',
        name: 'Solventa',
        type: 'prestamo',
        originalBalance: 825.00,
        balance: 825.00,
        monthlyPayment: 825.00,
        totalInstallments: 1,
        paidInstallments: 0,
        nextDueDate: '2026-12-31',
        priority: 1,
        status: 'activa',
        notes: '1 sola cuota — Prioridad #1 para liberar diciembre',
      },
      {
        id: 'tarjeta_io',
        name: 'Tarjeta iO (BCP)',
        type: 'tarjeta',
        creditLimit: 700.00,
        originalBalance: 697.03,
        balance: 697.03,
        billedAmount: 560.23,
        minPaidCurrentCycle: true,
        closingDay: 25,
        dueDay: 12,
        lastClosingDate: '2026-11-25',
        nextClosingDate: '2026-12-25',
        nextDueDate: '2027-01-12',
        currentCycleDueDate: '2026-12-12',
        monthlyPayment: 560.23,
        priority: 2,
        frozen: true,
        status: 'activa',
        notes: 'Mínimo dic cubierto. Mantener CONGELADA (S/ 0 uso) y liquidar en enero.',
      },
      {
        id: 'yape_credito',
        name: 'Yape Crédito',
        type: 'cuotas',
        originalBalance: 966.00,
        balance: 966.00,
        monthlyPayment: 161.00,
        totalInstallments: 6,
        paidInstallments: 0,
        dueDay: 2,
        nextDueDate: '2027-01-02',
        priority: 3,
        status: 'activa',
        notes: '6 cuotas fijas de S/ 161 el día 2 de cada mes (ene–jun 2027).',
      },
    ],
    subscriptions: [
      {
        id: 'sub_apple_music',
        name: 'Apple Music',
        amount: 12.00,
        billingDay: 15,
        category: 'suscripciones',
        account: 'bcp_yape',
        active: true,
        note: 'Mensual en soles',
      },
      {
        id: 'sub_google_ai',
        name: 'Google AI Pro',
        amount: 34.00,
        originalUsd: 9.00,
        billingDay: 20,
        category: 'suscripciones',
        account: 'bcp_yape',
        active: true,
        note: '~US$ 9.00/mes (editable)',
      },
    ],
    transactions: [],
    dismissedHabits: [],
    sync: {
      appsScriptUrl: '',
      secretToken: '',
      lastSyncAt: null,
      lastSyncStatus: 'local', // 'local' | 'ok' | 'error'
      lastSyncCount: 0,
      autoSyncOnOpen: true,
    },
  };
}

export function splitPEN(amount) {
  const num = Number(amount) || 0;
  const sign = num < 0 ? '-' : '';
  const fixed = Math.abs(num).toFixed(2);
  const [intRaw, dec] = fixed.split('.');
  const intFmt = Number(intRaw).toLocaleString('es-PE');
  return {
    intPart: `${sign}S/\u00A0${intFmt}`,
    decPart: `.${dec}`,
  };
}

export function formatPEN(amount, showSign = false) {
  const num = Number(amount) || 0;
  const abs = Math.abs(num).toLocaleString('es-PE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (num < 0) return `-S/\u00A0${abs}`;
  if (showSign && num > 0) return `+S/\u00A0${abs}`;
  return `S/\u00A0${abs}`;
}

export function formatShortDate(isoDate) {
  if (!isoDate) return '—';
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  return `${d} ${months[(m || 1) - 1]}`;
}

export function formatFullDate(isoDate) {
  if (!isoDate) return '—';
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  return `${d} ${months[(m || 1) - 1]} ${y}`;
}

export function toLocalISODate(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function daysBetween(startIso, endIso) {
  const [y1, m1, d1] = startIso.slice(0, 10).split('-').map(Number);
  const [y2, m2, d2] = endIso.slice(0, 10).split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / 86400000);
}

export function detectRiskText(text = '') {
  const lower = String(text).toLowerCase();
  return RISK_KEYWORDS.some((kw) => lower.includes(kw));
}

export function getCategoryMeta(catId) {
  return CATEGORIES.find((c) => c.id === catId) || CATEGORIES[5];
}

export function getAccountMeta(accId) {
  return ACCOUNTS.find((a) => a.id === accId) || ACCOUNTS[0];
}
