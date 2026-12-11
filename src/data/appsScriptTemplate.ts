export function generateAppsScriptCode(secretToken: string): string {
  const safeSecret = secretToken.replace(/'/g, "\\'") || 'SHEETFLOW-SECRET-2026';

  return `/**
 * ============================================================================
 * SheetFlow CRM — Google Apps Script Backend & WhatsApp Automation
 * ============================================================================
 * Cara Deploy:
 * 1. Buka Google Sheets -> Ekstensi -> Apps Script
 * 2. Hapus kode default, tempel seluruh skrip ini, lalu Simpan (Ctrl+S)
 * 3. Jalankan fungsi "setupCRMSheets" satu kali untuk membuat semua tab Sheet
 * 4. Klik "Deploy" -> "New deployment" -> Type: "Web app"
 *    - Execute as: Me (Email Anda)
 *    - Who has access: Anyone (Siapa saja)
 * 5. Salin URL Web App (/exec) lalu tempel di menu Apps Script pada SheetFlow CRM
 * 6. Untuk pesan WA terjadwal otomatis: buka menu Triggers (ikon jam) -> Add Trigger:
 *    - Function: processScheduledWATrigger
 *    - Event source: Time-driven -> Minutes timer -> Every 5 minutes
 * ============================================================================
 */

const CONFIG = {
  SECRET_TOKEN: '${safeSecret}',
  // Isi Token Fonnte / Wablas Anda di Script Properties atau langsung di sini
  WA_PROVIDER: 'fonnte', // 'fonnte' | 'wablas'
  WA_TOKEN: PropertiesService.getScriptProperties().getProperty('WA_TOKEN') || '',
};

const SHEETS = {
  LEADS: 'Leads',
  PRODUCTS: 'Products',
  RULES: 'AutoReplyRules',
  SCHEDULED: 'ScheduledWA',
  LOGS: 'WALogs',
  SUMMARY: 'SalesSummary',
};

/**
 * Jalankan fungsi ini 1x dari editor Apps Script untuk menyiapkan struktur tabel.
 */
function setupCRMSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  ensureSheet_(ss, SHEETS.LEADS, [
    'id', 'name', 'company', 'phone', 'email', 'product',
    'dealValue', 'stage', 'source', 'notes',
    'createdAt', 'updatedAt', 'lastContactedAt'
  ]);

  ensureSheet_(ss, SHEETS.PRODUCTS, [
    'id', 'name', 'category', 'price', 'description', 'active', 'updatedAt'
  ]);

  ensureSheet_(ss, SHEETS.RULES, [
    'id', 'name', 'triggerType', 'keywords', 'matchMode',
    'targetStage', 'template', 'delaySeconds', 'active', 'hitCount'
  ]);

  ensureSheet_(ss, SHEETS.SCHEDULED, [
    'id', 'leadId', 'leadName', 'phone', 'message',
    'scheduledAt', 'status', 'sourceLabel', 'sentAt', 'errorNote'
  ]);

  ensureSheet_(ss, SHEETS.LOGS, [
    'id', 'leadId', 'leadName', 'phone', 'direction',
    'message', 'triggerLabel', 'status', 'timestamp'
  ]);

  const summary = ensureSheet_(ss, SHEETS.SUMMARY, [
    'Metrik', 'Nilai', 'Terakhir Diperbarui'
  ]);
  if (summary.getLastRow() < 2) {
    summary.getRange(2, 1, 4, 3).setValues([
      ['Total Lead', '=COUNTA(Leads!A2:A)', new Date()],
      ['Total Closing (Won)', '=COUNTIF(Leads!H2:H,"Closing")', new Date()],
      ['Total Omzet Closing', '=SUMIF(Leads!H2:H,"Closing",Leads!G2:G)', new Date()],
      ['Antrean WA Terjadwal', '=COUNTIF(ScheduledWA!G2:G,"Terjadwal")', new Date()],
    ]);
  }
}

function ensureSheet_(ss, name, headers) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.getRange(1, 1, 1, headers.length)
      .setFontWeight('bold')
      .setBackground('#0F766E')
      .setFontColor('#FFFFFF');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function doGet(e) {
  return jsonResponse_({
    ok: true,
    service: 'SheetFlow CRM Apps Script',
    timestamp: new Date().toISOString(),
  });
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents || '{}');
    if (CONFIG.SECRET_TOKEN && body.secret !== CONFIG.SECRET_TOKEN) {
      return jsonResponse_({ ok: false, error: 'Secret token tidak cocok.' });
    }

    const action = body.action;
    const payload = body.payload || {};

    if (action === 'ping') {
      setupCRMSheets();
      return jsonResponse_({
        ok: true,
        spreadsheetName: SpreadsheetApp.getActiveSpreadsheet().getName(),
        timestamp: new Date().toISOString(),
      });
    }

    if (action === 'pullAll') {
      setupCRMSheets();
      return jsonResponse_({
        ok: true,
        leads: readObjects_(SHEETS.LEADS),
        products: readObjects_(SHEETS.PRODUCTS),
        autoReplyRules: readObjects_(SHEETS.RULES),
        scheduledMessages: readObjects_(SHEETS.SCHEDULED),
        waLogs: readObjects_(SHEETS.LOGS),
      });
    }

    if (action === 'pushAll') {
      setupCRMSheets();
      if (Array.isArray(payload.leads)) {
        writeObjects_(SHEETS.LEADS, payload.leads, [
          'id', 'name', 'company', 'phone', 'email', 'product',
          'dealValue', 'stage', 'source', 'notes',
          'createdAt', 'updatedAt', 'lastContactedAt'
        ]);
      }
      if (Array.isArray(payload.products)) {
        writeObjects_(SHEETS.PRODUCTS, payload.products, [
          'id', 'name', 'category', 'price', 'description', 'active', 'updatedAt'
        ]);
      }
      if (Array.isArray(payload.autoReplyRules)) {
        writeObjects_(SHEETS.RULES, payload.autoReplyRules, [
          'id', 'name', 'triggerType', 'keywords', 'matchMode',
          'targetStage', 'template', 'delaySeconds', 'active', 'hitCount'
        ]);
      }
      if (Array.isArray(payload.scheduledMessages)) {
        writeObjects_(SHEETS.SCHEDULED, payload.scheduledMessages, [
          'id', 'leadId', 'leadName', 'phone', 'message',
          'scheduledAt', 'status', 'sourceLabel', 'sentAt', 'errorNote'
        ]);
      }
      if (Array.isArray(payload.waLogs)) {
        writeObjects_(SHEETS.LOGS, payload.waLogs, [
          'id', 'leadId', 'leadName', 'phone', 'direction',
          'message', 'triggerLabel', 'status', 'timestamp'
        ]);
      }
      return jsonResponse_({ ok: true, syncedAt: new Date().toISOString() });
    }

    if (action === 'runScheduledWA') {
      const processed = processScheduledWATrigger();
      return jsonResponse_({ ok: true, processed: processed });
    }

    if (action === 'incomingWA') {
      const replyResult = handleIncomingWhatsApp_(payload.phone, payload.message);
      return jsonResponse_({ ok: true, result: replyResult });
    }

    return jsonResponse_({ ok: false, error: 'Action tidak dikenal: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message });
  }
}

/**
 * Trigger Waktu (Time-Driven): jalankan tiap 5 menit untuk mengirim antrean WA terjadwal.
 */
function processScheduledWATrigger() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEETS.SCHEDULED);
  if (!sheet || sheet.getLastRow() < 2) return 0;

  const rows = sheet.getDataRange().getValues();
  const headers = rows[0];
  const idxStatus = headers.indexOf('status');
  const idxScheduledAt = headers.indexOf('scheduledAt');
  const idxPhone = headers.indexOf('phone');
  const idxMessage = headers.indexOf('message');
  const idxLeadId = headers.indexOf('leadId');
  const idxLeadName = headers.indexOf('leadName');
  const idxSentAt = headers.indexOf('sentAt');
  const idxError = headers.indexOf('errorNote');

  const now = new Date();
  let sentCount = 0;

  for (let i = 1; i < rows.length; i++) {
    const status = rows[i][idxStatus];
    const scheduledTime = new Date(rows[i][idxScheduledAt]);

    if (status === 'Terjadwal' && scheduledTime <= now) {
      const phone = String(rows[i][idxPhone]);
      const message = String(rows[i][idxMessage]);
      const sendRes = sendWhatsAppGateway_(phone, message);

      if (sendRes.ok) {
        sheet.getRange(i + 1, idxStatus + 1).setValue('Terkirim');
        sheet.getRange(i + 1, idxSentAt + 1).setValue(new Date().toISOString());
        appendLog_(rows[i][idxLeadId], rows[i][idxLeadName], phone, 'Keluar', message, 'Jadwal Apps Script', 'Terkirim');
        sentCount++;
      } else {
        sheet.getRange(i + 1, idxStatus + 1).setValue('Gagal');
        sheet.getRange(i + 1, idxError + 1).setValue(sendRes.error || 'Gateway error');
      }
    }
  }
  return sentCount;
}

/**
 * Mencocokkan pesan masuk terhadap sheet AutoReplyRules dan membalas otomatis.
 */
function handleIncomingWhatsApp_(phone, incomingText) {
  const rules = readObjects_(SHEETS.RULES);
  const leads = readObjects_(SHEETS.LEADS);
  const cleanPhone = normalizePhone_(phone);
  const lead = leads.find(function (l) {
    return normalizePhone_(l.phone) === cleanPhone;
  }) || { name: 'Kak', company: '', product: 'Layanan Saya', dealValue: 0 };

  const textLower = String(incomingText || '').toLowerCase();
  const matched = rules.find(function (r) {
    if (String(r.active) !== 'true' && r.active !== true) return false;
    if (r.triggerType !== 'keyword') return false;
    if (r.matchMode === 'all') return true;
    const keys = String(r.keywords || '').split(',').map(function (k) { return k.trim().toLowerCase(); }).filter(Boolean);
    if (r.matchMode === 'exact') {
      return keys.some(function (k) { return textLower === k; });
    }
    return keys.some(function (k) { return textLower.indexOf(k) !== -1; });
  });

  if (!matched) {
    return { replied: false, reason: 'Tidak ada aturan keyword yang cocok' };
  }

  const replyText = String(matched.template || '')
    .replace(/\\{\\{nama\\}\\}/gi, lead.name || 'Bapak/Ibu')
    .replace(/\\{\\{perusahaan\\}\\}/gi, lead.company || '')
    .replace(/\\{\\{produk\\}\\}/gi, lead.product || '');

  const sendRes = sendWhatsAppGateway_(cleanPhone, replyText);
  appendLog_(lead.id || '', lead.name || cleanPhone, cleanPhone, 'Masuk', incomingText, 'Pesan Masuk', 'Diterima');
  appendLog_(lead.id || '', lead.name || cleanPhone, cleanPhone, 'Keluar', replyText, 'Auto-Reply: ' + matched.name, sendRes.ok ? 'Terkirim' : 'Gagal');

  return { replied: sendRes.ok, rule: matched.name, replyText: replyText };
}

function sendWhatsAppGateway_(phone, message) {
  const cleanPhone = normalizePhone_(phone);
  if (!CONFIG.WA_TOKEN) {
    return { ok: true, simulated: true };
  }

  try {
    if (CONFIG.WA_PROVIDER === 'fonnte') {
      const res = UrlFetchApp.fetch('https://api.fonnte.com/send', {
        method: 'post',
        headers: { Authorization: CONFIG.WA_TOKEN },
        payload: { target: cleanPhone, message: message },
        muteHttpExceptions: true,
      });
      const data = JSON.parse(res.getContentText() || '{}');
      return { ok: Boolean(data.status) };
    }
    if (CONFIG.WA_PROVIDER === 'wablas') {
      const res = UrlFetchApp.fetch('https://pati.wablas.com/api/send-message', {
        method: 'post',
        contentType: 'application/json',
        headers: { Authorization: CONFIG.WA_TOKEN },
        payload: JSON.stringify({ phone: cleanPhone, message: message }),
        muteHttpExceptions: true,
      });
      const data = JSON.parse(res.getContentText() || '{}');
      return { ok: Boolean(data.status) };
    }
  } catch (err) {
    return { ok: false, error: err.message };
  }
  return { ok: false, error: 'Provider tidak dikenal' };
}

function appendLog_(leadId, leadName, phone, direction, message, triggerLabel, status) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEETS.LOGS);
  if (!sheet) return;
  sheet.appendRow([
    'log_' + Date.now(),
    leadId || '',
    leadName || '',
    phone || '',
    direction,
    message,
    triggerLabel,
    status,
    new Date().toISOString()
  ]);
}

function readObjects_(sheetName) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() < 2) return [];
  const data = sheet.getDataRange().getValues();
  const headers = data[0];
  return data.slice(1).map(function (row) {
    const obj = {};
    headers.forEach(function (h, idx) {
      obj[h] = row[idx];
    });
    return obj;
  });
}

function writeObjects_(sheetName, items, columns) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(sheetName);
  if (!sheet) return;
  if (sheet.getLastRow() > 1) {
    sheet.getRange(2, 1, sheet.getLastRow() - 1, columns.length).clearContent();
  }
  if (!items.length) return;
  const rows = items.map(function (item) {
    return columns.map(function (col) {
      return item[col] !== undefined && item[col] !== null ? item[col] : '';
    });
  });
  sheet.getRange(2, 1, rows.length, columns.length).setValues(rows);
}

function normalizePhone_(phone) {
  const digits = String(phone || '').replace(/[^\\d]/g, '');
  if (digits.startsWith('0')) return '62' + digits.slice(1);
  return digits;
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
`;
}
