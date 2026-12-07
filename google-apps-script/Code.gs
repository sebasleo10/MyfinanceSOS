/**
 * ============================================================================
 * MyfinanceSOS — Google Apps Script (Sincronización Automática de Gmail)
 * Cuenta asociada: Tu Gmail afiliado a BCP / BBVA
 * Bancos soportados: BCP, Yape, Tarjeta iO (BCP) y BBVA Perú
 * ============================================================================
 *
 * CÓMO INSTALAR EN 3 MINUTOS (100% GRATIS, SIN CONTRASEÑAS BANCARIAS):
 * 1. Entra a https://script.google.com con tu cuenta de Gmail afiliada a BCP/BBVA
 * 2. Clic en "Nuevo proyecto" y ponle nombre: MyfinanceSOS
 * 3. Borra todo lo que haya y pega este archivo completo.
 * 4. Cambia SECRET_TOKEN abajo por una clave privada tuya (ej. "sebas2026sos").
 * 5. En la barra superior elige la función "setupInitial" y dale a "Ejecutar"
 *    (te pedirá permiso para leer Gmail y crear tu hoja en Google Drive — acéptalo).
 * 6. Clic en "Implementar" -> "Nueva implementación" -> Tipo: "Aplicación web"
 *    - Ejecutar como: "Yo"
 *    - Quién tiene acceso: "Cualquier persona" (protegido por tu SECRET_TOKEN)
 * 7. Copia la URL terminada en /exec y pégala en MyfinanceSOS -> Ajustes -> Gmail.
 *
 * NOTA SOBRE SPAM:
 * Este script usa "in:anywhere", así que incluso si antes marcaste BCP/BBVA como
 * Spam, igual los encuentra, los saca de Spam, los archiva en la etiqueta
 * "Gastos-Auto" (sin ensuciar tu bandeja) y los registra automáticamente.
 */

const CONFIG = {
  SECRET_TOKEN: 'CAMBIA_ESTA_CLAVE_SECRETA',
  SHEET_NAME: 'MyfinanceSOS_Transacciones',
  ARCHIVE_LABEL: 'Gastos-Auto',
  PROCESSED_LABEL: 'MyfinanceSOS-Procesado',
  USD_TO_PEN: 3.78,
  LOOKBACK_DAYS: 14,
};

const RISK_KEYWORDS = [
  'betsson', 'inkabet', 'doradobet', 'betano', 'te apuesto', 'intralot',
  'stake', '1xbet', 'meridianbet', 'solbet', 'betsafe', 'caliente',
  'apuesta', 'apuestas', 'casino', 'poker', 'ruleta', 'tragamonedas',
  'atlantic city', 'rushbet', 'coolbet', 'bet365', 'novibet',
];

/**
 * Ejecuta esta función UNA SOLA VEZ para crear tu Google Sheet, etiquetas
 * y activar el disparador automático cada 5 minutos.
 */
function setupInitial() {
  getOrCreateSheet_();
  getOrCreateLabel_(CONFIG.ARCHIVE_LABEL);
  getOrCreateLabel_(CONFIG.PROCESSED_LABEL);

  // Evitar duplicar triggers
  const triggers = ScriptApp.getProjectTriggers();
  const exists = triggers.some((t) => t.getHandlerFunction() === 'scanBankEmails');
  if (!exists) {
    ScriptApp.newTrigger('scanBankEmails').timeBased().everyMinutes(5).create();
  }

  // Hacer primer escaneo inmediato
  const count = scanBankEmails();
  Logger.log('Configuración lista. Transacciones detectadas inicialmente: ' + count);
}

/**
 * Escanea correos de BCP, Tarjeta iO, Yape y BBVA (incluyendo Spam si quedaron ahí)
 */
function scanBankEmails() {
  const sheet = getOrCreateSheet_();
  const archiveLabel = getOrCreateLabel_(CONFIG.ARCHIVE_LABEL);
  const processedLabel = getOrCreateLabel_(CONFIG.PROCESSED_LABEL);

  const query =
    'in:anywhere -label:' + CONFIG.PROCESSED_LABEL +
    ' newer_than:' + CONFIG.LOOKBACK_DAYS + 'd' +
    ' (from:bcp.com.pe OR from:notificacionesbcp.com.pe OR from:bbva.pe OR from:bbva.com OR from:io.pe OR from:yape.com.pe' +
    ' OR subject:("constancia de consumo" OR "compra con tu tarjeta" OR "consumo con tu tarjeta" OR "yape" OR "transferencia" OR "operación exitosa" OR "consumo aprobado"))';

  const threads = GmailApp.search(query, 0, 40);
  const existingIds = getExistingExternalIds_(sheet);
  let added = 0;

  for (let i = 0; i < threads.length; i++) {
    const thread = threads[i];
    const messages = thread.getMessages();
    let threadHadMatch = false;

    for (let j = 0; j < messages.length; j++) {
      const msg = messages[j];
      const msgId = msg.getId();
      if (existingIds[msgId]) continue;

      const parsed = parseBankEmail_(msg);
      if (parsed) {
        sheet.appendRow([
          msgId,
          parsed.date,
          parsed.type,
          parsed.amount,
          parsed.merchant,
          parsed.category,
          parsed.account,
          parsed.note,
          parsed.isRisk ? 'TRUE' : 'FALSE',
          parsed.emailTimestamp || new Date().toISOString(),
        ]);
        existingIds[msgId] = true;
        added++;
        threadHadMatch = true;
      }
    }

    if (threadHadMatch) {
      // Sacar de spam si estaba ahí, etiquetar y archivar para no molestar en Recibidos
      try {
        if (thread.isInSpam()) thread.moveToArchive();
      } catch (e) {}
      thread.addLabel(archiveLabel);
      thread.addLabel(processedLabel);
      thread.moveToArchive();
    }
  }

  return added;
}

/**
 * Parser especializado para notificaciones bancarias de Perú (BCP, Tarjeta iO, Yape, BBVA)
 */
function parseBankEmail_(msg) {
  const from = (msg.getFrom() || '').toLowerCase();
  const subject = msg.getSubject() || '';
  const body = (msg.getPlainBody() || '').replace(/\s+/g, ' ').trim();
  const fullText = (subject + ' ' + body);
  const lower = fullText.toLowerCase();

  // Ignorar correos promocionales, rechazados o códigos OTP
  if (/código de verificación|clave dinámica|token digital|estado de cuenta disponible|promoci[oó]n|descuento|dscto\.?|cashback|sorteo|gana\s+|beneficio|aprovecha|cup[oó]n|🎁|se rechaz[oó]|rechazad[oa]|denegad[oa]|fondos insuficientes|operaci[oó]n fallida|no pudo ser procesada|actualiza tus datos|términos y condiciones/i.test(fullText)) {
    return null;
  }

  // Requerir señal real de transacción completada
  if (!/constancia|consumo|compra aprobada|realizaste un consumo|realizaste una compra|pago de servicio|transferencia|yapeaste|te yape[oó]|plineaste|retiro|abono en cuenta|dep[oó]sito recibido|operaci[oó]n exitosa|pago exitoso/i.test(fullText)) {
    return null;
  }

  // 1. Extraer monto en Soles (o Dólares convertidos a Soles)
  let amount = 0;
  let currencyNote = '';

  const penMatch = fullText.match(/(?:S\/\.?|PEN)\s*([0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)/i);
  const usdMatch = fullText.match(/(?:US\$|\$|USD)\s*([0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)/i);

  if (penMatch) {
    amount = parseFloat(penMatch[1].replace(/,/g, ''));
  } else if (usdMatch) {
    const usd = parseFloat(usdMatch[1].replace(/,/g, ''));
    amount = Math.round(usd * CONFIG.USD_TO_PEN * 100) / 100;
    currencyNote = ' (US$ ' + usd.toFixed(2) + ')';
  }

  if (!amount || isNaN(amount) || amount <= 0) return null;

  // 2. Identificar cuenta / tarjeta
  let account = 'bcp_yape';
  if (from.indexOf('bbva') !== -1 || lower.indexOf('bbva') !== -1) {
    account = 'bbva';
  } else if (from.indexOf('io.pe') !== -1 || /\btarjeta\s+io\b|\bio\s+bcp\b|\bapp\s+io\b/i.test(lower)) {
    account = 'tarjeta_io';
  } else {
    account = 'bcp_yape';
  }

  // 3. Detectar si es ingreso o gasto
  const isIncome = /recibiste|te yapeó|abono en cuenta|depósito recibido|te transfirió|pago de haberes/i.test(lower);
  const type = isIncome ? 'income' : 'expense';

  // 4. Extraer comercio / contraparte / empresa de servicio
  let merchant = '';
  const merchantPatterns = [
    /(?:empresa|servicio|entidad)\s*[:\-]\s*([A-Za-z0-9ÁÉÍÓÚÑáéíóúñ*.\-\/\s]{2,42}?)(?=\s+(?:fecha|hora|monto|importe|c[oó]digo|n[uú]mero|cuenta|tarjeta|operaci|s\/|$))/i,
    /(?:comercio|establecimiento|en el comercio|consumo en)\s*[:\-]?\s*([A-Za-z0-9ÁÉÍÓÚÑáéíóúñ*.\-\/\s]{2,42}?)(?=\s+(?:fecha|hora|monto|importe|tarjeta|cuenta|n[uú]mero|operaci|por\s+s\/|el\s+\d|$))/i,
    /(?:yapeaste a|transferiste a|pagaste a|destino|beneficiario)\s*[:\-]?\s*([A-Za-z0-9ÁÉÍÓÚÑáéíóúñ*.\-\s]{2,40}?)(?=\s+(?:fecha|hora|monto|n[uú]mero|s\/|el\s+\d|$))/i,
    /(?:en)\s+([A-Z0-9][A-Z0-9*.\-\s]{2,34})(?=\s+(?:por|el|con|fecha|s\/))/,
  ];

  for (let k = 0; k < merchantPatterns.length; k++) {
    const m = fullText.match(merchantPatterns[k]);
    if (m && m[1] && m[1].trim().length >= 2) {
      merchant = m[1].trim().replace(/^\*+|\*+$/g, '').replace(/\s+/g, ' ');
      break;
    }
  }
  if (!merchant) {
    merchant = subject.replace(/^ENVIO AUTOMATICO\s*-\s*/i, '').slice(0, 42).trim() || (account === 'bbva' ? 'Operación BBVA' : 'Operación BCP');
  }

  // 5. Detectar riesgo (apuestas/casinos) y autocategorizar
  const checkStr = (merchant + ' ' + subject).toLowerCase();
  const isRisk = RISK_KEYWORDS.some((kw) => checkStr.indexOf(kw) !== -1);
  const category = isRisk ? 'riesgo' : (type === 'income' ? 'ingreso' : guessCategory_(checkStr));

  const dateObj = msg.getDate();
  const isoDate = Utilities.formatDate(dateObj, 'America/Lima', 'yyyy-MM-dd');
  const emailTimestamp = dateObj.toISOString();

  return {
    date: isoDate,
    emailTimestamp: emailTimestamp,
    type: type,
    amount: amount,
    merchant: merchant + currencyNote,
    category: category,
    account: account,
    note: 'Correo ' + (account === 'bbva' ? 'BBVA' : account === 'tarjeta_io' ? 'Tarjeta iO' : 'BCP/Yape') + ': ' + subject.slice(0, 60),
    isRisk: isRisk,
  };
}

function guessCategory_(text) {
  if (/uber|cabify|indrive|didi|metropolitano|corredor|linea 1|peaje|grifo|primax|repsol|petroperu/.test(text)) return 'transporte';
  if (/rappi|pedidosya|tambo|oxxo|mass|plaza vea|metro|wong|vivanda|bembos|kfc|mcdonald|starbucks|cafe|restaur|polleria|chifa|pizza|panaderia|mercado|bodega/.test(text)) return 'comida';
  if (/apple\.com|apple music|google|youtube|spotify|netflix|disney|hbo|amazon prime|chatgpt|openai|icloud/.test(text)) return 'suscripciones';
  if (/cineplanet|cinemark|cine|bar|discoteca|karaoke|teleticket|joinnus/.test(text)) return 'salidas';
  if (/solventa|pago tarjeta|pago prestamo|yape credito/.test(text)) return 'deuda';
  return 'personal';
}

/**
 * Endpoint GET para que tu iPhone (MyfinanceSOS) descargue las transacciones
 */
function doGet(e) {
  const token = (e && e.parameter && e.parameter.token) || '';
  if (CONFIG.SECRET_TOKEN !== 'CAMBIA_ESTA_CLAVE_SECRETA' && token !== CONFIG.SECRET_TOKEN) {
    return jsonResponse_({ ok: false, error: 'Token inválido' });
  }

  // Ejecuta un escaneo rápido al sincronizar desde el iPhone
  try {
    scanBankEmails();
  } catch (err) {}

  const sheet = getOrCreateSheet_();
  const rows = sheet.getDataRange().getValues();
  const transactions = [];

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r[0]) continue;
    transactions.push({
      externalId: String(r[0]),
      date: r[1] instanceof Date ? Utilities.formatDate(r[1], 'America/Lima', 'yyyy-MM-dd') : String(r[1]).slice(0, 10),
      type: String(r[2] || 'expense'),
      amount: Number(r[3]) || 0,
      merchant: String(r[4] || ''),
      category: String(r[5] || 'personal'),
      account: String(r[6] || 'bcp_yape'),
      note: String(r[7] || ''),
      isRisk: String(r[8]).toUpperCase() === 'TRUE',
      createdAt: String(r[9] || ''),
    });
  }

  return jsonResponse_({ ok: true, count: transactions.length, transactions: transactions });
}

/**
 * Endpoint POST para guardar movimientos manuales desde el iPhone en tu Google Sheet
 */
function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents || '{}');
    if (CONFIG.SECRET_TOKEN !== 'CAMBIA_ESTA_CLAVE_SECRETA' && body.token !== CONFIG.SECRET_TOKEN) {
      return jsonResponse_({ ok: false, error: 'Token inválido' });
    }
    const tx = body.transaction;
    if (tx && tx.id) {
      const sheet = getOrCreateSheet_();
      const existing = getExistingExternalIds_(sheet);
      if (!existing[tx.id]) {
        sheet.appendRow([
          tx.id,
          tx.date,
          tx.type,
          tx.amount,
          tx.merchant,
          tx.category,
          tx.account,
          tx.note || 'Registro manual iPhone',
          tx.isRisk ? 'TRUE' : 'FALSE',
          tx.createdAt || new Date().toISOString(),
        ]);
      }
    }
    return jsonResponse_({ ok: true });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}

/**
 * Limpia la hoja y re-escanea los últimos días aplicando los filtros estrictos
 */
function resetSheetAndRescan() {
  const sheet = getOrCreateSheet_();
  const lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.deleteRows(2, lastRow - 1);
  }
  const processedLabel = getOrCreateLabel_(CONFIG.PROCESSED_LABEL);
  const labeled = GmailApp.search('label:' + CONFIG.PROCESSED_LABEL, 0, 100);
  for (let i = 0; i < labeled.length; i++) {
    labeled[i].removeLabel(processedLabel);
  }
  const added = scanBankEmails();
  Logger.log('Re-escaneo limpio completado. Transacciones reales: ' + added);
  return added;
}

function getOrCreateSheet_() {
  const props = PropertiesService.getScriptProperties();
  let ssId = props.getProperty('SPREADSHEET_ID');
  let ss;
  if (ssId) {
    try { ss = SpreadsheetApp.openById(ssId); } catch (e) { ss = null; }
  }
  if (!ss) {
    ss = SpreadsheetApp.create('MyfinanceSOS — Base de Datos');
    props.setProperty('SPREADSHEET_ID', ss.getId());
  }
  let sheet = ss.getSheetByName(CONFIG.SHEET_NAME);
  if (!sheet) {
    sheet = ss.getActiveSheet();
    sheet.setName(CONFIG.SHEET_NAME);
    sheet.appendRow(['externalId', 'date', 'type', 'amount', 'merchant', 'category', 'account', 'note', 'isRisk', 'createdAt']);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function getOrCreateLabel_(name) {
  return GmailApp.getUserLabelByName(name) || GmailApp.createLabel(name);
}

function getExistingExternalIds_(sheet) {
  const map = {};
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return map;
  const vals = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (let i = 0; i < vals.length; i++) {
    if (vals[i][0]) map[String(vals[i][0])] = true;
  }
  return map;
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
