/* UA Smart Quiz - качка-помічниця (чат і форма Dscope) + розумні підказки.
   Сам чат живе у Dscope; цей файл вирішує, коли, де і з яким текстом його запропонувати.
   Підказка: раз за візит; закрили підказку чи чат - підказок немає QUIET_DAYS днів (качка в кутку лишається). */
(function () {
  'use strict';
  if (window.__usqWidget) return; window.__usqWidget = true;

  /* ---------- налаштування ---------- */
  var PROJECT = '457bd9ab-bd90-44bb-9221-0f9688fb01f8';
  var AGENTS = { uk: 'b7c085ef-1f2f-4618-a954-9b9675abb2f5', en: '767f3c30-a15e-446a-a9b2-e74478d26d03', he: 'e62f10b8-0a82-493c-81dc-b9640bc0d21c' };
  var GAME_ENDS = '2026-12-29T22:30:00+02:00'; // після цього часу запрошення на Новорічний квіз не показуються
  var QUIET_DAYS = 7, MAX_PER_VISIT = 3, GAP = 25000, SHOW_FOR = 16000, PLAY_MS = 180000, FORM_IDLE = 40000;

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
  var BADGE = { home: '', services: '🧭', corporate: '🎯', 'private-parties': '🎂', 'themed-quizzes': '🎭', 'online-games': '💻', 'open-quizzes': '🙋', round: '🏆', hub: '🎮', register: '💬' };

  /* ---------- пам'ять ---------- */
  var mem = {};
  function store(kind) { return { get: function (k) { try { return window[kind].getItem('usq_' + k); } catch (e) { return mem[k] || null; } }, set: function (k, v) { try { window[kind].setItem('usq_' + k, v); } catch (e) { mem[k] = String(v); } } }; }
  var S = store('sessionStorage'), Lo = store('localStorage');
  function quiet() { return Number(Lo.get('quiet') || 0) > Date.now(); }
  function hush() { Lo.set('quiet', Date.now() + QUIET_DAYS * 864e5); }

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
    '.r{font-family:Rubik,system-ui,-apple-system,"Segoe UI",Arial,sans-serif;--a:#ffd100;--b:#8b5cf6;--g:linear-gradient(135deg,#2a1650,#17111f)}' +
    '.ny{--a:#ffd100;--b:#ff5ea8;--g:linear-gradient(135deg,#3a1663 0%,#1a1030 70%)}.corp{--a:#ffd100;--b:#8b5cf6;--g:linear-gradient(135deg,#2b2360,#15112a)}' +
    '.party{--a:#ff8cc0;--b:#ffd100;--g:linear-gradient(135deg,#5a1a4a,#22102a)}.theme{--a:#c4a8ff;--b:#ff5ea8;--g:linear-gradient(135deg,#4a1f7a,#1b1033)}' +
    '.online{--a:#a78bfa;--b:#ffd100;--g:linear-gradient(135deg,#1f2160,#140f28)}.duck{--a:#ffd100;--b:#a78bfa;--g:linear-gradient(135deg,#241a3c,#14111c)}' +
    '.btn{position:fixed;z-index:870;bottom:calc(16px + var(--lift,0px) + env(safe-area-inset-bottom));right:16px;width:60px;height:60px;border-radius:50%;border:2px solid var(--a);background:var(--g);cursor:pointer;padding:0;display:flex;align-items:center;justify-content:center;transition:bottom .35s,opacity .25s,transform .25s,border-color .4s;-webkit-tap-highlight-color:transparent;box-shadow:0 8px 26px rgba(0,0,0,.5)}' +
    '.btn img{width:40px;height:auto;pointer-events:none}.btn:hover{transform:scale(1.06)}.btn:focus-visible,.c button:focus-visible,.c a:focus-visible{outline:3px solid #fff;outline-offset:2px}' +
    '.badge{position:absolute;top:-6px;right:-6px;min-width:26px;height:26px;border-radius:13px;background:#14111c;border:2px solid var(--a);font-size:13px;line-height:22px;text-align:center}.badge:empty{display:none}' +
    '.off .btn,.dodge .btn{opacity:0;pointer-events:none;transform:scale(.6)}.busy .btn img{animation:bob .6s infinite alternate}' +
    '.c{position:relative;width:300px;max-width:100%;padding:14px 16px 14px;border-radius:20px;background:var(--g);border:1.5px solid var(--a);color:#f5f2ff;box-shadow:0 14px 40px rgba(0,0,0,.55);text-align:start}' +
    '.f{position:fixed;z-index:869;right:16px;bottom:calc(88px + var(--lift,0px) + env(safe-area-inset-bottom));max-width:calc(100vw - 32px);animation:in .35s cubic-bezier(.2,.9,.3,1.2)}' +
    '.c b{display:block;font-size:16px;line-height:1.25;font-weight:700;color:var(--a);margin:0 0 5px;padding-inline-end:26px}.c p{margin:0 0 12px;font-size:14.5px;line-height:1.42}' +
    '.row{display:flex;gap:8px;flex-wrap:wrap}.row button,.row a{font:700 13.5px/1 Rubik,system-ui,Arial,sans-serif;min-height:40px;padding:0 15px;border-radius:999px;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;border:1.5px solid var(--a);background:transparent;color:#f5f2ff}.row>:first-child{background:var(--a);color:#131313}' +
    '.x{position:absolute;top:4px;inset-inline-end:4px;width:36px;height:36px;border:0;background:none;color:#cfc6e6;font-size:17px;cursor:pointer;border-radius:50%}' +
    '.inl{margin:14px auto;width:100%;max-width:420px;box-shadow:none}' +
    '.rtl .btn,.rtl .f{right:auto;left:16px}.rtl .badge{right:auto;left:-6px}' +
    '@keyframes in{from{opacity:0;transform:translateY(14px)}}@keyframes bob{to{transform:translateY(-5px)}}' +
    '@media(max-width:640px){.btn{width:54px;height:54px;right:12px;bottom:calc(12px + var(--lift,0px) + env(safe-area-inset-bottom))}.btn img{width:35px}.f{right:12px;bottom:calc(76px + var(--lift,0px) + env(safe-area-inset-bottom));max-width:calc(100vw - 24px)}.rtl .btn,.rtl .f{left:12px}}' +
    '@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}';
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; }
  function shadow(host) { var s = host.attachShadow({ mode: 'open' }), st = el('style'); st.textContent = CSS; s.appendChild(st); return s; }
  var host = el('div'); host.id = 'usq-widget'; var sh = shadow(host), root = el('div', 'r duck' + (rtl ? ' rtl' : '')); root.dir = rtl ? 'rtl' : 'ltr'; root.lang = lang; sh.appendChild(root);
  var btn = el('button', 'btn'); btn.type = 'button'; btn.setAttribute('aria-label', t(UI.open));
  var im = el('img'); im.src = '/photos/duck.png'; im.alt = ''; var badge = el('span', 'badge', BADGE[page] || ''); btn.appendChild(im); btn.appendChild(badge);
  btn.addEventListener('click', function () { openChat('chat'); });
  btn.addEventListener('pointerenter', load);
  function mood(th, em) { root.className = root.className.replace(/\b(ny|corp|party|theme|online|duck)\b/, th); badge.textContent = em; }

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
  function hideHint() { clearTimeout(timer); if (swapped) { swapped.style.display = ''; swapped = null; } if (cur) cur.remove(); if (inlineHost) inlineHost.remove(); cur = inlineHost = curId = null; }
  function visible(e) { return !!(e && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden'); }
  function blocked() { // меню, лайтбокс, вікно ідеї, відкритий чат
    return panel() || document.hidden || [].some.call(document.querySelectorAll('#mobileMenu.open,#lightbox.open'), function () { return true; }) || visible(document.querySelector('.idea-ov')) || (document.getElementById('loader') && !document.getElementById('loader').classList.contains('hide'));
  }
  var CTRL = 'a,button,input,select,textarea,summary,label,[role=button],[onclick],.vopt,.opt';
  function hits(r) {
    return [].some.call(document.querySelectorAll(CTRL), function (e) {
      if (e.id === 'stickyReg' && !e.classList.contains('show')) return false;
      var q = e.getBoundingClientRect(); if (!q.width || !q.height || q.bottom < r.top - 4 || q.top > r.bottom + 4 || q.right < r.left - 4 || q.left > r.right + 4) return false;
      if (q.height > innerHeight * .7) return false;
      var c = getComputedStyle(e); if (c.visibility === 'hidden' || c.opacity === '0' || c.pointerEvents === 'none') return false;
      for (var n = e.parentElement; n && n !== document.body; n = n.parentElement) { var d = getComputedStyle(n); if (d.visibility === 'hidden' || d.opacity === '0') return false; }
      return true;
    });
  }
  function can(id) { return HINTS[id] && !cur && !quiet() && !S.get('seen_' + id) && Number(S.get('count') || 0) < MAX_PER_VISIT && Date.now() - Math.max(lastAt, Number(S.get('last') || 0)) > GAP && !blocked(); }
  function mark(id) { S.set('seen_' + id, 1); S.set('count', Number(S.get('count') || 0) + 1); lastAt = Date.now(); S.set('last', lastAt); }
  function show(id, inlineAfter) { // повертає true, якщо показали
    if (!can(id)) return false;
    var c = card(id, false); c.style.visibility = 'hidden'; root.appendChild(c);
    var free = !hits(c.getBoundingClientRect());
    if (free) { c.style.visibility = ''; cur = c; curId = id; timer = setTimeout(hideHint, SHOW_FOR); mood(HINTS[id].th, HINTS[id].em); }
    else { c.remove(); if (!inlineAfter) return false; inline(id, inlineAfter); }
    mark(id); return true;
  }
  function inline(id, after) { // підказка всередині сторінки: нічого не перекриває
    inlineHost = el('div'); inlineHost.style.cssText = 'display:block;width:100%'; var s = shadow(inlineHost), r = el('div', 'r' + (rtl ? ' rtl' : '')); r.dir = rtl ? 'rtl' : 'ltr';
    cur = card(id, true); curId = id; r.appendChild(cur); s.appendChild(r); after.insertAdjacentElement('afterend', inlineHost);
  }

  /* ---------- не перекривати кнопки ---------- */
  function lift() { var s = document.getElementById('stickyReg'); return s && s.classList.contains('show') && getComputedStyle(s).display !== 'none' ? 66 : 0; }
  var settle = 0;
  function arrange() {
    root.style.setProperty('--lift', lift() + 'px');
    clearTimeout(settle); settle = setTimeout(function () {
      if (page === 'play') return;
      var w = btn.offsetWidth || 54, b = innerWidth <= 640 ? 12 : 16, x = rtl ? b : innerWidth - document.documentElement.clientWidth > 0 ? document.documentElement.clientWidth - b - w : innerWidth - b - w, bt = innerHeight - b - lift();
      root.classList.toggle('dodge', hits({ left: x, right: x + w, top: bt - w, bottom: bt }));
      if (cur && !inlineHost && hits(cur.getBoundingClientRect())) hideHint();
    }, 220);
  }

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
    wasOpen = open;
    if (open) { hideHint(); return; }
    var up = Date.now() - began;
    if (page === 'home') {
      var next = ratio(document.getElementById('next')) > .5, fm = ratio(document.getElementById('formats')) > .5;
      if (!cur) { if (next && before) mood('ny', '🎄'); else if (fm) mood('corp', '🎯'); else if (!next) mood('duck', ''); }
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
    tick(); arrange(); setInterval(tick, 1000);
    addEventListener('scroll', arrange, { passive: true }); addEventListener('resize', arrange);
    document.addEventListener('click', function () { setTimeout(arrange, 350); }, true);
    if (page !== 'play') { var idle = function () { setTimeout(load, 300); }; // раніше завантажений Dscope відкриває чат одразу після натискання
       document.readyState === 'complete' ? idle() : addEventListener('load', idle); }
  }
  document.body ? start() : document.addEventListener('DOMContentLoaded', start);
})();
