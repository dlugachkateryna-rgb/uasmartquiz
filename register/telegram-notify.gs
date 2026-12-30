/**
 * UA Smart Quiz — таблиця реєстрацій по квізах + сповіщення в Telegram.
 * Працює в Apps Script таблиці «UA Smart Quiz — реєстрації на квіз».
 *
 * Як це влаштовано:
 * • Форми записують заявки у вкладки «Команди» і «Шукають команду» (сирі дані, їх не чіпаємо).
 * • Вкладка «Квізи» — список квізів (назва, дата, час, місце). Новий квіз = новий рядок.
 *   Кожна заявка автоматично належить найближчому квізу, дата якого ще не минула на момент реєстрації.
 * • Вкладка «Реєстрації» — гарна зведена таблиця: найновіший квіз зверху, старіші нижче,
 *   у кожному квізі — команди і ті, хто шукає команду.
 * • На кожну нову заявку бот пише в Telegram усі дані + посилання на таблицю.
 *
 * Налаштування Telegram (один раз):
 * 1. ⚙️ Налаштування проєкту → Властивості скрипта → TELEGRAM_TOKEN = токен від @BotFather.
 * 2. Напишіть боту /start (або додайте бота в групу і напишіть там /start@ім'я_бота).
 * 3. Запустіть функцію connectTelegram — бот напише «✅ Готово!».
 */
const PROPS = PropertiesService.getScriptProperties();
const RAW_TEAMS = 'Команди', RAW_SOLO = 'Шукають команду', SUMMARY = 'Реєстрації', QUIZZES = 'Квізи';
const TZ = 'Asia/Jerusalem';
const REGISTER_URL = 'https://uasmartquiz.com/register/';

/* ---------- меню і автооновлення ---------- */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('🦆 UA Smart Quiz')
    .addItem('Оновити таблицю реєстрацій', 'rebuildSummary')
    .addItem('Надіслати тестове сповіщення', 'testMessage')
    .addToUi();
}
function onEdit(e) { if (e && e.range && e.range.getSheet().getName() === QUIZZES) rebuildSummary(); }

/* ---------- квізи ---------- */
function ensureQuizzes() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(QUIZZES);
  if (!sh) {
    sh = ss.insertSheet(QUIZZES);
    sh.getRange(1, 1, 1, 4).setValues([['Назва квізу', 'Дата', 'Час', 'Місце']]).setFontWeight('bold').setBackground('#ffd100');
    sh.getRange(2, 1, 1, 4).setValues([['🎄 Новорічний квіз', new Date(2026, 11, 29), '19:00', 'SHO?, Carlebach 3, Tel Aviv']]);
    sh.getRange('B:B').setNumberFormat('dd.MM.yyyy');
    sh.getRange('C:C').setNumberFormat('@');
    sh.setColumnWidth(1, 260); sh.setColumnWidth(2, 110); sh.setColumnWidth(3, 80); sh.setColumnWidth(4, 260);
    sh.setFrozenRows(1);
    sh.getRange(4, 1).setValue('Новий квіз — додайте новим рядком (назва, дата, час, місце). Заявки самі розподіляться за датами.').setFontColor('#888888').setFontStyle('italic');
  }
  return sh;
}
function getQuizzes() {
  const rows = ensureQuizzes().getDataRange().getValues().slice(1);
  return rows.filter(r => r[0] && r[1] instanceof Date)
    .map(r => ({ name: String(r[0]).trim(), date: r[1], time: r[2] instanceof Date ? Utilities.formatDate(r[2], TZ, 'HH:mm') : String(r[2] || '').trim(), place: String(r[3] || '').trim() }))
    .sort((a, b) => a.date - b.date);
}
function quizKey(q) { return q ? q.name + '|' + q.date.getTime() : 'none'; }
function quizFor(ts, quizzes) { // найближчий квіз, який ще не минув на момент реєстрації
  if (!(ts instanceof Date)) return null;
  for (const q of quizzes) { const end = new Date(q.date); end.setHours(23, 59, 59); if (end >= ts) return q; }
  return null;
}
function quizTitle(q) {
  if (!q) return '❔ Заявки без квізу — додайте квіз у вкладку «Квізи»';
  return [q.name, Utilities.formatDate(q.date, TZ, 'dd.MM.yyyy'), q.time, q.place].filter(Boolean).join(' · ');
}

/* ---------- підрахунок людей ---------- */
function playersOf(headers, row) { // скільки людей у команді (з поля «Кількість гравців»)
  const i = headers.findIndex(h => /гравц/i.test(String(h)));
  const v = String(i >= 0 ? row[i] : '').trim();
  if (/менше/i.test(v)) return { n: 3, approx: true };
  if (/більше/i.test(v)) return { n: (parseInt(v.replace(/\D/g, ''), 10) || 10) + 1, approx: true };
  const n = parseInt(v.replace(/\D/g, ''), 10);
  return n ? { n, approx: false } : { n: 0, approx: true };
}
function quizStats(q, quizzes) {
  const t = readRaw(RAW_TEAMS), s = readRaw(RAW_SOLO), k = quizKey(q);
  const teams = t.rows.filter(r => quizKey(quizFor(r[0], quizzes)) === k);
  const solo = s.rows.filter(r => quizKey(quizFor(r[0], quizzes)) === k);
  let people = solo.length, approx = false;
  teams.forEach(r => { const p = playersOf(t.headers, r); people += p.n; approx = approx || p.approx; });
  return { teams: teams.length, solo: solo.length, people, approx, list: teams.map(r => ({ name: String(r[1] || '').trim(), n: playersOf(t.headers, r) })) };
}

/* ---------- зведена таблиця ---------- */
function readRaw(name) {
  const sh = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sh || sh.getLastRow() < 1) return { headers: [], rows: [] };
  const v = sh.getDataRange().getValues();
  return { headers: v[0], rows: v.slice(1).filter(r => r.some(c => c !== '' && c !== null)) };
}
function rebuildSummary() {
  const ss = SpreadsheetApp.getActive();
  const quizzes = getQuizzes();
  const teams = readRaw(RAW_TEAMS), solo = readRaw(RAW_SOLO);
  const groups = {};
  const add = (kind, r) => { const q = quizFor(r[0], quizzes), k = quizKey(q); (groups[k] = groups[k] || { q, teams: [], solo: [] })[kind].push(r); };
  teams.rows.forEach(r => add('teams', r)); solo.rows.forEach(r => add('solo', r));
  quizzes.forEach(q => { const k = quizKey(q); groups[k] = groups[k] || { q, teams: [], solo: [] }; });
  Object.values(groups).forEach(g => { const t = r => r[0] instanceof Date ? r[0].getTime() : 0; g.teams.sort((a, b) => t(a) - t(b)); g.solo.sort((a, b) => t(a) - t(b)); });
  const order = Object.values(groups).sort((a, b) => (b.q ? b.q.date : Infinity) - (a.q ? a.q.date : Infinity));

  const W = Math.max(2, teams.headers.length, solo.headers.length);
  const pad = r => { const a = r.slice(0, W); while (a.length < W) a.push(''); return a; };
  const fmt = c => c instanceof Date ? Utilities.formatDate(c, TZ, 'dd.MM.yyyy HH:mm') : c;
  const values = [], styles = [];
  const push = (row, style) => { values.push(pad(row.map(fmt))); styles.push(style); };
  order.forEach((g, i) => {
    push([quizTitle(g.q)], 'title');
    const ppl = g.teams.reduce((a, r) => a + playersOf(teams.headers, r).n, 0) + g.solo.length;
    push([`👥 Команди — ${g.teams.length} · разом людей ≈ ${ppl}`], 'sub');
    if (g.teams.length) { push(teams.headers, 'head'); g.teams.forEach(r => push(r, 'row')); } else push(['Поки немає заявок'], 'empty');
    push([`🙋 Шукають команду — ${g.solo.length}`], 'sub');
    if (g.solo.length) { push(solo.headers, 'head'); g.solo.forEach(r => push(r, 'row')); } else push(['Поки немає заявок'], 'empty');
    if (i < order.length - 1) push([''], 'gap');
  });

  let sh = ss.getSheetByName(SUMMARY);
  if (!sh) { sh = ss.insertSheet(SUMMARY, 0); }
  sh.clear(); sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).breakApart();
  if (!values.length) return sh;
  if (sh.getMaxColumns() < W) sh.insertColumnsAfter(sh.getMaxColumns(), W - sh.getMaxColumns());
  sh.getRange(1, 1, values.length, W).setNumberFormat('@').setValues(values.map(r => r.map(c => c === '' || c == null ? '' : String(c)))).setVerticalAlignment('middle').setWrap(true).setFontFamily('Arial').setFontSize(10);
  styles.forEach((st, i) => {
    const r = sh.getRange(i + 1, 1, 1, W);
    if (st === 'title') { r.merge().setBackground('#2a1650').setFontColor('#ffffff').setFontWeight('bold').setFontSize(13); sh.setRowHeight(i + 1, 34); }
    else if (st === 'sub') { r.merge().setBackground('#ffd100').setFontColor('#1b1424').setFontWeight('bold'); }
    else if (st === 'head') { r.setBackground('#ece4ff').setFontWeight('bold').setFontColor('#3b2a6e'); }
    else if (st === 'empty') { r.merge().setFontStyle('italic').setFontColor('#999999'); }
    else if (st === 'row') { r.setBorder(null, null, true, null, null, null, '#e6e0f2', SpreadsheetApp.BorderStyle.SOLID); }
  });
  for (let c = 1; c <= W; c++) sh.setColumnWidth(c, c === 1 ? 140 : 190);
  sh.setFrozenRows(0);
  if (sh.getIndex() !== 1) { ss.setActiveSheet(sh); ss.moveActiveSheet(1); }
  return sh;
}

/* ---------- Telegram ---------- */
function onFormSubmitTg(e) {
  if (!e || !e.range) return;
  // спершу читаємо саму заявку (до перебудови таблиці)
  const sheet = e.range.getSheet(), sheetName = sheet.getName();
  if (sheetName !== RAW_TEAMS && sheetName !== RAW_SOLO) return;
  const isTeam = sheetName === RAW_TEAMS;
  const lastCol = sheet.getLastColumn();
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  const row = sheet.getRange(e.range.getRow(), 1, 1, lastCol).getValues()[0];
  let sheetSummary;
  try { sheetSummary = rebuildSummary(); } catch (err) { console.error(err); }
  const token = PROPS.getProperty('TELEGRAM_TOKEN');
  const chats = (PROPS.getProperty('TELEGRAM_CHAT_ID') || '').split(',').filter(Boolean);
  if (!token || !chats.length) return;
  const quizzes = getQuizzes(), q = quizFor(row[0], quizzes);

  const lines = [isTeam ? '🦆 <b>Нова команда на квіз!</b>' : '🙋 <b>Новий гравець шукає команду!</b>', '🗓 ' + esc(quizTitle(q)), ''];
  headers.forEach((h, i) => {
    if (i === 0) return; // позначка часу
    const v = String(row[i] == null ? '' : row[i]).trim();
    if (!v) return;
    const nick = /telegram/i.test(String(h)) ? v.replace(/^https?:\/\/(t\.me|telegram\.me)\//i, '').replace(/^@/, '').split(/[\s/?]/)[0] : '';
    lines.push('<b>' + esc(h) + ':</b> ' + (nick && /^[A-Za-z0-9_]{4,32}$/.test(nick) ? '<a href="https://t.me/' + nick + '">@' + esc(nick) + '</a>' : esc(v)));
  });
  const st = quizStats(q, quizzes);
  lines.push('', '📊 <b>Зараз на цей квіз:</b>',
    `👥 Людей: ${st.approx ? '≈ ' : ''}${st.people}`,
    `🏆 Команд: ${st.teams}`,
    ...st.list.map((x, i) => `   ${i + 1}. ${esc(x.name)} — ${x.n.approx && x.n.n ? '≈ ' : ''}${x.n.n || '?'} ос.`),
    `🙋 Одинаків без команди: ${st.solo}`);
  const ss = SpreadsheetApp.getActive();
  const url = ss.getUrl() + (sheetSummary ? '#gid=' + sheetSummary.getSheetId() : '');
  lines.push(`🔗 <a href="${url}">Таблиця реєстрацій</a>`);
  lines.push('📝 <a href="' + REGISTER_URL + '">Сторінка реєстрації</a>');
  chats.forEach(chat => send(token, chat, lines.join('\n')));
}

function connectTelegram() {
  const token = PROPS.getProperty('TELEGRAM_TOKEN');
  if (!token) throw new Error('Спершу додайте TELEGRAM_TOKEN у властивості скрипта (⚙️ Налаштування проєкту).');
  const r = JSON.parse(UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/getUpdates').getContentText());
  const upd = (r.result || []).filter(u => (u.message || u.my_chat_member)).pop();
  const chatObj = upd && ((upd.message && upd.message.chat) || (upd.my_chat_member && upd.my_chat_member.chat));
  if (!chatObj) throw new Error('Напишіть боту в Telegram /start (або в групі /start@ім\'я_бота) і запустіть connectTelegram ще раз.');
  const chat = String(chatObj.id);
  const list = (PROPS.getProperty('TELEGRAM_CHAT_ID') || '').split(',').filter(Boolean);
  if (list.indexOf(chat) < 0) list.push(chat);
  PROPS.setProperty('TELEGRAM_CHAT_ID', list.join(','));
  installTrigger();
  rebuildSummary();
  send(token, chat, '✅ Готово! Сюди приходитимуть нові реєстрації на квізи UA Smart Quiz.\n🔗 <a href="' + SpreadsheetApp.getActive().getUrl() + '">Таблиця реєстрацій</a>');
}
function installTrigger() {
  ScriptApp.getProjectTriggers().forEach(t => { if (t.getHandlerFunction() === 'onFormSubmitTg') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('onFormSubmitTg').forSpreadsheet(SpreadsheetApp.getActive()).onFormSubmit().create();
}
function testMessage() {
  const token = PROPS.getProperty('TELEGRAM_TOKEN');
  (PROPS.getProperty('TELEGRAM_CHAT_ID') || '').split(',').filter(Boolean)
    .forEach(chat => send(token, chat, '🔔 Тест: сповіщення працюють!\n🔗 <a href="' + SpreadsheetApp.getActive().getUrl() + '">Таблиця реєстрацій</a>'));
}
function send(token, chat, text) {
  UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
    method: 'post', muteHttpExceptions: true,
    payload: { chat_id: chat, text: text, parse_mode: 'HTML', disable_web_page_preview: 'true' }
  });
}
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }


/* ---------- Ідеї ігор з сайту → Telegram (веб-додаток, без запису в таблицю) ---------- */
function doPost(e) {
  const p = (e && e.parameter) || {};
  const out = ContentService.createTextOutput('ok');
  if (p.kind === 'order' || p.kind === 'sponsor') return handleLead(p, out);
  if (p.kind === 'kbpin') return handleKbPin(p, out);
  if (p.kind !== 'idea') return out;
  const text = String(p.text || '').trim().slice(0, 700);
  if (text.length < 3) return out;
  const cache = CacheService.getScriptCache(); // захист від спаму: не більше 30 ідей на годину
  const n = Number(cache.get('ideas') || 0); if (n >= 30) return out; cache.put('ideas', String(n + 1), 3600);
  const token = PROPS.getProperty('TELEGRAM_TOKEN');
  const chats = (PROPS.getProperty('TELEGRAM_CHAT_ID') || '').split(',').filter(Boolean);
  if (!token || !chats.length) return out;
  const who = String(p.name || '').trim().slice(0, 40), from = String(p.from || '').trim().slice(0, 60);
  const lines = ['💡 <b>Ідея для нової гри!</b>', '', esc(text), ''];
  if (who) lines.push('👤 Нік: ' + esc(who));
  if (from) lines.push('📍 Звідки: ' + esc(from));
  chats.forEach(chat => send(token, chat, lines.join('\n')));
  return out;
}

/** Заявки з сайту: «Замовити квіз» і «Стати спонсором» → у Telegram (у таблицю нічого не пишемо) */
function handleLead(p, out) {
  const cache = CacheService.getScriptCache();
  const n = Number(cache.get('leads') || 0); if (n >= 30) return out; cache.put('leads', String(n + 1), 3600);
  const token = PROPS.getProperty('TELEGRAM_TOKEN');
  const chats = (PROPS.getProperty('TELEGRAM_CHAT_ID') || '').split(',').filter(Boolean);
  if (!token || !chats.length) return out;
  let f = {};
  try { f = JSON.parse(p.fields || '{}'); } catch (_) {}
  const lines = [p.kind === 'order'
    ? '📩 <b>Нова заявка! Людина хоче поговорити з нами і замовити квіз</b>'
    : '🤝 <b>Нова заявка від спонсора!</b>', ''];
  Object.keys(f).slice(0, 15).forEach(k => {
    if (k.charAt(0) === '_') return;
    const v = String(f[k] == null ? '' : f[k]).trim().slice(0, 600);
    if (v) lines.push('<b>' + esc(String(k).slice(0, 40)) + ':</b> ' + esc(v));
  });
  const lang = { uk: '🇺🇦 українська', en: '🇬🇧 англійська', he: '🇮🇱 іврит' }[p.lang] || '';
  if (lang) lines.push('', '🌐 Сторінка: ' + lang);
  chats.forEach(chat => send(token, chat, lines.join('\n')));
  return out;
}

/** Квіз-бух: надіслати людині її PIN на її ж пошту. PIN беремо з бази за секретом (KB_SECRET у властивостях скрипта),
 *  тож лист може піти лише на пошту зі списку доступу і лише з її PIN. Не частіше ніж раз на 2 хвилини на пошту. */
function handleKbPin(p, out) {
  const email = String(p.email || '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return out;
  const cache = CacheService.getScriptCache(), key = 'kbpin_' + email;
  if (cache.get(key)) return out; cache.put(key, '1', 120);
  const secret = PROPS.getProperty('KB_SECRET'); if (!secret) return out;
  const r = UrlFetchApp.fetch('https://wfpiihtcifwghdkulmpo.supabase.co/rest/v1/rpc/kb_pin_mail', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { apikey: 'sb_publishable_InkUmBbdgnffZvsZylqG5A_QInzRHrp', Authorization: 'Bearer sb_publishable_InkUmBbdgnffZvsZylqG5A_QInzRHrp' },
    payload: JSON.stringify({ p_secret: secret, p_email: email })
  });
  let d; try { d = JSON.parse(r.getContentText()); } catch (_) { return out; }
  if (!d || !d.ok) return out;
  MailApp.sendEmail({
    to: d.email, name: 'Квіз-бух UA Smart Quiz', subject: 'Твій PIN для Квіз-буху',
    htmlBody: '<p>Привіт, ' + esc(d.name) + '!</p><p>Твій PIN для входу в Квіз-бух: <b style="font-size:22px;letter-spacing:4px">' + esc(d.pin) +
      '</b></p><p>Вхід: <a href="https://uasmartquiz.com/kviz-buh/">uasmartquiz.com/kviz-buh</a> — пошта + цей PIN.</p><p style="color:#888">Якщо ти не просив(ла) цей лист — просто ігноруй його.</p>'
  });
  return out;
}
