/* AS PS3 Gaming — منطق الصفحة الرئيسية */
(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));

  /* ---------- الإعدادات: الافتراضي من data.js + تجاوزات لوحة التحكم ---------- */
  const config = Object.assign({}, window.AS_CONFIG || {});
  try {
    const savedCfg = JSON.parse(localStorage.getItem("asps3_config") || "null");
    if (savedCfg) Object.assign(config, savedCfg);
  } catch (e) { /* تجاهل */ }

  /* ---------- الألعاب: seed أو نسخة لوحة التحكم المحفوظة محليًا ---------- */
  function loadGames() {
    let list = (window.SEED_GAMES || []).slice();
    try {
      const saved = JSON.parse(localStorage.getItem("asps3_games_v2") || "null");
      if (Array.isArray(saved) && saved.length) {
        /* دمج الألعاب الجديدة من data.js تلقائيًا في القائمة المحلية */
        const savedIds = new Set(saved.map((g) => g.id));
        const newly = list.filter((g) => !savedIds.has(g.id));
        if (newly.length) {
          list = saved.concat(newly);
          localStorage.setItem("asps3_games_v2", JSON.stringify(list));
        } else {
          list = saved;
        }
      }
    } catch (e) { /* تجاهل */ }
    return list;
  }
  let games = loadGames();
  const apps = (() => {
    let list = (window.SEED_APPS || []).slice();
    try {
      const saved = JSON.parse(localStorage.getItem("asps3_apps_v1") || "null");
      if (Array.isArray(saved) && saved.length) {
        const savedIds = new Set(saved.map((g) => g.id));
        const newly = list.filter((g) => !savedIds.has(g.id));
        if (newly.length) {
          list = saved.concat(newly);
          localStorage.setItem("asps3_apps_v1", JSON.stringify(list));
        } else {
          list = saved;
        }
      }
    } catch (e) { /* تجاهل */ }
    return list;
  })();

  /* ---------- المفضلة ---------- */
  function loadFavs() {
    try { return new Set(JSON.parse(localStorage.getItem("asps3_favs") || "[]")); }
    catch (e) { return new Set(); }
  }
  let favs = loadFavs();
  function saveFavs() { try { localStorage.setItem("asps3_favs", JSON.stringify(Array.from(favs))); } catch (e) {} }

  /* ---------- أدوات ---------- */
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const norm = (s) => String(s || "").toLowerCase().replace(/[إأآ]/g, "ا").replace(/ة/g, "ه");
  const initialsOf = (title) => (title || "?").split(/[\s:]+/).filter(Boolean).slice(0, 2)
    .map((w) => w[0].toUpperCase()).join("") || "?";
  const validLinks = (g) => (g.links || []).filter((l) => l && l.url && l.url !== "#");
  /* الغلاف: صورة محلية مرفوعة من لوحة التحكم أولًا، ثم حقل cover، ثم assets/covers/<id>.jpg */
  const GH_BASE = "https://nnniiii547-spec.github.io/AS-PS3-Gaming/";
  function absAsset(p) {
    if (!p || /^https?:|^data:|^blob:/.test(p)) return p;
    return GH_BASE + String(p).replace(/^\.\//, "");
  }
  function coverFor(g) {
    try {
      const local = localStorage.getItem("asps3_cover_" + g.id);
      if (local) return local;
    } catch (e) { /* تجاهل */ }
    return absAsset(g.cover || `assets/covers/${g.id}.jpg`);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    return new Promise((resolve, reject) => {
      const ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy") ? resolve() : reject(new Error("copy failed")); }
      catch (e) { reject(e); }
      ta.remove();
    });
  }

  /* ---------- روابط الديسكورد في كل الصفحة ---------- */
  function applyDiscordLinks() {
    $$("[data-discord-link]").forEach((a) => { a.href = config.discordUrl || "#"; });
    $$("[data-request-channel]").forEach((a) => { a.href = config.requestChannelUrl || config.discordUrl || "#"; });
    $$("[data-telegram-link]").forEach((a) => { a.href = config.telegramUrl || "https://t.me/asps3gaming"; });
    $$("[data-youtube-link]").forEach((a) => { a.href = config.youtubeUrl || config.youtubeChannelUrl || "https://www.youtube.com/@Asps3gaming?sub_confirmation=1"; });
  }

  /* ---------- الفلاتر ---------- */
  const state = { query: "", genre: "الكل", region: "", sort: "default", favsOnly: false };

  function buildGenreChips() {
    const genres = ["الكل", ...Array.from(new Set(games.map((g) => g.genre).filter(Boolean)))];
    $("#genre-chips").innerHTML = genres.map((g) =>
      `<button type="button" class="chip${g === state.genre ? " active" : ""}" data-genre="${esc(g)}">${esc(g)}</button>`).join("");
    $$("#genre-chips .chip").forEach((chip) => chip.addEventListener("click", () => {
      state.genre = chip.dataset.genre;
      $$("#genre-chips .chip").forEach((c) => c.classList.toggle("active", c === chip));
      render();
    }));
  }

  function currentList() {
    let list = games.filter((g) => {
      if (state.genre !== "الكل" && g.genre !== state.genre) return false;
      if (state.region && g.region !== state.region) return false;
      if (state.favsOnly && !favs.has(g.id)) return false;
      if (state.query) {
        const hay = norm([g.title, g.titleAr, g.genre, g.desc, g.region].join(" "));
        if (!hay.includes(norm(state.query))) return false;
      }
      return true;
    });
    if (state.sort === "title") list.sort((a, b) => a.title.localeCompare(b.title));
    if (state.sort === "year-desc") list.sort((a, b) => (b.year || 0) - (a.year || 0));
    if (state.sort === "year-asc") list.sort((a, b) => (a.year || 0) - (b.year || 0));
    return list;
  }

  /* ---------- عرض البطاقات ---------- */
  function cardHTML(g) {
    const has = validLinks(g).length > 0;
    const coverSrc = coverFor(g);
    return `<article class="card">
      <div class="cover" style="--h:${Number(g.hue) || 210}">
        <span class="initials" dir="ltr">${esc(initialsOf(g.title))}</span>
        <img class="cover-img blur" src="${esc(coverSrc)}" alt="" aria-hidden="true" loading="eager" decoding="async" onerror="this.remove()">
        <img class="cover-img main" src="${esc(coverSrc)}" alt="${esc(g.title)}" loading="eager" decoding="async" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='${GH_BASE}assets/covers/${esc(g.id)}.svg'}else{this.remove()}">
        <span class="badge${has ? " ok" : ""}">${has ? "الرابط جاهز" : "بانتظار الرابط"}</span>
        <button class="fav${favs.has(g.id) ? " on" : ""}" data-fav="${esc(g.id)}" aria-label="المفضلة" title="أضف إلى المفضلة">★</button>
      </div>
      <div class="card-body">
        <h3><span dir="ltr">${esc(g.title)}</span>${g.titleAr ? ` <span class="ar">— ${esc(g.titleAr)}</span>` : ""}</h3>
        <div class="meta">
          ${g.genre ? `<span>${esc(g.genre)}</span>` : ""}
          ${g.year ? `<span>${esc(g.year)}</span>` : ""}
          ${g.size ? `<span>${esc(g.size)}</span>` : ""}
          ${g.region ? `<span dir="ltr">${esc(g.region)}</span>` : ""}
        </div>
        <p>${esc((g.desc || "").slice(0, 130))}${(g.desc || "").length > 130 ? "…" : ""}</p>
        <div class="card-actions">
          <button class="btn primary small" data-open="${esc(g.id)}" style="flex:1">التفاصيل والتحميل</button>
        </div>
      </div>
    </article>`;
  }

  function renderStats() {
    $("#stat-games").textContent = games.length;
    $("#stat-genres").textContent = new Set(games.map((g) => g.genre)).size;
    $("#stat-favs").textContent = favs.size;
  }

  function render() {
    const list = currentList();
    $("#games-grid").innerHTML = list.map(cardHTML).join("");
    $("#games-empty").hidden = list.length > 0;
    $("#results-info").textContent =
      `عرض ${list.length} من ${games.length} لعبة` +
      (state.query ? ` — نتائج البحث عن «${state.query}»` : "");
    renderStats();
    $$("#games-grid [data-open]").forEach((b) => b.addEventListener("click", () => openGame(b.dataset.open)));
    $$("#games-grid [data-fav]").forEach((b) => b.addEventListener("click", () => {
      const id = b.dataset.fav;
      favs.has(id) ? favs.delete(id) : favs.add(id);
      saveFavs(); render(); renderApps();
    }));
  }

  /* ---------- خانة التطبيقات والمحاكيات ---------- */
  function renderApps() {
    const box = $("#apps-grid");
    if (!box) return;
    box.innerHTML = apps.map(cardHTML).join("");
    box.querySelectorAll("[data-open]").forEach((b) => b.addEventListener("click", () => openGame(b.dataset.open)));
    box.querySelectorAll("[data-fav]").forEach((b) => b.addEventListener("click", () => {
      const id = b.dataset.fav;
      favs.has(id) ? favs.delete(id) : favs.add(id);
      saveFavs(); render(); renderApps();
    }));
  }

  /* ---------- نافذة تفاصيل اللعبة ---------- */
  const modal = $("#game-modal");
  function openGame(id) {
    const g = games.find((x) => x.id === id) || apps.find((x) => x.id === id);
    if (!g) return;
    const cover = $("#modal-cover");
    cover.style.setProperty("--h", Number(g.hue) || 210);
    const coverImg = $("#modal-cover-img");
    delete coverImg.dataset.fb;
    coverImg.onerror = () => {
      if (!coverImg.dataset.fb) { coverImg.dataset.fb = "1"; coverImg.src = absAsset(`assets/covers/${g.id}.svg`); }
      else coverImg.hidden = true;
    };
    coverImg.src = coverFor(g);
    coverImg.alt = g.title || "";
    coverImg.hidden = false;
    const coverBlur = $("#modal-cover-blur");
    coverBlur.onerror = () => { coverBlur.hidden = true; };
    coverBlur.src = coverImg.src;
    coverBlur.hidden = false;
    $("#modal-initials").textContent = initialsOf(g.title);
    const has = validLinks(g).length > 0;
    const badge = $("#modal-badge");
    badge.textContent = has ? "الرابط جاهز" : "بانتظار الرابط";
    badge.className = "badge" + (has ? " ok" : "");
    $("#modal-title").innerHTML = `<span dir="ltr">${esc(g.title)}</span>`;
    $("#modal-title-ar").textContent = g.titleAr || "";
    $("#modal-desc").textContent = g.desc || "";
    /* تُعرض فقط المعلومات المذكورة فعليًا للعبة — لا خانات فارغة بـ«—» */
    $("#modal-info").innerHTML = [
      ["النوع", g.genre], ["سنة الإصدار", g.year], ["الحجم التقريبي", g.size],
      ["المنطقة", g.region], ["عدد اللاعبين", g.players]
    ].filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== "")
     .map(([k, v]) => `<div><b>${esc(k)}</b><span>${esc(v)}</span></div>`).join("");

    /* فيديو طريقة التحميل — فقط إن وُجد للعبة/التطبيق، ويظهر قبل روابط التحميل */
    const vidUrl = g.video || (window.AS_VIDEOS || {})[g.id] || "";
    const vidBox = $("#modal-video");
    const vidMatch = vidUrl.match(/(?:v=|youtu\.be\/|embed\/)([\w-]{6,})/);
    if (vidUrl && vidMatch) {
      vidBox.innerHTML = `<h4>طريقة التحميل (فيديو)</h4><div class="video-wrap"><iframe src="https://www.youtube.com/embed/${esc(vidMatch[1])}" title="طريقة تحميل ${esc(g.title)}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div><p class="hint" style="margin-top:8px"><a href="${esc(vidUrl)}" target="_blank" rel="noopener">مشاهدة الفيديو على يوتيوب</a></p>`;
    } else {
      vidBox.innerHTML = "";
    }

    const linksBox = $("#modal-links");
    const noBox = $("#modal-nolinks");
    if (has) {
      noBox.innerHTML = "";
      linksBox.innerHTML = validLinks(g).map((l, i) => `<div class="link-row">
        <span><span class="lab">${esc(l.label || ("رابط " + (i + 1)))}</span>
        ${l.host ? `<span class="host"> — ${esc(l.host)}</span>` : ""}
        ${l.size ? `<span class="host"> · ${esc(l.size)}</span>` : ""}</span>
        <span class="sp"></span>
        <button class="btn ghost small" data-copy="${esc(l.url)}">نسخ الرابط</button>
        <button class="btn primary small" type="button" data-download="${esc(l.url)}" data-label="${esc(l.label || "")}" data-game="${esc(g.id)}">تحميل</button>
      </div>`).join("");
      linksBox.querySelectorAll("[data-copy]").forEach((b) => b.addEventListener("click", async () => {
        try { await copyText(b.dataset.copy); b.textContent = "تم النسخ ✓"; setTimeout(() => (b.textContent = "نسخ الرابط"), 1600); }
        catch (e) { b.textContent = "انسخ يدويًا"; }
      }));
      linksBox.querySelectorAll("[data-download]").forEach((b) => b.addEventListener("click", () => showSubGate(b.dataset.download, b.dataset.label, b.dataset.game)));
    } else {
      linksBox.innerHTML = "";
      noBox.innerHTML = `<div class="note" style="margin-top:14px">
        رابط التحميل لهذه اللعبة لم يُنشر بعد. اضغط «اطلب في الديسكورد» بالأسفل
        وسنضيف الرابط هنا فور توفره.
      </div>`;
    }
    modal.hidden = false;
    document.body.style.overflow = "hidden";
  }
  function closeGame() { modal.hidden = true; document.body.style.overflow = ""; }
  $("#modal-close").addEventListener("click", closeGame);
  $("#modal-close-2").addEventListener("click", closeGame);
  modal.addEventListener("click", (e) => { if (e.target === modal) closeGame(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { if (gate && !gate.hidden) hideGate(); else if (!modal.hidden) closeGame(); } });

  /* ---------- نافذة الاشتراك قبل تحميل اللعبة (مرة واحدة للعبة كاملة) ----------
     أول جزء يُحمَّل من لعبة يعرض «يرجى الاشتراك في قناتنا» ويفتح يوتيوب.
     عند رجوع الزائر لهذه الصفحة نحاول فتح الرابط تلقائيًا،
     وإن منع المتصفح الفتح التلقائي يظهر زر «اشتركت — افتح الرابط» المباشر.
     بعد الفتح تُفتح اللعبة في القائمة فتُحمَّل بقية أجزائها مباشرة دون إعادة النافذة. */
  const gate = $("#sub-gate");
  let pendingDownload = null;
  let pendingGame = "";
  let subOpened = false;

  /* ألعاب فُتحت بعد الاشتراك مرة واحدة: باقي أجزاء نفس اللعبة
     تفتح مباشرة دون إعادة نافذة الاشتراك (النافذة قبل اللعبة كاملة، لا قبل كل جزء). */
  let unlockedGames;
  try { unlockedGames = new Set(JSON.parse(localStorage.getItem("asps3_unlocked_v1") || "[]")); }
  catch (e) { unlockedGames = new Set(); }
  function unlockGame(id) {
    if (!id || unlockedGames.has(id)) return;
    unlockedGames.add(id);
    try { localStorage.setItem("asps3_unlocked_v1", JSON.stringify(Array.from(unlockedGames))); } catch (e) {}
  }

  function finishDownload(viaAuto) {
    if (!pendingDownload) return false;
    const url = pendingDownload;
    const gid = pendingGame;
    pendingDownload = null; pendingGame = ""; subOpened = false;
    $("#sub-status").textContent = "شكرًا لاشتراكك! جارٍ فتح رابط التحميل…";
    let opened = null;
    if (viaAuto) { try { opened = window.open(url, "_blank", "noopener"); } catch (e) { opened = null; } }
    if (!viaAuto || opened) {
      unlockGame(gid);
      setTimeout(() => { gate.hidden = true; }, viaAuto ? 900 : 250);
      return true;
    }
    /* المتصفح منع الفتح التلقائي — أظهر زر الرابط المباشر */
    pendingDownload = url; pendingGame = gid;
    const cont = $("#sub-continue");
    cont.href = url; cont.hidden = false;
    $("#sub-status").textContent = "اشترك في القناة ثم اضغط زر «اشتركت — افتح رابط التحميل الآن».";
    return false;
  }

  function showSubGate(url, label, gameId) {
    /* اللعبة فُتحت بعد الاشتراك من قبل — بقية الأجزاء مباشرة */
    if (gameId && unlockedGames.has(gameId)) { window.open(url, "_blank", "noopener"); return; }
    pendingDownload = url; pendingGame = gameId || ""; subOpened = false;
    $("#sub-open").href = config.youtubeUrl || config.youtubeChannelUrl || "https://www.youtube.com/@Asps3gaming?sub_confirmation=1";
    const cont = $("#sub-continue");
    cont.href = url; cont.hidden = true;
    $("#sub-game").textContent = label ? ("الرابط المطلوب: " + label) : "";
    $("#sub-status").textContent = "اضغط زر الاشتراك بالأسفل، وعند رجوعك إلى هنا سيفتح رابط التحميل تلقائيًا.";
    gate.hidden = false;
  }
  function hideGate() { pendingDownload = null; pendingGame = ""; subOpened = false; gate.hidden = true; }

  $("#sub-open").addEventListener("click", () => {
    subOpened = true;
    $("#sub-status").textContent = "فتحنا لك قناة اليوتيوب في تبويب جديد — اشترك ثم ارجع إلى هذه الصفحة وسيفتح الرابط تلقائيًا.";
  });
  $("#sub-continue").addEventListener("click", () => {
    unlockGame(pendingGame);
    pendingDownload = null; pendingGame = ""; subOpened = false;
    setTimeout(() => { gate.hidden = true; }, 300);
  });
  $("#sub-cancel").addEventListener("click", hideGate);
  gate.addEventListener("click", (e) => { if (e.target === gate) hideGate(); });

  function onReturnToSite() {
    if (gate.hidden || !pendingDownload || !subOpened) return;
    finishDownload(true);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") onReturnToSite();
  });
  window.addEventListener("focus", onReturnToSite);

  /* ---------- البحث والفلاتر ---------- */
  $("#hero-search-form").addEventListener("submit", (e) => {
    e.preventDefault();
    state.query = $("#hero-search").value.trim();
    render();
    document.querySelector("#games").scrollIntoView({ behavior: "smooth" });
  });
  $("#hero-search").addEventListener("input", (e) => { state.query = e.target.value.trim(); render(); });
  $("#region-filter").addEventListener("change", (e) => { state.region = e.target.value; render(); });
  $("#sort-select").addEventListener("change", (e) => { state.sort = e.target.value; render(); });
  $("#favs-only").addEventListener("change", (e) => { state.favsOnly = e.target.checked; render(); });

  /* ---------- تشغيل ---------- */
  applyDiscordLinks();
  buildGenreChips();
  render();
  renderApps();
})();
