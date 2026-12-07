/**
 * MyfinanceSOS — Persistencia local y sincronización con Google Apps Script (Gmail + Sheets)
 */

import { STORAGE_KEY, createInitialState, detectRiskText } from './data.js';

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw);
    const base = createInitialState();
    const mergedProfile = { ...base.profile, ...(parsed.profile || {}) };
    // Smooth one-time migration to Dimensional Obsidian dark default (preserves all user data)
    if (!parsed.profile?.designVersion || parsed.profile.designVersion < 2) {
      mergedProfile.theme = 'dark';
      mergedProfile.designVersion = 2;
      if (mergedProfile.modeLabel === 'Sin clases (Modo Ahorro)') {
        mergedProfile.modeLabel = 'Sin clases · Modo Ahorro';
      }
    }
    return {
      ...base,
      ...parsed,
      profile: mergedProfile,
      recovery: { ...base.recovery, ...(parsed.recovery || {}) },
      sync: { ...base.sync, ...(parsed.sync || {}) },
      debts: Array.isArray(parsed.debts) && parsed.debts.length ? parsed.debts : base.debts,
      subscriptions: Array.isArray(parsed.subscriptions) ? parsed.subscriptions : base.subscriptions,
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      dismissedHabits: Array.isArray(parsed.dismissedHabits) ? parsed.dismissedHabits : [],
    };
  } catch {
    return createInitialState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('Error guardando estado:', err);
  }
}

/**
 * Sincroniza transacciones nuevas desde el Web App de Google Apps Script
 * (lee correos parseados de BCP / iO / Yape / BBVA en arredondosebs@gmail.com)
 */
export async function pullFromGmailSync(state) {
  const url = (state.sync.appsScriptUrl || '').trim();
  const token = (state.sync.secretToken || '').trim();

  if (!url) {
    return { ok: false, reason: 'not_configured', added: 0, riskAlerts: [] };
  }

  const sep = url.includes('?') ? '&' : '?';
  const endpoint = `${url}${sep}action=list&token=${encodeURIComponent(token)}`;

  const res = await fetch(endpoint, { method: 'GET', credentials: 'omit' });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const payload = await res.json();
  if (!payload || payload.ok === false) {
    throw new Error(payload?.error || 'Respuesta inválida del script');
  }

  const remoteItems = Array.isArray(payload.transactions) ? payload.transactions : [];
  const existingIds = new Set(state.transactions.map((t) => t.externalId || t.id));

  let added = 0;
  const riskAlerts = [];

  for (const item of remoteItems) {
    const extId = item.externalId || item.id;
    if (!extId || existingIds.has(extId)) continue;

    const amount = Math.abs(Number(item.amount) || 0);
    if (amount <= 0) continue;

    const isRisk = Boolean(item.isRisk) || detectRiskText(`${item.merchant || ''} ${item.note || ''}`);
    const tx = {
      id: `gmail_${extId}`,
      externalId: extId,
      type: item.type === 'income' ? 'income' : 'expense',
      amount: +amount.toFixed(2),
      merchant: item.merchant || 'Consumo bancario',
      category: isRisk ? 'riesgo' : (item.category || 'personal'),
      account: item.account || 'bcp_yape',
      date: (item.date || new Date().toISOString()).slice(0, 10),
      source: 'gmail',
      note: item.note || 'Importado automáticamente desde Gmail',
      isRisk,
      createdAt: item.createdAt || new Date().toISOString(),
    };

    state.transactions.unshift(tx);
    existingIds.add(extId);
    added++;

    // Only adjust live balance for transactions AFTER the user's starting checkpoint
    // (older imported history still feeds charts & Habit Learning without distorting today's S/ 94.00)
    const baselineTs = state.sync.balanceAnchorIso || state.createdAt || '2026-12-07T16:20:00.000Z';
    const isAfterBaseline = (tx.createdAt || '') > baselineTs;

    if (isAfterBaseline) {
      if (tx.type === 'income') {
        state.profile.cashBalance = +(state.profile.cashBalance + tx.amount).toFixed(2);
      } else if (tx.account === 'tarjeta_io') {
        const io = state.debts.find((d) => d.id === 'tarjeta_io');
        if (io) io.balance = +(io.balance + tx.amount).toFixed(2);
      } else {
        state.profile.cashBalance = +(state.profile.cashBalance - tx.amount).toFixed(2);
      }
    }

    if (isRisk) {
      riskAlerts.push(tx);
    }
  }

  state.transactions.sort((a, b) => (b.date + (b.createdAt || '')).localeCompare(a.date + (a.createdAt || '')));
  state.sync.lastSyncAt = new Date().toISOString();
  state.sync.lastSyncStatus = 'ok';
  state.sync.lastSyncCount = added;
  saveState(state);

  return { ok: true, added, riskAlerts };
}

/**
 * Envía una transacción manual al Google Sheet (best-effort, no bloquea modo offline)
 */
export async function pushTransactionToCloud(state, tx) {
  const url = (state.sync.appsScriptUrl || '').trim();
  const token = (state.sync.secretToken || '').trim();
  if (!url) return false;

  try {
    await fetch(url, {
      method: 'POST',
      mode: 'no-cors',
      credentials: 'omit',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'add',
        token,
        transaction: tx,
      }),
    });
    return true;
  } catch {
    return false;
  }
}

export function exportBackupJSON(state) {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `MyfinanceSOS-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
