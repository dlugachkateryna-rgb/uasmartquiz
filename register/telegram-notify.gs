/**
 * UA Smart Quiz — сповіщення в Telegram про кожну нову реєстрацію.
 * Працює в Apps Script таблиці «UA Smart Quiz — реєстрації на квіз».
 *
 * Налаштування (один раз):
 * 1. У Telegram відкрийте @BotFather → /newbot → отримайте токен бота.
 * 2. Тут: ⚙️ Налаштування проєкту → Властивості скрипта → додайте
 *    TELEGRAM_TOKEN = <токен від BotFather>.
 * 3. Напишіть своєму боту в Telegram /start.
 * 4. Тут: оберіть функцію connectTelegram і натисніть «Виконати» (дозвольте доступ).
 *    Бот напише «✅ Готово!» — і далі кожна нова заявка приходитиме вам.
 */
const PROPS = PropertiesService.getScriptProperties();

function onFormSubmitTg(e) {
  const token = PROPS.getProperty('TELEGRAM_TOKEN');
  const chats = (PROPS.getProperty('TELEGRAM_CHAT_ID') || '').split(',').filter(Boolean);
  if (!token || !chats.length || !e || !e.range) return;
  const sheet = e.range.getSheet();
  const isTeam = /команд/i.test(sheet.getName()) && !/шука/i.test(sheet.getName());
  const head = isTeam ? '🦆 <b>Нова команда на квіз!</b>' : '🙋 <b>Новий гравець шукає команду!</b>';
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const row = sheet.getRange(e.range.getRow(), 1, 1, sheet.getLastColumn()).getValues()[0];
  const lines = [head, ''];
  headers.forEach((h, i) => {
    const v = String(row[i] == null ? '' : row[i]).trim();
    if (!v || /позначка часу|timestamp/i.test(h)) return;
    lines.push('<b>' + esc(h) + ':</b> ' + esc(v));
  });
  const total = sheet.getLastRow() - 1;
  lines.push('', isTeam ? '📋 Усього команд: ' + total : '📋 Усього заявок: ' + total);
  chats.forEach(chat => send(token, chat, lines.join('\n')));
}

function connectTelegram() {
  const token = PROPS.getProperty('TELEGRAM_TOKEN');
  if (!token) throw new Error('Спершу додайте TELEGRAM_TOKEN у властивості скрипта (⚙️ Налаштування проєкту).');
  const r = JSON.parse(UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/getUpdates').getContentText());
  const upd = (r.result || []).filter(u => u.message && u.message.chat).pop();
  if (!upd) throw new Error('Напишіть своєму боту в Telegram /start і запустіть connectTelegram ще раз.');
  const chat = String(upd.message.chat.id);
  const list = (PROPS.getProperty('TELEGRAM_CHAT_ID') || '').split(',').filter(Boolean);
  if (list.indexOf(chat) < 0) list.push(chat);
  PROPS.setProperty('TELEGRAM_CHAT_ID', list.join(','));
  installTrigger();
  send(token, chat, '✅ Готово! Сюди приходитимуть нові реєстрації на квіз UA Smart Quiz.');
}

function installTrigger() {
  ScriptApp.getProjectTriggers().forEach(t => { if (t.getHandlerFunction() === 'onFormSubmitTg') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('onFormSubmitTg').forSpreadsheet(SpreadsheetApp.getActive()).onFormSubmit().create();
}

function testMessage() {
  const token = PROPS.getProperty('TELEGRAM_TOKEN');
  (PROPS.getProperty('TELEGRAM_CHAT_ID') || '').split(',').filter(Boolean)
    .forEach(chat => send(token, chat, '🔔 Тест: сповіщення працюють!'));
}

function send(token, chat, text) {
  UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
    method: 'post', muteHttpExceptions: true,
    payload: { chat_id: chat, text: text, parse_mode: 'HTML', disable_web_page_preview: 'true' }
  });
}
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
