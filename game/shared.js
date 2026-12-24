/* ============================================================
   UA Smart Quiz — спільне для всіх ігор
   • один акаунт (юзернейм + PIN) на всі ігри
   • рекорди окремо для кожної гри (game id = назва папки)
   • реклама найближчого квізу — редагується ТУТ для всіх ігор
   • сезонна тема — змінюється ТУТ для всіх ігор, рекорди лишаються
   ============================================================ */
(function () {
  const SB_URL = "https://wfpiihtcifwghdkulmpo.supabase.co";
  const SB_KEY = "sb_publishable_InkUmBbdgnffZvsZylqG5A_QInzRHrp"; // публічний ключ (безпечно для браузера)

  /* ---------- СЕЗОН / СВЯТО: міняємо тут ----------
     'newyear' | 'spring' | 'summer' | 'autumn' | 'halloween' ... (ігри малюють декор під id) */
  const SEASON = { id: "newyear", label: "новорічна" };

  /* ---------- НАЙБЛИЖЧИЙ КВІЗ: міняємо тут ---------- */
  const NEXT_QUIZ = {
    title: "Новорічний квіз",
    when: "29.12 · 19:00",
    place: "Тель-Авів, «Sho?»",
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
        a.scores = r.scores || {}; LS.set(ACC_KEY, a); return a;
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
    renderPromo() {
      const q = NEXT_QUIZ;
      const html = `<div class="pi"><img src="${ROOT + q.photo}" alt=""><div><div class="pk">найближчий квіз</div><div class="pt">${q.title}</div><div class="pd">${q.when} · ${q.place}</div></div></div><a class="pb" href="${ROOT + q.url}">Зареєструватися →</a>`;
      const expired = q.hideAfter && Date.now() > new Date(q.hideAfter).getTime();
      document.querySelectorAll("[data-promo]").forEach(el => { el.innerHTML = html; el.classList.toggle("hidden", !!expired); });
    }
  };
  window.UASQ = UASQ;
  document.addEventListener("DOMContentLoaded", () => UASQ.renderPromo());
})();
