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
    logout() { LS.del(ACC_KEY); UASQ._decorate && UASQ._decorate(true); },
    async refresh() { // підтягнути рекорди з сервера
      const a = LS.get(ACC_KEY); if (!a) return null;
      try {
        const r = await rpc("ua_me", { p_token: a.token });
        if (!r.ok) { LS.del(ACC_KEY); return null; }
        a.scores = r.scores || {}; if (r.items) a.items = r.items;
        const loc = LS.get("uasq_duck_look_v2");
        if (r.look) a.look = r.look; else if (loc && (loc.c || loc.w)) { a.look = loc; rpc("ua_set_look", { p_token: a.token, p_look: loc }).catch(() => {}); }
        LS.set(ACC_KEY, a); UASQ._decorate && UASQ._decorate(true); return a;
      } catch (_) { return a; }
    },
    async top(game) { const rows = await rpc("ua_top", { p_game: game }); (rows || []).forEach(r => { UASQ._looks[r.username] = r.look || {}; }); setTimeout(() => UASQ._decorate && UASQ._decorate(), 0); return rows; },
    WARDROBE_ON: false, // увімкнути, коли гардероб буде готовий
    _looks: {},
    // образ качки гравця: кольори (c) і вбрання (w)
    look() { const a = LS.get(ACC_KEY); return (a && a.look) || LS.get("uasq_duck_look_v2") || {}; },
    setLook(look) {
      LS.set("uasq_duck_look_v2", look); const a = LS.get(ACC_KEY);
      if (a) { a.look = look; LS.set(ACC_KEY, a); UASQ._looks[a.username] = look; rpc("ua_set_look", { p_token: a.token, p_look: look }).catch(() => {}); }
      UASQ._decorate && UASQ._decorate(true);
    },
    duck() { return UASQ._duckP || (UASQ._duckP = new Promise((ok, no) => { if (window.UADuck) return ok(window.UADuck); const sc = document.createElement("script"); sc.src = "/game/wardrobe/duck.js?v=2"; sc.onload = () => ok(window.UADuck); sc.onerror = no; document.head.appendChild(sc); })); },
    // качечки біля ніків у рейтингах і біля мого ніку
    _decorate(force) {
      if (!UASQ.WARDROBE_ON) return; // гардероб поки прихований
      clearTimeout(UASQ._decT); UASQ._decT = setTimeout(async () => {
        try {
          if (!document.getElementById("uasq-ava-css")) { const st = document.createElement("style"); st.id = "uasq-ava-css";
            st.textContent = ".uasq-ava{width:30px;height:30px;flex:none;display:inline-block;vertical-align:middle;margin:-4px 7px -4px 0;border-radius:50%;background:radial-gradient(circle at 50% 40%,rgba(255,255,255,.14),rgba(255,255,255,.03))}.uasq-ava.uasq-ava-me{width:34px;height:34px}";
            document.head.appendChild(st); }
          const a = LS.get(ACC_KEY), D = await UASQ.duck();
          const lis = [...document.querySelectorAll("ol li span.n")].filter(n => force || !n.dataset.duck);
          for (const n of lis) {
            const name = n.textContent.trim(); n.dataset.duck = 1;
            const look = (a && name === a.username) ? UASQ.look() : UASQ._looks[name]; if (look === undefined) continue;
            const old = n.parentNode.querySelector(".uasq-ava"); const c = new Image(); c.src = (await D.canvas(look, 30)).toDataURL(); c.alt = ""; c.className = "uasq-ava";
            old ? old.replaceWith(c) : n.parentNode.insertBefore(c, n);
          }
          const me = document.getElementById("meName");
          if (me && a) { const c = new Image(); c.src = (await D.canvas(UASQ.look(), 34)).toDataURL(); c.alt = ""; c.className = "uasq-ava uasq-ava-me"; c.id = "uasq-me-ava"; const o = document.getElementById("uasq-me-ava"); o ? o.replaceWith(c) : me.parentNode.insertBefore(c, me); }
          else { const o = document.getElementById("uasq-me-ava"); if (o && !a) o.remove(); }
        } catch (_) {}
      }, 60);
    },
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
    // 5 сталих «валют» — кожна купує свою категорію в крамничці (не змінюються між сезонами)
    ITEMS: {
      fish:    { icon: "🐟", uk: "рибки",     en: "fish",     he: "דגים",     buy: { uk: "вбрання",        en: "outfits",           he: "תלבושות" } },
      feather: { icon: "🪶", uk: "пірʼїнки",  en: "feathers", he: "נוצות",    buy: { uk: "аксесуари",      en: "accessories",       he: "אביזרים" } },
      grain:   { icon: "🌾", uk: "зернятка",  en: "grains",   he: "גרעינים",  buy: { uk: "головні убори",  en: "hats",              he: "כובעים" } },
      berry:   { icon: "🍒", uk: "ягідки",    en: "berries",  he: "פירות יער", buy: { uk: "взуття",         en: "shoes",             he: "נעליים" } },
      star:    { icon: "⭐", uk: "зірки",     en: "stars",    he: "כוכבים",   buy: { uk: "фони й рамки",   en: "backgrounds & frames", he: "רקעים ומסגרות" } }
    },
    // що дає кожна гра і за що
    EARN: {
      "marsel-jumping":    { item: "feather", uk: "лови пірʼїнки, що літають між гілками", en: "catch the feathers floating between branches", he: "תפסו נוצות שמרחפות בין הענפים" },
      "kuzya-running":     { item: "grain",   uk: "збирай зернятка дорогою",               en: "pick up grains along the way",                  he: "אספו גרעינים בדרך" },
      "keksyk-sledding":   { item: "berry",   uk: "збирай ягідки калини на схилі",         en: "collect viburnum berries on the slope",         he: "אספו פירות יער במדרון" },
      "halushka-swimming": { item: "fish",    uk: "лови рибок у річці",                    en: "catch fish in the river",                       he: "תפסו דגים בנהר" },
      "bublyk-stacking":   { item: "star",    uk: "зірка за кожне ідеальне попадання",     en: "a star for every perfect drop",                 he: "כוכב על כל הנחה מושלמת" },
      "ponchyk-sudoku":    { item: "star",    uk: "зірки за кожен новий рівень (10–30)",   en: "stars for every new level (10–30)",             he: "כוכבים על כל שלב חדש (10–30)" },
      "varenyk-guessing":  { item: "star",    uk: "зірки за кожен новий рівень (10–30)",   en: "stars for every new level (10–30)",             he: "כוכבים על כל שלב חדש (10–30)" },
      "pampushka-memory":  { item: "star",    uk: "зірки за кожен новий рівень (10–30)",   en: "stars for every new level (10–30)",             he: "כוכבים על כל שלב חדש (10–30)" }
    },
    earnHTML(game) {
      const e = UASQ.EARN[game]; if (!e) return "";
      const it = UASQ.ITEMS[e.item], L = LANG, tx = e[L] || e.uk, buy = it.buy[L] || it.buy.uk;
      const w1 = L === "he" ? "מה מרוויחים" : L === "en" ? "You earn" : "Що отримаєш", w2 = L === "he" ? "קונים בהם" : L === "en" ? "Spend them on" : "За них купуєш";
      return '<span class="ei">' + it.icon + '</span><span><b>' + w1 + ': ' + (it[L] || it.uk) + '</b> — ' + tx + '. <small>' + w2 + ' ' + buy + ' 🛍</small></span>';
    },
    itemName(k) { const it = UASQ.ITEMS[k]; return it ? it[LANG] || it.uk : k; },
    wallet() { const a = LS.get(ACC_KEY); return (a && a.items) || {}; },
    // «+1 🎀» що вискакує в момент отримання. canvas+x,y — точка на полотні гри (у його внутрішніх координатах)
  pop(icon, n, canvas, x, y) {
    try {
      if (!document.getElementById("uasq-pop-css")) {
        const st = document.createElement("style"); st.id = "uasq-pop-css";
        st.textContent = ".uasq-pop{position:fixed;z-index:9999;pointer-events:none;transform:translate(-50%,-50%);font:800 22px/1 Rubik,system-ui,sans-serif;color:#fff;white-space:nowrap;text-shadow:0 2px 0 #3b1d5e,0 0 12px rgba(255,209,0,.75);animation:uasqPop 1s cubic-bezier(.2,.9,.3,1.2) forwards}"
          + ".uasq-pop i{font-style:normal;font-size:1.35em;display:inline-block;margin-left:3px;filter:drop-shadow(0 2px 3px rgba(0,0,0,.4))}"
          + ".uasq-pop.big{font-size:30px}"
          + "@keyframes uasqPop{0%{opacity:0;transform:translate(-50%,-30%) scale(.4)}18%{opacity:1;transform:translate(-50%,-70%) scale(1.25)}35%{transform:translate(-50%,-85%) scale(1)}100%{opacity:0;transform:translate(-50%,-190%) scale(.9)}}";
        document.head.appendChild(st);
      }
      let px = innerWidth / 2, py = innerHeight * 0.35;
      if (canvas && canvas.getBoundingClientRect && x != null) {
        const r = canvas.getBoundingClientRect(), k = r.width / (canvas._W || 360); // ігри малюють у логічній ширині 360
        px = r.left + x * k; py = r.top + y * k;
      } else if (canvas && canvas.getBoundingClientRect) {
        const r = canvas.getBoundingClientRect(); px = r.left + r.width / 2; py = r.top + r.height / 2;
      }
      px = Math.max(40, Math.min(innerWidth - 40, px)); py = Math.max(40, Math.min(innerHeight - 30, py));
      const d = document.createElement("div"); d.className = "uasq-pop" + (n >= 10 ? " big" : "");
      d.innerHTML = "+" + n + "<i>" + icon + "</i>"; d.style.left = px + "px"; d.style.top = py + "px";
      document.body.appendChild(d); setTimeout(() => d.remove(), 1050);
    } catch (_) {}
  },
  _earnNote() {
    try {
      const m = location.pathname.match(/\/game\/([a-z-]+)\//); if (!m || !UASQ.EARN[m[1]]) return;
      const box = document.getElementById("playBox"); if (!box || document.querySelector(".uasq-earn")) return;
      const st = document.createElement("style");
      st.textContent = ".uasq-earn{display:flex;align-items:center;gap:10px;width:100%;max-width:360px;margin:12px auto 0;padding:9px 13px;border-radius:16px;background:rgba(255,209,0,.09);border:1px solid rgba(255,209,0,.35);font:500 13px/1.35 Rubik,system-ui,sans-serif;color:#f3ecff;text-align:start}.uasq-earn .ei{flex:none;font-size:26px;line-height:1}.uasq-earn b{color:#ffd100;font-weight:700}.uasq-earn small{display:block;opacity:.75;font-size:11.5px;margin-top:2px}";
      document.head.appendChild(st);
      const d = document.createElement("div"); d.className = "uasq-earn"; d.innerHTML = UASQ.earnHTML(m[1]);
      box.parentNode.insertBefore(d, box);
    } catch (_) {}
  },
  // нагорода за новий рівень: що складніше — то більше, але не більше 30 за рівень
  levelReward(lvl){return lvl<=10?10:lvl<=30?15:lvl<=60?20:lvl<=100?25:30},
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
  document.addEventListener("DOMContentLoaded", () => { UASQ.renderPromo(); UASQ.mountIdea(); UASQ._earnNote(); UASQ._decorate();
    new MutationObserver(m => { if (m.some(x => [...x.addedNodes].some(n => n.nodeType === 1 && (n.matches("li,ol") || n.querySelector && n.querySelector("li span.n"))))) UASQ._decorate(); }).observe(document.body, { childList: true, subtree: true }); });
})();
