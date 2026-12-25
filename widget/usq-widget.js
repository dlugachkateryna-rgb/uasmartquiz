/* UA Smart Quiz - качка-помічниця (чат і форма Dscope) + розумні підказки.
   Сам чат живе у Dscope; цей файл вирішує, коли, де і з яким текстом його запропонувати.
   Качка з хмаринкою-сповіщенням є завжди й міняє дизайн залежно від сторінки та блоку на екрані.
   Вікно відкривається саме через POPUP_AFTER, картка-підказка - раз за візит. Закрили вікно, підказку чи чат - QUIET_DAYS днів нічого не вискакує.
   Перевірка без обмежень: відкрити сайт з ?duck=demo (діє до закриття вкладки). */
(function () {
  'use strict';
  if (window.__usqWidget) return; window.__usqWidget = true;

  /* ---------- налаштування ---------- */
  var PROJECT = '457bd9ab-bd90-44bb-9221-0f9688fb01f8';
  var AGENTS = { uk: 'b7c085ef-1f2f-4618-a954-9b9675abb2f5', en: '767f3c30-a15e-446a-a9b2-e74478d26d03', he: 'e62f10b8-0a82-493c-81dc-b9640bc0d21c' };
  var GAME_ENDS = '2026-12-29T22:30:00+02:00'; // після цього часу запрошення на Новорічний квіз не показуються
  var QUIET_DAYS = 7, MAX_PER_VISIT = 3, GAP = 25000, SHOW_FOR = 16000, PLAY_MS = 180000, FORM_IDLE = 40000, POPUP_AFTER = 7000, POPUP_FOR = 25000;
  var CLOUD_ON = 7500, CLOUD_OFF = 12500, CLOUD_FIRST = 2500; // повідомлення біля качки: 7,5 с видно, 12,5 с лише качка (понад 60% часу)

  var path = location.pathname, m = path.match(/^\/(en|he)(\/|$)/);
  var lang = m ? m[1] : 'uk', pre = m ? '/' + m[1] : '', rtl = lang === 'he';
  var p = path.slice(pre.length).replace(/index\.html$/, '') || '/';
  var page = p === '/' ? 'home' : /^\/services\/([a-z-]+)\//.test(p) ? RegExp.$1 : p.indexOf('/services') === 0 ? 'services'
    : p.indexOf('/round') === 0 ? 'round' : p.indexOf('/register') === 0 ? 'register' : p.indexOf('/sponsors') === 0 ? 'sponsors'
    : p === '/game/' ? 'hub' : p.indexOf('/game/') === 0 ? 'play' : 'other';
  var before = Date.now() < new Date(GAME_ENDS).getTime();

  /* ---------- тексти: [українська, English, עברית] ---------- */
  var I = { uk: 0, en: 1, he: 2 }[lang], t = function (a) { return a[I]; };
  var ASK = ['Спитати качку', 'Ask the duck', 'לשאול את הברווז'], REQ = ['Залишити заявку', 'Send a request', 'להשאיר פרטים'], REG = ['Зареєструватися', 'Sign up', 'להרשמה'];
  var UI = { open: ['Відкрити чат з качкою', 'Open the duck chat', 'פתיחת הצ\'אט עם הברווז'], close: ['Закрити підказку', 'Close the tip', 'סגירת ההודעה'] };
  var HINTS = {
    ny: { th: 'ny', em: '🎄', k: ['Новорічний квіз', 'New Year Quiz', 'חידון השנה החדשה'], x: ['29.12 о 19:00, Тель-Авів. Без команди теж можна - підберемо!', '29.12 at 19:00, Tel Aviv. No team? We will find you one!', '29.12 בשעה 19:00, תל אביב. אין קבוצה? נמצא לכם!'], reg: 1, ask: 1 },
    formats: { th: 'corp', em: '🎯', k: ['Плануєте корпоратив?', 'Planning a company event?', 'מתכננים אירוע חברה?'], x: ['Підберу формат під вашу подію за хвилину.', 'I will find a format for your event in a minute.', 'נמצא פורמט לאירוע שלכם תוך דקה.'], ask: 1, form: 1 },
    services: { th: 'duck', em: '🧭', k: ['Не знаєш, що обрати?', 'Not sure what to pick?', 'לא בטוחים מה לבחור?'], x: ['Розкажи про подію, і я пораджу формат.', 'Tell me about the event and I will suggest a format.', 'ספרו לי על האירוע ואמליץ על פורמט.'], ask: 1 },
    corporate: { th: 'corp', em: '🎯', k: ['Квіз для вашої команди', 'A quiz for your team', 'חידון לצוות שלכם'], x: ['Додамо питання про вашу компанію. Скільки вас буде?', 'We can add questions about your company. How many of you?', 'אפשר להוסיף שאלות על החברה שלכם. כמה תהיו?'], form: 1, ask: 1 },
    'private-parties': { th: 'party', em: '🎂', k: ['Чиє свято?', 'Whose party is it?', 'מי חוגג?'], x: ['Зробимо раунд про іменинника. Гості будуть у захваті!', 'We will make a round about the birthday person. Guests love it!', 'נכין סבב שלם על מי שחוגג. האורחים יעופו על זה!'], form: 1, ask: 1 },
    'themed-quizzes': { th: 'theme', em: '🎭', k: ['Яка тема ваша?', 'Which theme is yours?', 'איזה נושא מתאים לכם?'], x: ['90-ті, кіно, Гетсбі чи щось своє? Допоможу обрати.', 'The 90s, movies, Gatsby or your own? I will help you choose.', 'שנות ה-90, קולנוע, גטסבי או רעיון משלכם? נעזור לבחור.'], ask: 1, form: 1 },
    'online-games': { th: 'online', em: '💻', k: ['Команда в різних містах?', 'Team in different cities?', 'הצוות בערים שונות?'], x: ['Зберемо всіх на квіз у Zoom. Розказати як?', 'We will bring everyone together on Zoom. Want to know how?', 'נאסוף את כולם לחידון ב-Zoom. לספר איך?'], ask: 1, form: 1 },
    'open-quizzes': { th: 'ny', em: '🙋', k: ['Прийдеш 29.12?', 'Coming on 29.12?', 'באים ב-29.12?'], x: ['Можна з командою або без неї: знайдемо тобі компанію.', 'With a team or without one: we will find you company.', 'עם קבוצה או בלי: נמצא לכם חברים למשחק.'], reg: 1, ask: 1 },
    round: { th: 'party', em: '🏆', k: ['Ну як результат?', 'So, how did you do?', 'נו, איך התוצאה?'], x: ['Запишемо вашу команду на справжній квіз?', 'Shall we sign up your team for the live quiz?', 'לרשום את הקבוצה שלכם לחידון אמיתי?'], reg: 1, ask: 1 },
    game: { th: 'theme', em: '🎮', k: ['Непогано граєш!', 'You are good at this!', 'אתם משחקים מעולה!'], x: ['Спробуй живий квіз: музика, команда, призи. 29.12, Тель-Авів.', 'Try a live quiz: music, team, prizes. 29.12, Tel Aviv.', 'נסו חידון חי: מוזיקה, קבוצה, פרסים. 29.12, תל אביב.'], reg: 1, ask: 1 },
    register: { th: 'duck', em: '💬', k: ['Щось незрозуміло?', 'Something unclear?', 'משהו לא ברור?'], x: ['Спитай мене, підкажу з реєстрацією.', 'Ask me, I will help you with the form.', 'שאלו אותי, נעזור עם ההרשמה.'], ask: 1 }
  };
  /* після гри 29.12: ті самі місця, але без дати */
  var LATER = ['Наступну гру оголосимо в Instagram. Є питання? Питай!', 'The next game will be announced on Instagram. Questions? Ask me!', 'המשחק הבא יפורסם באינסטגרם. יש שאלות? שאלו אותי!'];
  if (!before) {
    delete HINTS.ny;
    HINTS['open-quizzes'].k = ['Чекаєш на нову гру?', 'Waiting for the next game?', 'מחכים למשחק הבא?'];
    ['open-quizzes', 'round', 'game'].forEach(function (k) { HINTS[k].x = LATER; HINTS[k].reg = 0; });
  }
  /* хмаринка біля качки: дизайн + заклик для кожної сторінки й блоку головної */
  var WRITE = ['Написати', 'Write to me', 'כתבו לי'], ORDER = ['Підібрати формат', 'Find a format', 'למצוא פורמט'], JOIN = ['Записатися', 'Join the game', 'להצטרף למשחק'];
  var CLOUDS = {
    home: ['duck', '👋', ['Привіт! Підібрати тобі квіз?', 'Hi! Shall I find you a quiz?', 'היי! למצוא לכם חידון?'], WRITE],
    next: ['ny', '🎄', ['Йдеш на квіз 29.12? Допоможу записатися!', 'Coming on 29.12? I will help you join!', 'באים לחידון ב-29.12? אעזור להירשם!'], JOIN],
    formats: ['corp', '🎯', ['Плануєш подію? Підберу формат!', 'Planning an event? I will find a format!', 'מתכננים אירוע? אמצא לכם פורמט!'], ORDER, 'form'],
    quiz: ['party', '🏆', ['Сподобались питання? На грі їх 49!', 'Like the questions? There are 49 in a game!', 'אהבתם את השאלות? במשחק יש 49!'], WRITE],
    faq: ['theme', '🤔', ['Не знайшов відповідь? Спитай мене!', 'No answer here? Ask me!', 'לא מצאתם תשובה? שאלו אותי!'], WRITE],
    contact: ['online', '✍️', ['Лінь заповнювати? Напиши мені тут!', 'Forms are boring? Just write to me!', 'אין כוח לטפסים? כתבו לי כאן!'], WRITE],
    services: ['duck', '🧭', ['Який квіз обрати? Підкажу!', 'Which quiz to pick? I will help!', 'איזה חידון לבחור? אעזור!'], WRITE],
    corporate: ['corp', '🎯', ['Квіз для команди? Почнімо тут!', 'A quiz for your team? Start here!', 'חידון לצוות? מתחילים כאן!'], ORDER, 'form'],
    'private-parties': ['party', '🎂', ['Скоро свято? Зробимо квіз!', 'A party soon? Let us make a quiz!', 'חגיגה בקרוב? נכין חידון!'], ORDER, 'form'],
    'themed-quizzes': ['theme', '🎭', ['Яка тема твоя? Допоможу обрати!', 'Which theme is yours? Let us choose!', 'איזה נושא שלכם? נבחר יחד!'], WRITE],
    'online-games': ['online', '💻', ['Усі в різних містах? Зіграємо в Zoom!', 'All in different cities? Play on Zoom!', 'כולם בערים שונות? נשחק ב-Zoom!'], ORDER, 'form'],
    'open-quizzes': ['ny', '🙋', ['Без команди? Знайдемо тобі компанію!', 'No team? We will find you one!', 'אין קבוצה? נמצא לכם!'], WRITE],
    round: ['party', '🏆', ['Збереш команду на справжній квіз?', 'Got a team for the live quiz?', 'יש קבוצה לחידון אמיתי?'], WRITE],
    hub: ['theme', '🎮', ['Награвся? Ходи на живий квіз!', 'Done playing? Try a live quiz!', 'שיחקתם? בואו לחידון חי!'], WRITE],
    register: ['duck', '💬', ['Щось незрозуміло? Спитай мене!', 'Something unclear? Ask me!', 'משהו לא ברור? שאלו אותי!'], WRITE],
    sponsors: ['corp', '🤝', ['Хочеш стати партнером? Напиши!', 'Want to be a partner? Write to me!', 'רוצים להיות שותפים? כתבו לי!'], WRITE]
  };
  var POP = { name: ['Качка UA Smart Quiz', 'UA Smart Quiz duck', 'הברווז של UA Smart Quiz'], sub: ['AI-помічниця', 'AI assistant', 'עוזר AI'],
    hello: ['Кря! 🦆 Записати тебе на гру чи підібрати квіз для твоєї події?', 'Quack! 🦆 Shall I get you into a game or find a quiz for your event?', 'קוואק! 🦆 רוצים להירשם למשחק או למצוא חידון לאירוע שלכם?'],
    join: ['Хочу на гру 29.12', 'Join the game on 29.12', 'רוצים להגיע ב-29.12'], order: ['Квіз на мою подію', 'A quiz for my event', 'חידון לאירוע שלי'], ask: ['Маю питання', 'I have a question', 'יש לי שאלה'], input: ['Напиши повідомлення...', 'Write a message...', 'כתבו הודעה...'], close: ['Закрити', 'Close', 'סגירה'] };

  /* ---------- пам'ять ---------- */
  var mem = {};
  function store(kind) { return { get: function (k) { try { return window[kind].getItem('usq_' + k); } catch (e) { return mem[k] || null; } }, set: function (k, v) { try { window[kind].setItem('usq_' + k, v); } catch (e) { mem[k] = String(v); } } }; }
  var S = store('sessionStorage'), Lo = store('localStorage');
  if (/[?&]duck=demo/.test(location.search)) S.set('demo', 1);
  var demo = !!S.get('demo');
  if (demo) { GAP = 0; MAX_PER_VISIT = 99; Object.keys(HINTS).forEach(function (k) { S.set('seen_' + k, ''); }); ['popup', 'last', 'count'].forEach(function (k) { S.set(k, ''); }); Lo.set('quiet', ''); Lo.set('cloud', ''); }
  function quiet() { return Number(Lo.get('quiet') || 0) > Date.now(); }
  function hush() { if (!demo) Lo.set('quiet', Date.now() + QUIET_DAYS * 864e5); }

  /* ---------- Dscope ---------- */
  var asked = false;
  function load() { if (asked) return; asked = true; var s = document.createElement('script'); s.src = 'https://app.targetbob.ai/embed/project.js'; s.async = true; s.setAttribute('data-env', 'prod'); s.setAttribute('data-project-id', PROJECT); s.onerror = function () { asked = false; }; document.head.appendChild(s); }
  function panel() { // вікно чату Dscope малює у власному shadow DOM (<tb-panel-layer>)
    var L = [].slice.call(document.querySelectorAll('iframe[src*="targetbob.ai"][src*="/widget"]'));
    [].forEach.call(document.querySelectorAll('tb-panel-layer'), function (h) { if (h.shadowRoot) L = L.concat([].slice.call(h.shadowRoot.querySelectorAll('iframe[src*="/widget"]'))); });
    return L.some(function (f) { var r = f.getBoundingClientRect(); if (r.width < 200 || r.height < 200 || r.top >= innerHeight || r.bottom <= 0) return false; for (var n = f; n; n = n.parentElement) { var c = getComputedStyle(n); if (c.display === 'none' || c.visibility === 'hidden' || Number(c.opacity) < .05) return false; } return true; });
  }
  function openChat(cap) {
    load(); hideHint(); root.classList.add('busy'); var n = 0;
    (function go() {
      if (panel()) { root.classList.remove('busy'); return; }
      if (n % 10 === 0 && window.TargetBob && TargetBob.open) TargetBob.open(AGENTS[lang], cap || 'chat');
      if (n++ < 80) setTimeout(go, 200); else root.classList.remove('busy');
    })();
  }

  /* ---------- вигляд ---------- */
  var CSS = ':host{all:initial}*{box-sizing:border-box}' +
    '.r{font-family:Rubik,system-ui,-apple-system,"Segoe UI",Arial,sans-serif;--a:#ffd100;--t:#f5f2ff;--k:#131313;--g:linear-gradient(135deg,#2a1650,#17111f);--l:var(--g)}' +
    '.duck{--a:#ffd100;--t:#f5f2ff;--k:#131313;--g:linear-gradient(135deg,#2a1c4a,#14111c);--l:var(--g)}' +
    '.ny{--a:#ffd100;--t:#fff;--k:#131313;--g:linear-gradient(135deg,#a3195b,#4a1470);--l:var(--g)}' +
    '.corp{--a:#131313;--t:#1b1608;--k:#ffd100;--g:linear-gradient(135deg,#ffd100,#ffb52e);--l:linear-gradient(135deg,#3a2f8f,#1a1540)}' +
    '.party{--a:#3a0f33;--t:#2a0a25;--k:#ffc2de;--g:linear-gradient(135deg,#ffa3cd,#ff6fb1);--l:linear-gradient(135deg,#ff8cc0,#d63c8c)}' +
    '.theme{--a:#ffd100;--t:#fff;--k:#131313;--g:linear-gradient(135deg,#7a4bea,#4a23b0);--l:var(--g)}' +
    '.online{--a:#a78bfa;--t:#f5f2ff;--k:#131313;--g:linear-gradient(135deg,#0f1030,#0c0a10);--l:var(--g)}' +
    '.corp .btn{border-color:#ffd100}.party .btn{border-color:#fff}' +
    '.btn{position:fixed;z-index:870;bottom:calc(16px + var(--lift,0px) + var(--up,0px) + env(safe-area-inset-bottom));right:16px;width:60px;height:60px;border-radius:50%;border:2px solid var(--a);background:var(--l);cursor:pointer;padding:0;display:flex;align-items:center;justify-content:center;transition:bottom .35s,opacity .25s,transform .25s,border-color .4s;-webkit-tap-highlight-color:transparent;box-shadow:0 8px 26px rgba(0,0,0,.5)}' +
    'img{transform:scaleX(-1)}.btn img{width:40px;height:auto;pointer-events:none}.btn:hover{transform:scale(1.06)}.btn:focus-visible,.c button:focus-visible,.c a:focus-visible{outline:3px solid #fff;outline-offset:2px}' +
    '.off .btn,.dodge .btn,.pp .btn{opacity:0;pointer-events:none;transform:scale(.6)}.busy .btn{animation:bob .6s infinite alternate}' +
    '.c{position:relative;width:300px;max-width:100%;padding:14px 16px 14px;border-radius:20px;background:var(--g);border:1.5px solid var(--a);color:var(--t);box-shadow:0 14px 40px rgba(0,0,0,.55);text-align:start}' +
    '.f{position:fixed;z-index:869;right:16px;bottom:calc(88px + var(--lift,0px) + env(safe-area-inset-bottom));max-width:calc(100vw - 32px);animation:in .35s cubic-bezier(.2,.9,.3,1.2)}' +
    '.c b{display:block;font-size:16px;line-height:1.25;font-weight:700;color:var(--a);margin:0 0 5px;padding-inline-end:26px}.c p{margin:0 0 12px;font-size:14.5px;line-height:1.42}' +
    '.row{display:flex;gap:8px;flex-wrap:wrap}.row button,.row a{font:700 13.5px/1 Rubik,system-ui,Arial,sans-serif;min-height:40px;padding:0 15px;border-radius:999px;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;border:1.5px solid var(--a);background:transparent;color:var(--t)}.row>:first-child{background:var(--a);color:var(--k)}' +
    '.x{position:absolute;top:4px;inset-inline-end:4px;width:36px;height:36px;border:0;background:none;color:var(--t);font-size:17px;cursor:pointer;border-radius:50%}' +
    '.inl{margin:14px auto;width:100%;max-width:420px;box-shadow:none}' +
    '.cl{position:fixed;z-index:868;right:90px;bottom:calc(14px + var(--lift,0px) + var(--up,0px) + env(safe-area-inset-bottom));max-width:min(270px,calc(100vw - 104px));background:var(--g);color:var(--t);border:1.5px solid var(--a);border-radius:18px;box-shadow:0 10px 30px rgba(0,0,0,.5);transform-origin:100% 80%;transition:opacity .3s,transform .4s cubic-bezier(.2,.9,.3,1.4),visibility .3s}.cl.out{opacity:0;transform:scale(.6) translateX(20px);visibility:hidden;pointer-events:none}' +
    '.cl:after{content:"";position:absolute;right:-8px;bottom:20px;width:13px;height:13px;background:inherit;border:solid var(--a);border-width:1.5px 1.5px 0 0;transform:rotate(45deg)}' +
    '.go{display:block;width:100%;border:0;background:none;color:inherit;font:500 14px/1.35 Rubik,system-ui,Arial,sans-serif;text-align:start;padding:10px 14px 11px;padding-inline-end:32px;cursor:pointer}.go span{display:inline-block;margin-top:7px;background:var(--a);color:var(--k);font-weight:700;font-size:13px;border-radius:999px;padding:5px 12px}' +
    '.go:hover span{text-decoration:underline}.go:focus-visible,.p button:focus-visible,.p a:focus-visible{outline:3px solid #fff;outline-offset:2px}.cl .x{width:30px;height:30px;top:2px;inset-inline-end:2px;font-size:14px}' +
    '.off .cl,.dodge .cl,.hid .cl,.nocl .cl{display:none}.cl.m0{display:block!important;visibility:hidden}.hid{--up:0px!important}' +
    '.p{position:fixed;z-index:871;right:16px;bottom:calc(16px + var(--lift,0px) + env(safe-area-inset-bottom));width:348px;max-width:calc(100vw - 24px);border-radius:26px;overflow:hidden;background:#161220;color:#f5f2ff;border:1.5px solid #ffd100;box-shadow:0 20px 60px rgba(0,0,0,.65);animation:in .4s cubic-bezier(.2,.9,.3,1.2)}' +
    '.ph{display:flex;align-items:center;gap:12px;padding:14px 16px;background:linear-gradient(100deg,#2a1650,#4a1f6e 60%,#7a2a72);color:#fff}.ph img{width:44px;height:auto}.ph b{display:block;font-size:16px}.ph small{font-size:12.5px;opacity:.85}.p .x{color:#fff;top:8px;inset-inline-end:8px}' +
    '.pb{padding:16px}.m{background:#231c36;border-radius:18px;border-end-start-radius:4px;padding:12px 14px;font-size:15px;line-height:1.42;margin-bottom:12px}.ch{display:flex;flex-wrap:wrap;gap:8px}.ch>*{font:600 13.5px/1 Rubik,system-ui,Arial,sans-serif;min-height:40px;padding:0 14px;border-radius:999px;border:1px solid rgba(167,139,250,.55);background:rgba(139,92,246,.2);color:#ede6ff;cursor:pointer;display:inline-flex;align-items:center;text-decoration:none}.ch>:first-child{background:#ffd100;color:#131313;border-color:#ffd100}' +
    '.in{display:flex;justify-content:space-between;align-items:center;width:100%;margin-top:14px;min-height:46px;padding:0 16px;border-radius:16px;border:1.5px solid #4a3e68;background:#1f1a2d;color:#b0a7c8;font:400 14.5px Rubik,system-ui,Arial,sans-serif;cursor:text}.in i{font-style:normal;color:#ffd100;font-size:18px}' +
    '@keyframes in{from{opacity:0;transform:translateY(14px)}}@keyframes bob{to{transform:translateY(-5px)}}' +
    '@media(max-width:640px){.btn{width:54px;height:54px;right:12px;bottom:calc(12px + var(--lift,0px) + var(--up,0px) + env(safe-area-inset-bottom))}.btn img{width:35px}.f{right:12px;bottom:calc(76px + var(--lift,0px) + env(safe-area-inset-bottom));max-width:calc(100vw - 24px)}.cl{right:78px;bottom:calc(10px + var(--lift,0px) + var(--up,0px) + env(safe-area-inset-bottom));max-width:calc(100vw - 92px)}.go{font-size:13.5px}.p{right:12px;bottom:calc(12px + var(--lift,0px) + env(safe-area-inset-bottom))}}' +
    '@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}';
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; }
  function shadow(host) { var s = host.attachShadow({ mode: 'open' }), st = el('style'); st.textContent = CSS; s.appendChild(st); return s; }
  var host = el('div'); host.id = 'usq-widget'; var sh = shadow(host), root = el('div', 'r duck' + (rtl ? ' rtl' : '')); root.dir = rtl ? 'rtl' : 'ltr'; root.lang = lang; sh.appendChild(root);
  var btn = el('button', 'btn'); btn.type = 'button'; btn.setAttribute('aria-label', t(UI.open));
  var im = el('img'); im.src = '/photos/duck.png'; im.alt = ''; btn.appendChild(im);
  btn.addEventListener('click', function () { openChat('chat'); });
  btn.addEventListener('pointerenter', load);
  var cloud = null, ctx = '';
  function cloudOff() { return Number(Lo.get('cloud') || 0) > Date.now(); }
  function mood(id) { // дизайн качки й хмаринки під сторінку або блок
    if (id === 'next' && !before) id = 'home';
    var c = CLOUDS[id] || CLOUDS.home; if (id === ctx) return; ctx = id;
    root.className = root.className.replace(/\b(ny|corp|party|theme|online|duck)\b/, c[0]);
    if (cloud) { cloud.remove(); cloud = null; }
    if (cloudOff()) return;
    cloud = el('div', 'cl out'); var g = el('button', 'go', c[1] + ' ' + t(c[2])); g.type = 'button'; g.appendChild(el('br')); g.appendChild(el('span', '', t(c[3])));
    g.addEventListener('click', function () { openChat(c[4] || 'chat'); });
    var x = el('button', 'x', '✕'); x.type = 'button'; x.setAttribute('aria-label', t(UI.close));
    x.addEventListener('click', function () { if (!demo) Lo.set('cloud', Date.now() + QUIET_DAYS * 864e5); hush(); var i = ctx; ctx = ''; if (demo) { cloud.remove(); cloud = null; ctx = i; } else mood(i); });
    cloud.appendChild(g); cloud.appendChild(x); root.appendChild(cloud); arrange(); pulse();
  }
  /* один ритм на весь візит, тож перехід між сторінками не додає зайвих повідомлень */
  var beat = Number(S.get('beat') || 0); if (!beat) { beat = Date.now() + CLOUD_FIRST; S.set('beat', beat); }
  function pulse() {
    if (!cloud) return;
    var d = Date.now() - beat, on = d >= 0 && d % (CLOUD_ON + CLOUD_OFF) < CLOUD_ON;
    cloud.classList.toggle('out', !on && !cloud.matches(':hover,:focus-within'));
  }
  /* вікно, що відкривається саме: малюємо його одразу, а справжній чат Dscope вантажиться після натискання */
  function popup() {
    S.set('popup', 1); lastAt = Date.now(); S.set('last', lastAt); hideHint();
    var h = HINTS[page], p = el('div', 'p'), hd = el('div', 'ph'), i = el('img'), n = el('div'), b = el('div', 'pb'), ch = el('div', 'ch');
    p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', t(POP.name)); i.src = '/photos/duck.png'; i.alt = '';
    n.appendChild(el('b', '', t(POP.name))); n.appendChild(el('small', '', t(POP.sub))); hd.appendChild(i); hd.appendChild(n); p.appendChild(hd);
    b.appendChild(el('div', 'm', h && page !== 'round' ? h.em + ' ' + t(h.k) + ' ' + t(h.x) : t(POP.hello)));
    function chip(label, cap) { var c = el('button', '', t(label)); c.type = 'button'; c.addEventListener('click', function () { openChat(cap); }); return c; }
    var join = el('a', '', t(POP.join)); join.href = pre + '/register/';
    var order = chip(POP.order, 'form'), list = h && h.form ? [order, join] : [join, order]; if (!before) list = [order];
    list.concat(chip(POP.ask, 'chat')).forEach(function (c) { ch.appendChild(c); }); b.appendChild(ch);
    var inp = el('button', 'in', t(POP.input)); inp.type = 'button'; inp.appendChild(el('i', '', rtl ? '◀' : '▶')); inp.addEventListener('click', function () { openChat('chat'); }); b.appendChild(inp); p.appendChild(b);
    var x = el('button', 'x', '✕'); x.type = 'button'; x.setAttribute('aria-label', t(POP.close)); x.addEventListener('click', function () { hush(); hideHint(); }); p.appendChild(x);
    root.appendChild(p); cur = p; curId = 'popup'; root.classList.add('hid'); root.classList.add('pp'); timer = setTimeout(hideHint, POPUP_FOR);
    p.addEventListener('pointerenter', function () { clearTimeout(timer); });
  }

  /* ---------- підказки ---------- */
  var cur = null, curId = null, timer = 0, lastAt = 0, inlineHost = null;
  function card(id, inline) {
    var h = HINTS[id], c = el('div', 'c ' + (inline ? 'inl ' : 'f ') + h.th); c.setAttribute('role', 'status');
    c.appendChild(el('b', '', h.em + ' ' + t(h.k))); c.appendChild(el('p', '', t(h.x)));
    var row = el('div', 'row'), add = { reg: function () { var a = el('a', '', t(REG)); a.href = pre + '/register/'; row.appendChild(a); }, form: function () { mk(REQ, 'form'); }, ask: function () { mk(ASK, 'chat'); } };
    function mk(label, cap) { var b = el('button', '', t(label)); b.type = 'button'; b.addEventListener('click', function () { openChat(cap); }); row.appendChild(b); }
    ['reg', 'ask', 'form'].sort(function (a, b) { return a === 'reg' ? -1 : b === 'reg' ? 1 : Object.keys(h).indexOf(a) - Object.keys(h).indexOf(b); }).forEach(function (k) { if (h[k]) add[k](); });
    c.appendChild(row);
    var x = el('button', 'x', '✕'); x.type = 'button'; x.setAttribute('aria-label', t(UI.close)); x.addEventListener('click', function () { hush(); hideHint(); }); c.appendChild(x);
    return c;
  }
  var swapped = null;
  function hideHint() { clearTimeout(timer); if (swapped) { swapped.style.display = ''; swapped = null; } if (cur) cur.remove(); if (inlineHost) inlineHost.remove(); cur = inlineHost = curId = null; root.classList.remove('hid'); root.classList.remove('pp'); }
  function visible(e) { return !!(e && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden'); }
  function blocked() { // меню, лайтбокс, вікно ідеї, відкритий чат
    return panel() || document.hidden || [].some.call(document.querySelectorAll('#mobileMenu.open,#lightbox.open'), function () { return true; }) || visible(document.querySelector('.idea-ov')) || (document.getElementById('loader') && !document.getElementById('loader').classList.contains('hide'));
  }
  var CTRL = 'a,button,input,select,textarea,summary,label,[role=button],[onclick],.vopt,.opt';
  function hits(r, loose) { // loose: великим карткам і рядкам качка на краєчку не заважає, рахуємо лише дрібні кнопки
    return [].some.call(document.querySelectorAll(CTRL), function (e) {
      if (e.id === 'stickyReg' && !e.classList.contains('show')) return false;
      var q = e.getBoundingClientRect(); if (!q.width || !q.height || q.bottom < r.top - 4 || q.top > r.bottom + 4 || q.right < r.left - 4 || q.left > r.right + 4) return false;
      if (q.height > innerHeight * .7) return false;
      if (loose && (Math.min(q.right, r.right) - Math.max(q.left, r.left)) * (Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top)) < q.width * q.height * .25) return false;
      var c = getComputedStyle(e); if (c.visibility === 'hidden' || c.opacity === '0' || c.pointerEvents === 'none') return false;
      for (var n = e.parentElement; n && n !== document.body; n = n.parentElement) { var d = getComputedStyle(n); if (d.visibility === 'hidden' || d.opacity === '0') return false; }
      return true;
    });
  }
  function can(id) { return HINTS[id] && !cur && !quiet() && (S.get('popup') || page === 'play' || page === 'register') && !S.get('seen_' + id) && Number(S.get('count') || 0) < MAX_PER_VISIT && Date.now() - Math.max(lastAt, Number(S.get('last') || 0)) > GAP && !blocked(); }
  function mark(id) { S.set('seen_' + id, 1); S.set('count', Number(S.get('count') || 0) + 1); lastAt = Date.now(); S.set('last', lastAt); }
  function show(id, inlineAfter) { // повертає true, якщо показали
    if (!can(id)) return false;
    var c = card(id, false); c.style.visibility = 'hidden'; root.appendChild(c);
    var free = !hits(c.getBoundingClientRect());
    if (free) { c.style.visibility = ''; cur = c; curId = id; timer = setTimeout(hideHint, SHOW_FOR); root.classList.add('hid'); }
    else { c.remove(); if (!inlineAfter) return false; inline(id, inlineAfter); }
    mark(id); return true;
  }
  function inline(id, after) { // підказка всередині сторінки: нічого не перекриває
    inlineHost = el('div'); inlineHost.style.cssText = 'display:block;width:100%'; var s = shadow(inlineHost), r = el('div', 'r' + (rtl ? ' rtl' : '')); r.dir = rtl ? 'rtl' : 'ltr';
    cur = card(id, true); curId = id; root.classList.add('hid'); r.appendChild(cur); s.appendChild(r); after.insertAdjacentElement('afterend', inlineHost);
  }

  /* ---------- не перекривати кнопки ---------- */
  function lift() { var s = document.getElementById('stickyReg'); return s && s.classList.contains('show') && getComputedStyle(s).display !== 'none' ? 66 : 0; }
  var settle = 0;
  function place() { // шукаємо найнижче місце, де качка й хмаринка не лежать на кнопках сайту
    if (page === 'play') return;
    var small = innerWidth <= 640, w = small ? 54 : 60, b = small ? 12 : 16, right = document.documentElement.clientWidth - b, base = innerHeight - b - lift(), best = -1, both = -1;
    var cw = 0, chh = 0, cr = right - w - 12;
    if (cloud) { cloud.classList.add('m0'); cw = cloud.offsetWidth; chh = cloud.offsetHeight; cloud.classList.remove('m0'); }
    [0, 70, 140, 210].forEach(function (up) {
      if (both >= 0) return;
      var y = base - up; if (hits({ left: right - w, right: right, top: y - w, bottom: y })) return;
      if (best < 0) best = up;
      if (cloud && !hits({ left: cr - cw, right: cr, top: y - chh, bottom: y })) both = up;
    });
    if (best < 0) [0, 70, 140, 210].forEach(function (up) { var y = base - up; if (best < 0 && !hits({ left: right - w, right: right, top: y - w, bottom: y }, true)) best = up; });
    var up = both >= 0 ? both : best;
    root.classList.toggle('dodge', up < 0); root.classList.toggle('nocl', both < 0);
    if (up >= 0) root.style.setProperty('--up', up + 'px');
    if (cur && curId !== 'popup' && !inlineHost && hits(cur.getBoundingClientRect())) hideHint();
  }
  function arrange() { root.style.setProperty('--lift', lift() + 'px'); clearTimeout(settle); settle = setTimeout(place, 220); }

  /* ---------- коли показувати ---------- */
  function ratio(e) { if (!visible(e)) return 0; var r = e.getBoundingClientRect(), v = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0); return Math.max(0, v) / Math.min(r.height, innerHeight); }
  var dwell = {};
  function stays(key, ok, ms) { if (!ok) { dwell[key] = 0; return false; } dwell[key] = dwell[key] || Date.now(); return Date.now() - dwell[key] >= ms; }
  var began = Date.now(), lastInput = Date.now(), lastField = null, wasOpen = false, play = Number(S.get('play') || 0), lastAct = Date.now();
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (e) { addEventListener(e, function () { lastAct = Date.now(); }, { passive: true, capture: true }); });
  document.addEventListener('input', function () { lastInput = Date.now(); }, true);
  document.addEventListener('focusin', function (e) { if (e.target.matches && e.target.matches('input,select,textarea')) { lastField = e.target; lastInput = Date.now(); } }, true);

  function tick() {
    var open = panel(); root.classList.toggle('off', open || page === 'play');
    if (wasOpen && !open) hush(); // чат закрили - більше не пропонуємо самі
    wasOpen = open; if (!open && !document.hidden) place();
    if (open) { hideHint(); return; }
    var up = Date.now() - began, ae = document.activeElement;
    if (page !== 'home' && page !== 'play') mood(page);
    // на реєстрації та всередині ігор вікно саме не відкривається: там люди вже зайняті
    if (up >= POPUP_AFTER && page !== 'play' && page !== 'register' && !S.get('popup') && !quiet() && !blocked() && !(ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName))) popup();
    if (page === 'home') {
      var next = ratio(document.getElementById('next')) > .5, fm = ratio(document.getElementById('formats')) > .5, sec = 'home';
      ['next', 'formats', 'quiz', 'faq', 'contact'].forEach(function (s) { var e = document.getElementById(s); if (!e) return; var q = e.getBoundingClientRect(); if (q.top < innerHeight * .6 && q.bottom > innerHeight * .4) sec = s; });
      mood(sec);
      if (stays('next', next, 1800)) show('ny');
      if (stays('formats', fm, 1800)) show('formats');
    } else if (page === 'round') {
      var res = document.getElementById('result'); if (stays('res', visible(res), 1500)) show('round', res.lastElementChild);
    } else if (page === 'register') {
      var v = document.querySelector('.view.on'), form = v && v.querySelector('form');
      if (!form) lastInput = Date.now();
      else if (Date.now() - lastInput > FORM_IDLE) {
        var f = lastField && form.contains(lastField) ? lastField : [].filter.call(form.querySelectorAll('input,select,textarea'), function (e) { return visible(e) && e.getBoundingClientRect().top > 0; })[0];
        while (f && f.parentElement !== form) f = f.parentElement;
        show('register', f || form.lastElementChild);
      }
    } else if (page === 'hub') { if (play >= PLAY_MS) show('game', document.querySelector('.wrap > .hint')); }
    else if (page === 'play') {
      if (!document.hidden && Date.now() - lastAct < 20000) { play += 1000; S.set('play', play); }
      var end = document.querySelector('#ovOver.on,.modal.on'); // лише на екрані «гру закінчено», поза самою грою
      if (cur && !end) hideHint();
      if (end && play >= PLAY_MS && can('game')) { var pr = end.querySelector('.promo'); if (!visible(pr)) pr = null; inline('game', pr || (end.querySelector('.mbox') || end).lastElementChild); mark('game'); if (pr) { pr.style.display = 'none'; swapped = pr; } }
    } else if (HINTS[page]) { // на списку послуг картки займають увесь екран, тож підказка стає під ними
      if (up > 7000) show(page, page === 'services' && up > 12000 ? (document.querySelector('a.bub') || {}).parentElement : null);
    }
  }

  function start() {
    document.body.appendChild(host); if (page !== 'play') root.appendChild(btn);
    tick(); arrange(); setInterval(tick, 1000); setInterval(pulse, 250);
    addEventListener('scroll', arrange, { passive: true }); addEventListener('resize', arrange);
    document.addEventListener('click', function () { setTimeout(arrange, 350); }, true);
    if (page !== 'play') { var idle = function () { setTimeout(load, 300); }; // раніше завантажений Dscope відкриває чат одразу після натискання
       document.readyState === 'complete' ? idle() : addEventListener('load', idle); }
  }
  document.body ? start() : document.addEventListener('DOMContentLoaded', start);
})();
