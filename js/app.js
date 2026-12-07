/**
 * MyfinanceSOS — Controlador principal de la PWA (Sistema Visual Dimensional)
 */

import { createInitialState, detectRiskText, formatPEN, toLocalISODate } from './data.js';
import { loadState, saveState, pullFromGmailSync, pushTransactionToCloud, exportBackupJSON } from './sync.js';
import {
  renderTopSubbar,
  renderHoyTab,
  renderDeudasTab,
  renderAnalisisTab,
  renderAjustesTab,
  renderQuickAddModal,
  renderDebtPayModal,
  renderPaydayModal,
  renderAddSubModal,
  renderSOSModal,
  renderGmailGuideModal,
} from './ui.js';

let state = loadState();
let activeTab = 'hoy';
let hoySubTab = 'resumen';
let breathTimer = null;
let cachedAppsScript = null;

const mainEl = document.getElementById('main-content');
const subbarEl = document.getElementById('top-subbar');
const modalRoot = document.getElementById('modal-root');
const syncBtn = document.getElementById('btn-sync');
const toastEl = document.getElementById('toast');

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toastEl.classList.remove('show'), 2800);
}

function applyTheme() {
  const theme = state.profile.theme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', theme);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', theme === 'light' ? '#F5F4EE' : '#0D0D0D');
  }
}

function render() {
  applyTheme();
  subbarEl.innerHTML = renderTopSubbar(activeTab, hoySubTab);

  document.querySelectorAll('.tab-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === activeTab);
  });

  if (activeTab === 'hoy') mainEl.innerHTML = renderHoyTab(state, hoySubTab);
  else if (activeTab === 'deudas') mainEl.innerHTML = renderDeudasTab(state);
  else if (activeTab === 'analisis') mainEl.innerHTML = renderAnalisisTab(state);
  else mainEl.innerHTML = renderAjustesTab(state);
}

function openModal(html, onOpen) {
  stopBreathing();
  modalRoot.innerHTML = html;
  modalRoot.setAttribute('aria-hidden', 'false');
  requestAnimationFrame(() => {
    modalRoot.classList.add('open');
    if (onOpen) onOpen();
  });
}

function closeModal() {
  stopBreathing();
  modalRoot.classList.remove('open');
  modalRoot.setAttribute('aria-hidden', 'true');
  setTimeout(() => {
    if (!modalRoot.classList.contains('open')) modalRoot.innerHTML = '';
  }, 260);
}

function startBreathing() {
  const phases = [
    { name: 'Inhala', cls: 'inhale', secs: 4 },
    { name: 'Sostén', cls: 'hold', secs: 4 },
    { name: 'Exhala', cls: 'exhale', secs: 4 },
  ];
  let idx = 0;
  let sec = phases[0].secs;

  const tick = () => {
    const circle = document.getElementById('sos-breath-circle');
    const phaseEl = document.getElementById('sos-breath-phase');
    const secEl = document.getElementById('sos-breath-sec');
    if (!circle || !phaseEl || !secEl) return stopBreathing();

    const p = phases[idx];
    circle.className = `breath-circle ${p.cls}`;
    phaseEl.textContent = p.name;
    secEl.textContent = `${sec} s`;

    sec--;
    if (sec <= 0) {
      idx = (idx + 1) % phases.length;
      sec = phases[idx].secs;
    }
  };

  tick();
  breathTimer = setInterval(tick, 1000);
}

function stopBreathing() {
  if (breathTimer) {
    clearInterval(breathTimer);
    breathTimer = null;
  }
}

async function runGmailSync(silent = false) {
  if (!state.sync.appsScriptUrl) {
    if (!silent) {
      activeTab = 'ajustes';
      render();
      showToast('Configura tu URL de Google Apps Script en Ajustes');
    }
    return;
  }
  syncBtn.classList.add('spinning');
  try {
    const res = await pullFromGmailSync(state);
    render();
    if (!silent) {
      showToast(res.added > 0 ? `${res.added} movimiento(s) importado(s) de Gmail` : 'Gmail al día · Sin movimientos nuevos');
    } else if (res.added > 0) {
      showToast(`${res.added} movimiento(s) nuevos desde Gmail`);
    }
    if (res.riskAlerts && res.riskAlerts.length > 0) {
      openModal(renderSOSModal(state, res.riskAlerts[0]), startBreathing);
    }
  } catch (err) {
    state.sync.lastSyncStatus = 'error';
    saveState(state);
    if (!silent) showToast(`No se pudo sincronizar: ${err.message}`);
  } finally {
    syncBtn.classList.remove('spinning');
  }
}

function addTransaction({ type, amount, merchant, category, account, date, note = '' }) {
  const num = +Math.abs(Number(amount) || 0).toFixed(2);
  if (num <= 0) return null;

  const isRisk = type === 'expense' && detectRiskText(`${merchant} ${note}`);
  const tx = {
    id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    type,
    amount: num,
    merchant: merchant.trim(),
    category: isRisk ? 'riesgo' : (type === 'income' ? 'ingreso' : category),
    account,
    date: date || toLocalISODate(),
    source: 'manual',
    note,
    isRisk,
    createdAt: new Date().toISOString(),
  };

  state.transactions.unshift(tx);
  if (type === 'income') {
    state.profile.cashBalance = +(state.profile.cashBalance + num).toFixed(2);
  } else if (account === 'tarjeta_io') {
    const io = state.debts.find((d) => d.id === 'tarjeta_io');
    if (io) io.balance = +(io.balance + num).toFixed(2);
  } else {
    state.profile.cashBalance = +(state.profile.cashBalance - num).toFixed(2);
  }

  saveState(state);
  pushTransactionToCloud(state, tx);
  return tx;
}

function deleteTransaction(id) {
  const idx = state.transactions.findIndex((t) => t.id === id);
  if (idx === -1) return;
  const tx = state.transactions[idx];
  if (tx.type === 'income') {
    state.profile.cashBalance = +(state.profile.cashBalance - tx.amount).toFixed(2);
  } else if (tx.account === 'tarjeta_io') {
    const io = state.debts.find((d) => d.id === 'tarjeta_io');
    if (io) io.balance = Math.max(0, +(io.balance - tx.amount).toFixed(2));
  } else {
    state.profile.cashBalance = +(state.profile.cashBalance + tx.amount).toFixed(2);
  }
  state.transactions.splice(idx, 1);
  saveState(state);
  render();
  showToast('Movimiento eliminado y saldo ajustado');
}

function advanceMonthlyDate(isoDate, targetDay) {
  if (!isoDate) return isoDate;
  const [y, m] = isoDate.split('-').map(Number);
  const next = new Date(y, m, targetDay);
  return toLocalISODate(next);
}

async function fetchAppsScriptSource() {
  if (cachedAppsScript) return cachedAppsScript;
  try {
    const res = await fetch('./google-apps-script/Code.gs');
    if (res.ok) {
      cachedAppsScript = await res.text();
      return cachedAppsScript;
    }
  } catch {}
  return '// Abre google-apps-script/Code.gs en tu repositorio de GitHub para copiarlo completo.';
}

/* =========================================================================
   EVENTOS GLOBALES
   ========================================================================= */
document.querySelectorAll('.tab-item').forEach((btn) => {
  btn.addEventListener('click', () => {
    activeTab = btn.dataset.tab;
    render();
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
});

document.getElementById('btn-sos-open').addEventListener('click', () => {
  openModal(renderSOSModal(state), startBreathing);
});

syncBtn.addEventListener('click', () => runGmailSync(false));

function bindQuickAddForm() {
  const form = document.getElementById('form-quick-tx');
  const accSelect = document.getElementById('tx-account');
  const ioWarn = document.getElementById('io-freeze-warning');
  if (accSelect && ioWarn) {
    accSelect.addEventListener('change', () => {
      ioWarn.style.display = accSelect.value === 'tarjeta_io' ? 'block' : 'none';
    });
  }
  if (!form) return;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const tx = addTransaction({
      type: fd.get('type'),
      amount: fd.get('amount'),
      merchant: fd.get('merchant'),
      category: fd.get('category'),
      account: fd.get('account'),
      date: fd.get('date'),
    });
    if (!tx) return;
    closeModal();
    render();
    if (tx.isRisk) {
      openModal(renderSOSModal(state, tx), startBreathing);
    } else {
      showToast(`${tx.type === 'income' ? '+' : '-'}${formatPEN(tx.amount)} guardado`);
    }
  });
}

function bindDebtPayForm() {
  const form = document.getElementById('form-debt-pay');
  if (!form) return;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const debtId = fd.get('debtId');
    const amount = +Number(fd.get('amount') || 0).toFixed(2);
    const account = fd.get('account') || 'bcp_yape';
    const debt = state.debts.find((d) => d.id === debtId);
    if (!debt || amount <= 0) return;

    const applied = Math.min(debt.balance, amount);
    debt.balance = Math.max(0, +(debt.balance - applied).toFixed(2));
    if (debt.id === 'yape_credito' && applied >= debt.monthlyPayment - 1) {
      debt.paidInstallments = Math.min(debt.totalInstallments, (debt.paidInstallments || 0) + 1);
      if (debt.balance > 0) debt.nextDueDate = advanceMonthlyDate(debt.nextDueDate, debt.dueDay || 2);
    }
    if (debt.balance <= 0.01) {
      debt.balance = 0;
      debt.status = 'pagada';
    }

    addTransaction({
      type: 'expense',
      amount: applied,
      merchant: `Pago ${debt.name}`,
      category: 'deuda',
      account,
      date: toLocalISODate(),
      note: 'Abono directo a deuda',
    });

    saveState(state);
    closeModal();
    render();
    showToast(debt.balance === 0 ? `${debt.name} liquidada al 100%` : `Abonaste ${formatPEN(applied)} a ${debt.name}`);
  });
}

function bindAddSubForm() {
  const form = document.getElementById('form-add-sub');
  if (!form) return;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const name = String(fd.get('name') || '').trim();
    const amount = +Number(fd.get('amount') || 0).toFixed(2);
    const billingDay = Number(fd.get('billingDay')) || 15;
    if (!name || amount <= 0) return;

    state.subscriptions.push({
      id: `sub_${Date.now()}`,
      name,
      amount,
      billingDay,
      category: 'suscripciones',
      account: 'bcp_yape',
      active: true,
      note: `Día ${billingDay} de cada mes`,
    });
    saveState(state);
    closeModal();
    render();
    showToast(`Suscripción "${name}" agregada`);
  });
}

document.addEventListener('click', async (e) => {
  const target = e.target.closest('[data-action]');
  if (!target) return;
  const action = target.dataset.action;

  if (action === 'close-modal') {
    closeModal();
  } else if (action === 'open-quick-add') {
    openModal(renderQuickAddModal(), bindQuickAddForm);
  } else if (action === 'open-sos') {
    openModal(renderSOSModal(state), startBreathing);
  } else if (action === 'go-tab') {
    activeTab = target.dataset.tab || 'hoy';
    render();
    window.scrollTo({ top: 0, behavior: 'instant' });
  } else if (action === 'set-hoy-subtab') {
    hoySubTab = target.dataset.subtab === 'movimientos' ? 'movimientos' : 'resumen';
    activeTab = 'hoy';
    render();
    window.scrollTo({ top: 0, behavior: 'instant' });
  } else if (action === 'daily-checkin') {
    const today = toLocalISODate();
    if (!state.recovery.checkInDates.includes(today)) {
      state.recovery.checkInDates.push(today);
      saveState(state);
      render();
      showToast('Check-in de hoy registrado');
    }
  } else if (action === 'quick-preset') {
    openModal(
      renderQuickAddModal({
        type: 'expense',
        amount: target.dataset.amount,
        category: target.dataset.cat,
        merchant: target.dataset.merchant,
      }),
      bindQuickAddForm
    );
  } else if (action === 'open-payday') {
    openModal(renderPaydayModal(state.profile));
  } else if (action === 'confirm-payday') {
    const amt = Number(target.dataset.amount) || 0;
    const label = target.dataset.label || 'Sueldo';
    addTransaction({
      type: 'income',
      amount: amt,
      merchant: label,
      category: 'ingreso',
      account: 'bcp_yape',
      date: toLocalISODate(),
      note: 'Cobro de sueldo registrado',
    });
    closeModal();
    render();
    showToast(`+${formatPEN(amt)} sumado a tu saldo disponible`);
  } else if (action === 'delete-tx') {
    deleteTransaction(target.dataset.id);
  } else if (action === 'open-debt-pay') {
    const debt = state.debts.find((d) => d.id === target.dataset.debtId);
    if (debt) openModal(renderDebtPayModal(debt, state.profile.cashBalance), bindDebtPayForm);
  } else if (action === 'fill-amount') {
    const inp = document.getElementById('tx-amount');
    if (inp) inp.value = target.dataset.val;
  } else if (action === 'fill-debt-amount') {
    const inp = document.getElementById('pay-amount');
    if (inp) inp.value = target.dataset.val;
  } else if (action === 'set-tx-type') {
    const newType = target.dataset.type;
    document.getElementById('tx-type-input').value = newType;
    document.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.type === newType));
    const catSel = document.getElementById('tx-category');
    if (catSel) catSel.value = newType === 'income' ? 'ingreso' : 'transporte';
  } else if (action === 'apply-weekly-suggestion') {
    const suggested = Number(target.dataset.amount);
    if (suggested > 0) {
      state.profile.weeklyBudget = suggested;
      saveState(state);
      render();
      showToast(`Tope semanal actualizado a S/ ${suggested}`);
    }
  } else if (action === 'promote-habit') {
    state.subscriptions.push({
      id: `habit_${Date.now()}`,
      name: target.dataset.name,
      amount: Number(target.dataset.amount) || 20,
      billingDay: 1,
      category: target.dataset.cat || 'personal',
      account: 'bcp_yape',
      active: true,
      note: 'Aprendido automáticamente',
    });
    state.dismissedHabits.push(target.dataset.key);
    saveState(state);
    render();
    showToast(`"${target.dataset.name}" guardado como habitual`);
  } else if (action === 'dismiss-habit') {
    state.dismissedHabits.push(target.dataset.key);
    saveState(state);
    render();
  } else if (action === 'open-add-sub') {
    openModal(renderAddSubModal(), bindAddSubForm);
  } else if (action === 'toggle-sub') {
    const sub = state.subscriptions.find((s) => s.id === target.dataset.id);
    if (sub) {
      sub.active = !sub.active;
      saveState(state);
      render();
    }
  } else if (action === 'delete-sub') {
    state.subscriptions = state.subscriptions.filter((s) => s.id !== target.dataset.id);
    saveState(state);
    render();
  } else if (action === 'save-sync-config') {
    state.sync.appsScriptUrl = (document.getElementById('cfg-script-url')?.value || '').trim();
    state.sync.secretToken = (document.getElementById('cfg-script-token')?.value || '').trim();
    saveState(state);
    if (state.sync.appsScriptUrl) {
      await runGmailSync(false);
    } else {
      render();
      showToast('Configuración de Gmail limpiada');
    }
  } else if (action === 'open-gmail-guide') {
    const code = await fetchAppsScriptSource();
    openModal(renderGmailGuideModal(code));
  } else if (action === 'copy-gmail-script') {
    const code = await fetchAppsScriptSource();
    try {
      await navigator.clipboard.writeText(code);
      showToast('Código Code.gs copiado al portapapeles');
    } catch {
      showToast('Abre google-apps-script/Code.gs en GitHub');
    }
  } else if (action === 'save-ally-config') {
    state.recovery.allyName = (document.getElementById('cfg-ally-name')?.value || '').trim() || 'Mi amiga de confianza';
    state.recovery.allyPhone = (document.getElementById('cfg-ally-phone')?.value || '').trim();
    state.recovery.cleanStartDate = document.getElementById('cfg-clean-date')?.value || state.recovery.cleanStartDate;
    saveState(state);
    render();
    showToast('Contacto de apoyo actualizado');
  } else if (action === 'preset-mode') {
    const b = Number(target.dataset.budget) || 40;
    const lbl = target.dataset.label || '';
    state.profile.weeklyBudget = b;
    state.profile.modeLabel = lbl;
    saveState(state);
    render();
    showToast(`Modo actualizado: ${lbl}`);
  } else if (action === 'save-profile-config') {
    state.profile.cashBalance = +Number(document.getElementById('cfg-cash')?.value || 0).toFixed(2);
    state.profile.weeklyBudget = +Number(document.getElementById('cfg-weekly')?.value || 40).toFixed(2);
    state.profile.payday15 = +Number(document.getElementById('cfg-pay15')?.value || 494).toFixed(2);
    state.profile.paydayEnd = +Number(document.getElementById('cfg-payend')?.value || 741).toFixed(2);
    state.profile.modeLabel = (document.getElementById('cfg-mode-label')?.value || '').trim() || 'Personal';
    saveState(state);
    render();
    showToast('Perfil financiero guardado');
  } else if (action === 'toggle-theme') {
    state.profile.theme = state.profile.theme === 'light' ? 'dark' : 'light';
    state.profile.designVersion = 2;
    saveState(state);
    render();
  } else if (action === 'export-backup') {
    exportBackupJSON(state);
    showToast('Respaldo JSON descargado');
  } else if (action === 'reset-data') {
    if (confirm('¿Seguro que deseas restaurar los datos iniciales del 7 de diciembre?')) {
      state = createInitialState();
      saveState(state);
      activeTab = 'hoy';
      hoySubTab = 'resumen';
      render();
      showToast('Datos restaurados al estado inicial');
    }
  } else if (action === 'complete-sos-pause') {
    state.recovery.pausesCompleted = (state.recovery.pausesCompleted || 0) + 1;
    saveState(state);
    closeModal();
    render();
    showToast('Impulso superado · Sigues firme');
  } else if (action === 'go-ally-settings') {
    closeModal();
    activeTab = 'ajustes';
    render();
  }
});

// Register Service Worker for iPhone PWA offline support
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// Handle 1-tap private Gmail sync link (#connect=base64)
if (window.location.hash && window.location.hash.startsWith('#connect=')) {
  try {
    const raw = window.location.hash.slice('#connect='.length);
    const decoded = JSON.parse(atob(decodeURIComponent(raw)));
    if (decoded && decoded.u && decoded.t) {
      state.sync.appsScriptUrl = decoded.u;
      state.sync.secretToken = decoded.t;
      if (!state.sync.balanceAnchorIso) {
        state.sync.balanceAnchorIso = new Date().toISOString();
      }
      saveState(state);
      history.replaceState(null, '', window.location.pathname + window.location.search);
      showToast('Gmail conectado automáticamente');
    }
  } catch {}
}

// Handle iOS Home Screen Shortcut actions (?action=add or ?action=sos)
const params = new URLSearchParams(window.location.search);
render();
if (params.get('action') === 'add') {
  openModal(renderQuickAddModal(), bindQuickAddForm);
} else if (params.get('action') === 'sos') {
  openModal(renderSOSModal(state), startBreathing);
}

// Auto-sync silently on open if Gmail Web App URL is configured
if (state.sync.appsScriptUrl && state.sync.autoSyncOnOpen) {
  runGmailSync(true);
}
