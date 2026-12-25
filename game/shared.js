/* ============================================================
   UA Smart Quiz — спільне для всіх ігор
   • один акаунт (юзернейм + PIN) на всі ігри
   • рекорди окремо для кожної гри (game id = назва папки)
   • реклама найближчого квізу — редагується ТУТ для всіх ігор
   • сезонна тема — змінюється ТУТ для всіх ігор, рекорди лишаються
   ============================================================ */
(function () {
  const LANG = /^\/he(\/|$)/.test(location.pathname) ? "he" : /^\/en(\/|$)/.test(location.pathname) ? "en" : "uk";
  const EN = LANG !== "uk";
  const HE = {"New Year":"השנה החדשה","New Year Quiz":"חידון השנה החדשה","Tel Aviv, “Sho?”":"תל אביב, “Sho?”","next quiz":"החידון הבא","Sign up →":"להרשמה ←","💡 Suggest a game":"💡 הציעו משחק","Suggest a game":"הציעו משחק","Which game should we add? 🎮":"איזה משחק להוסיף? 🎮","Describe your idea — we read every one. Maybe the next duck will be yours!":"תארו את הרעיון שלכם – אנחנו קוראים כל אחד. אולי הברווז הבא יהיה שלכם!","For example: a duck catching snowflakes, a quiz about Ukraine, sled races…":"למשל: ברווז שתופס פתיתי שלג, חידון על אוקראינה, מרוצי מזחלות…","Your nickname or name (optional)":"הכינוי או השם שלכם (לא חובה)","Cancel":"ביטול","Send":"שליחה","Write at least a few words 🙂":"כתבו לפחות כמה מילים 🙂","Sending…":"שולחים…","Thank you! 💛":"תודה! 💛","Idea received — the UA Smart Quiz team will definitely read it.":"הרעיון התקבל – הצוות של UA Smart Quiz בטוח יקרא אותו.","Couldn't send. Check your internet connection and try again.":"השליחה נכשלה. בדקו את החיבור לאינטרנט ונסו שוב.","Close":"סגירה"};
  const T = (uk, en) => (LANG === "he" ? (HE[en] || en) : LANG === "en" ? en : uk);
  const SB_URL = "https://wfpiihtcifwghdkulmpo.supabase.co";
  const SB_KEY = "sb_publishable_InkUmBbdgnffZvsZylqG5A_QInzRHrp"; // публічний ключ (безпечно для браузера)

  /* ---------- СЕЗОН / СВЯТО: міняємо тут ----------
     'newyear' | 'spring' | 'summer' | 'autumn' | 'halloween' ... (ігри малюють декор під id) */
  const SEASON = { id: "newyear", label: T("новорічна", "New Year") };

  /* ---------- НАЙБЛИЖЧИЙ КВІЗ: міняємо тут ---------- */
  const NEXT_QUIZ = {
    title: T("Новорічний квіз", "New Year Quiz"),
    when: "29.12 · 19:00",
    place: T("Тель-Авів, «Sho?»", "Tel Aviv, “Sho?”"),
    photo: "photos/ny-4.jpg",          // шлях від кореня сайту
    url: "register/",                  // шлях від кореня сайту
    hideAfter: "2026-12-29T22:30:00+02:00"
  };

  const ROOT = (function () { // шлях до кореня сайту з поточної сторінки
    const s = document.currentScript && document.currentScript.src;
    return s ? s.replace(/game\/shared\.js.*$/, "") : "/";
  })();

  const LS = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (_) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} },
    del(k) { try { localStorage.removeItem(k); } catch (_) {} }
  };
  const ACC_KEY = "uasq_account";
  // міграція зі старої версії Марселя
  (function () {
    const old = LS.get("marsel_me");
    if (old && old.token && !LS.get(ACC_KEY)) LS.set(ACC_KEY, { username: old.username, token: old.token, scores: { "marsel-jumping": old.best || 0 } });
    if (old) LS.del("marsel_me");
  })();

  async function rpc(fn, args) {
    const r = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, {
      method: "POST", headers: { "Content-Type": "application/json", apikey: SB_KEY },
      body: JSON.stringify(args || {})
    });
    if (!r.ok) throw new Error("http " + r.status);
    return r.json();
  }

  const UASQ = {
    online: true, SEASON, NEXT_QUIZ, ROOT,
    account() { return LS.get(ACC_KEY); },
    best(game) { const a = LS.get(ACC_KEY); return (a && a.scores && a.scores[game]) || 0; },
    _saveBest(game, best) { const a = LS.get(ACC_KEY); if (!a) return; a.scores = a.scores || {}; a.scores[game] = best; LS.set(ACC_KEY, a); },
    async login(username, pin) {
      const r = await rpc("jump_login", { p_username: username, p_pin: pin });
      if (!r.ok) return r;
      const acc = { username: r.username, token: r.token, scores: {} };
      LS.set(ACC_KEY, acc);
      await UASQ.refresh();
      return { ok: true, username: r.username };
    },
    logout() { LS.del(ACC_KEY); },
    async refresh() { // підтягнути рекорди з сервера
      const a = LS.get(ACC_KEY); if (!a) return null;
      try {
        const r = await rpc("ua_me", { p_token: a.token });
        if (!r.ok) { LS.del(ACC_KEY); return null; }
        a.scores = r.scores || {}; if (r.items) a.items = r.items; LS.set(ACC_KEY, a); return a;
      } catch (_) { return a; }
    },
    async top(game) { return rpc("ua_top", { p_game: game }); },
    async submit(game, score) {
      const a = LS.get(ACC_KEY); if (!a) return { ok: false, err: "no_account" };
      if (score > UASQ.best(game)) UASQ._saveBest(game, score);
      try {
        const r = await rpc("ua_submit", { p_token: a.token, p_game: game, p_score: score });
        if (r.ok) UASQ._saveBest(game, r.best);
        else if (r.err === "bad_token") LS.del(ACC_KEY);
        return r;
      } catch (e) { return { ok: false, err: "network" }; }
    },
    ITEMS: {
      mandarin: { icon: "🍊", uk: "мандаринки", en: "tangerines", he: "קלמנטינות", where: "Марсель, Кузя" },
      bell:     { icon: "🔔", uk: "дзвіночки",  en: "bells",      he: "פעמונים",    where: "Кексик" },
      fish:     { icon: "🐟", uk: "рибки",      en: "fish",       he: "דגים",       where: "Галушка" },
      bow:      { icon: "🎀", uk: "бантики",    en: "bows",       he: "פפיונים",    where: "Бублик" },
      star:     { icon: "⭐", uk: "зірки",      en: "stars",      he: "כוכבים",     where: "Пончик, Вареник, Пампушка" }
    },
    itemName(k) { const it = UASQ.ITEMS[k]; return it ? it[LANG] || it.uk : k; },
    wallet() { const a = LS.get(ACC_KEY); return (a && a.items) || {}; },
    async collect(game, item, n) {
      n = Math.max(0, Math.min(500, Math.floor(n || 0)));
      const a = LS.get(ACC_KEY); if (!a || !n) return null;
      a.items = a.items || {}; a.items[item] = (a.items[item] || 0) + n; LS.set(ACC_KEY, a);
      try {
        const r = await rpc("ua_collect", { p_token: a.token, p_game: game, p_item: item, p_count: n });
        if (r && r.ok && r.items) { const b = LS.get(ACC_KEY); if (b) { b.items = r.items; LS.set(ACC_KEY, b); } }
        return r;
      } catch (_) { return null; }
    },
    renderPromo() {
      const q = NEXT_QUIZ;
      const html = `<div class="pi"><img src="${ROOT + q.photo}" alt=""><div><div class="pk">${T("найближчий квіз","next quiz")}</div><div class="pt">${q.title}</div><div class="pd">${q.when} · ${q.place}</div></div></div><a class="pb" href="${ROOT + (EN ? LANG + "/" : "") + q.url}">${T("Зареєструватися →","Sign up →")}</a>`;
      const expired = q.hideAfter && Date.now() > new Date(q.hideAfter).getTime();
      document.querySelectorAll("[data-promo]").forEach(el => { el.innerHTML = html; el.classList.toggle("hidden", !!expired); });
    }
  };
  /* ---------- «Запропонувати гру» → Telegram (без таблиці) ---------- */
  const IDEA_URL = "https://script.google.com/macros/s/AKfycbyxvjZ2u5FEvzPCYRjn5u_5o72HMUj8G6-b-SV4Jp1aCQfnl2iz79FDGiApUeUugvkoxA/exec";
  UASQ.sendIdea = function (text, name, from) {
    const body = new URLSearchParams({ kind: "idea", text, name: name || ((UASQ.account() || {}).username || ""), from: from || document.title.split(" - ")[0] });
    return fetch(IDEA_URL, { method: "POST", mode: "no-cors", body });
  };
  UASQ.mountIdea = function () {
    const slots = document.querySelectorAll("[data-idea]");
    if (!document.getElementById("uasq-idea-css")) {
      const st = document.createElement("style"); st.id = "uasq-idea-css";
      st.textContent = `.idea-btn{display:inline-flex;align-items:center;gap:8px;margin:12px auto 0;padding:10px 18px;border-radius:999px;border:1.5px dashed rgba(255,209,0,.6);background:rgba(255,209,0,.08);color:#ffe27a;font:600 14px Rubik,system-ui,sans-serif;cursor:pointer;text-decoration:none}
.idea-btn:hover{background:rgba(255,209,0,.16)}
.idea-ov{position:fixed;left:0;right:0;top:0;height:100%;z-index:100;display:none;align-items:center;justify-content:center;padding:18px;background:rgba(8,6,14,.72);backdrop-filter:blur(4px)}
.idea-ov.on{display:flex}
.idea-box{width:100%;max-width:380px;background:linear-gradient(160deg,#2a1a4a,#160f24);border:1.5px solid rgba(255,209,0,.45);border-radius:24px;padding:20px 18px;color:#f5f2ff;font-family:Rubik,system-ui,sans-serif;text-align:left}
.idea-box h3{font:800 18px Unbounded,system-ui,sans-serif;margin:0 0 4px}.idea-box p{color:#a89fc0;font-size:13.5px;margin:0 0 12px;line-height:1.4}
.idea-box textarea,.idea-box input{width:100%;box-sizing:border-box;border-radius:14px;border:1.5px solid rgba(255,255,255,.12);background:#120f19;color:#fff;font:15px Rubik,system-ui,sans-serif;padding:11px 13px;outline:none;margin-bottom:10px}
.idea-box textarea,.idea-box input{-webkit-user-select:text;user-select:text;-webkit-touch-callout:default;touch-action:auto;pointer-events:auto}
.idea-box textarea{min-height:110px;max-height:min(42vh,320px);resize:none;overflow-y:auto;line-height:1.4;font-size:16px}
.idea-box{max-height:calc(100% - 24px);overflow-y:auto}.idea-box textarea:focus,.idea-box input:focus{border-color:#ffd100}
.idea-row{display:flex;gap:8px}.idea-row button{flex:1;border:0;border-radius:999px;padding:12px;font:800 14px Unbounded,system-ui,sans-serif;cursor:pointer}
.idea-send{background:#ffd100;color:#141019}.idea-cancel{background:rgba(255,255,255,.08);color:#f5f2ff}
.idea-ok{text-align:center;padding:10px 0}.idea-ok img{width:70px}.idea-err{color:#ff8a8a;font-size:13px;min-height:16px;margin:-4px 0 8px}`;
      document.head.appendChild(st);
    }
    slots.forEach(s => { if (!s.dataset.ready) { s.dataset.ready = 1; s.innerHTML = '<button type="button" class="idea-btn">' + T('💡 Запропонувати гру','💡 Suggest a game') + '</button>'; s.querySelector("button").onclick = open; } });
    let ov = document.getElementById("uasq-idea"), fromLabel = "";
    UASQ.openIdea = (from) => { fromLabel = from || ""; open(); };
    function open() {
      if (!ov) {
        ov = document.createElement("div"); ov.id = "uasq-idea"; ov.className = "idea-ov";
        ov.innerHTML = `<div class="idea-box" role="dialog" aria-label="${T("Запропонувати гру","Suggest a game")}"><div class="idea-form"><h3>${T("Яку гру додати? 🎮","Which game should we add? 🎮")}</h3><p>${T("Опиши ідею — ми прочитаємо кожну. Можливо, наступна качка буде твоєю!","Describe your idea — we read every one. Maybe the next duck will be yours!")}</p>
<textarea maxlength="700" placeholder="${T("Наприклад: качка ловить сніжинки, вікторина про Україну, гонки на санчатах…","For example: a duck catching snowflakes, a quiz about Ukraine, sled races…")}"></textarea>
<input maxlength="40" placeholder="${T("Твій нік або ім'я (необов'язково)","Your nickname or name (optional)")}"><div class="idea-err"></div>
<div class="idea-row"><button type="button" class="idea-cancel">${T("Скасувати","Cancel")}</button><button type="button" class="idea-send">${T("Надіслати","Send")}</button></div></div></div>`;
        document.body.appendChild(ov);
        ov.addEventListener("click", e => { if (e.target === ov) ov.classList.remove("on"); });
        const ta0 = ov.querySelector("textarea");
        const grow = () => { ta0.style.height = "auto"; ta0.style.height = Math.max(110, ta0.scrollHeight + 2) + "px"; };
        ta0.addEventListener("input", grow);
        const vv = window.visualViewport;
        const place = () => { if (!ov) return; if (vv) { ov.style.top = vv.offsetTop + "px"; ov.style.height = vv.height + "px"; } };
        if (vv) { vv.addEventListener("resize", place); vv.addEventListener("scroll", place); } place();
        ov.querySelector(".idea-cancel").onclick = () => ov.classList.remove("on");
        ov.querySelector(".idea-send").onclick = async () => {
          const ta = ov.querySelector("textarea"), nm = ov.querySelector("input"), er = ov.querySelector(".idea-err"), btn = ov.querySelector(".idea-send");
          const text = ta.value.trim(); if (text.length < 3) { er.textContent = T("Напиши хоча б кілька слів 🙂","Write at least a few words 🙂"); ta.focus(); return; }
          btn.disabled = true; btn.textContent = T("Надсилаємо…","Sending…"); er.textContent = "";
          try {
            await UASQ.sendIdea(text, nm.value.trim(), fromLabel);
            ov.querySelector(".idea-box").innerHTML = `<div class="idea-ok"><img src="${ROOT}photos/duck.png" alt=""><h3>${T("Дякуємо! 💛","Thank you! 💛")}</h3><p>${T("Ідею отримали — команда UA Smart Quiz обовʼязково прочитає.","Idea received — the UA Smart Quiz team will definitely read it.")}</p><div class="idea-row"><button type="button" class="idea-send">${T("Закрити","Close")}</button></div></div>`;
            ov.querySelector(".idea-send").onclick = () => { ov.classList.remove("on"); ov.remove(); ov = null; };
          } catch (e) { er.textContent = T("Не вдалося надіслати. Перевір інтернет і спробуй ще раз.","Couldn't send. Check your internet connection and try again."); btn.disabled = false; btn.textContent = T("Надіслати","Send"); }
        };
      }
      ov.classList.add("on"); const t = ov.querySelector("textarea"); if (t) { try { t.focus({ preventScroll: true }); } catch (_) { t.focus(); } }
    }
  };

  window.UASQ = UASQ;
  document.addEventListener("DOMContentLoaded", () => { UASQ.renderPromo(); UASQ.mountIdea(); });
})();
