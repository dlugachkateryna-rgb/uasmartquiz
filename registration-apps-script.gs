/**
 * UA Smart Quiz — прийом реєстрацій зі сторінки register.html у Google Таблицю.
 *
 * Як встановити (один раз):
 * 1. Створіть нову Google Таблицю на акаунті dlugachkateryna (напр. "UA Smart Quiz — реєстрації").
 * 2. Розширення → Apps Script. Видаліть усе, вставте цей код, збережіть.
 * 3. Розгорнути → Нове розгортання → тип «Веб-додаток».
 *    Виконувати як: Я.  Доступ: Усі (Anyone).  → Розгорнути → дозволити доступ.
 * 4. Скопіюйте URL веб-додатку (закінчується на /exec) і вставте його в register.html
 *    у рядок  const SCRIPT_URL = "";
 *
 * Таблиця сама створить два аркуші: «Команди» і «Шукають команду».
 */

const SHEETS = {
  team: {
    name: 'Команди',
    cols: [
      ['Дата', null],
      ['Назва команди', 'team_name'],
      ['Капітан', 'captain'],
      ['Контакт капітана', 'contact'],
      ['Кількість гравців', 'players'],
      ['Звідки дізналися', 'source'],
      ['Очікування', 'expectations'],
    ],
  },
  solo: {
    name: 'Шукають команду',
    cols: [
      ['Дата', null],
      ["Ім'я та прізвище", 'name'],
      ['Мейл', 'email'],
      ['Телефон', 'phone'],
      ['Очікування', 'expectations'],
      ['Звідки дізналися', 'source'],
    ],
  },
};

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const p = (e && e.parameter) || {};
    const cfg = SHEETS[p.type];
    if (!cfg) return out({ ok: false, error: 'unknown type' });

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sh = ss.getSheetByName(cfg.name);
    if (!sh) {
      sh = ss.insertSheet(cfg.name);
      sh.appendRow(cfg.cols.map(c => c[0]));
      sh.getRange(1, 1, 1, cfg.cols.length).setFontWeight('bold').setBackground('#ffd100');
      sh.setFrozenRows(1);
    }
    const row = cfg.cols.map(([, key]) =>
      key ? clean(p[key]) : new Date()
    );
    sh.appendRow(row);
    return out({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  return out({ ok: true, msg: 'UA Smart Quiz registration endpoint' });
}

// Захист від формул у клітинках і надто довгого тексту
function clean(v) {
  let s = String(v == null ? '' : v).slice(0, 2000);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
