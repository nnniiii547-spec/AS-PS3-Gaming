/* AS PS3 Gaming — لوحة التحكم (تخزين محلي في المتصفح)
   تدير الألعاب والتطبيقات معًا: الاسم، النوع، الوصف، روابط التحميل،
   رابط فيديو طريقة التحميل (اختياري)، صورة الغلاف (رابط أو رفع ملف)،
   السنة، الحجم، المنطقة، عدد اللاعبين.
   للنشر الدائم: «تصدير data.js» ثم استبدال js/data.js بالملف المصدّر. */
(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const slug = (t) => (t || "game").toLowerCase().trim()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || ("item-" + Date.now());

  /* ---------- تحميل/حفظ القوائم ---------- */
  function loadList(key, seed) {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "null");
      if (Array.isArray(saved)) return saved;
    } catch (e) { /* تجاهل */ }
    return (seed || []).map((g) => JSON.parse(JSON.stringify(g)));
  }
  function saveList(key, arr) { try { localStorage.setItem(key, JSON.stringify(arr)); } catch (e) {} }

  let games = loadList("asps3_games_v2", window.SEED_GAMES);
  let apps = loadList("asps3_apps_v1", window.SEED_APPS);
  function saveGames() { saveList("asps3_games_v2", games); }
  function saveApps() { saveList("asps3_apps_v1", apps); }
  function listOf(kind) { return kind === "app" ? apps : games; }

  /* ---------- أغلفة محلية مرفوعة من اللوحة ---------- */
  const coverKey = (id) => "asps3_cover_" + id;
  function localCover(id) { try { return localStorage.getItem(coverKey(id)) || ""; } catch (e) { return ""; } }
  function setLocalCover(id, dataUrl) { try { localStorage.setItem(coverKey(id), dataUrl); } catch (e) {} }
  function clearLocalCover(id) { try { localStorage.removeItem(coverKey(id)); } catch (e) {} }

  function loadConfig() {
    const cfg = Object.assign({}, window.AS_CONFIG || {});
    try { Object.assign(cfg, JSON.parse(localStorage.getItem("asps3_config") || "null") || {}); } catch (e) {}
    return cfg;
  }

  /* ---------- إعدادات الديسكورد ---------- */
  const cfg = loadConfig();
  $("#cfg-discord").value = cfg.discordUrl || "";
  $("#cfg-webhook").value = cfg.discordWebhookUrl || "";
  $("#cfg-save").addEventListener("click", () => {
    const next = Object.assign({}, cfg, {
      discordUrl: $("#cfg-discord").value.trim(),
      discordWebhookUrl: $("#cfg-webhook").value.trim()
    });
    try { localStorage.setItem("asps3_config", JSON.stringify(next)); } catch (e) {}
    const msg = $("#cfg-msg");
    msg.textContent = "تم حفظ إعدادات الديسكورد. افتح الموقع الرئيسي لترى الأزرار محدّثة.";
    msg.hidden = false;
    setTimeout(() => (msg.hidden = true), 4000);
  });

  /* ---------- الروابط: سطر لكل رابط بصيغة الاسم | الرابط | الحجم | المضيف ---------- */
  function parseLinks(text) {
    return String(text || "").split("\n").map((l) => l.trim()).filter(Boolean).map((line) => {
      const p = line.split("|").map((x) => x.trim());
      return { label: p[0] || "رابط تحميل", url: p[1] || "", size: p[2] || "", host: p[3] || "" };
    }).filter((l) => l.url);
  }
  function linksToText(links) {
    return (links || []).map((l) => [l.label, l.url, l.size, l.host].map((x) => x || "").join(" | ").replace(/(\s*\|\s*)+$/, "")).join("\n");
  }

  /* ---------- معاينة الغلاف ---------- */
  let pendingCoverData = null;
  function updateCoverPreview(item) {
    const img = $("#f-cover-preview");
    const src = pendingCoverData || (item ? (localCover(item.id) || item.cover || `assets/covers/${item.id}.jpg`) : "");
    if (src) { img.src = src; img.hidden = false; $("#f-cover-remove").hidden = false; }
    else { img.hidden = true; $("#f-cover-remove").hidden = true; }
  }
  $("#f-cover-file").addEventListener("change", async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const bmp = await createImageBitmap(file);
      const max = 900;
      const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bmp.width * scale);
      canvas.height = Math.round(bmp.height * scale);
      canvas.getContext("2d").drawImage(bmp, 0, 0, canvas.width, canvas.height);
      pendingCoverData = canvas.toDataURL("image/jpeg", 0.85);
      $("#f-cover").value = "";
      updateCoverPreview(null);
    } catch (err) {
      const reader = new FileReader();
      reader.onload = () => { pendingCoverData = String(reader.result || ""); updateCoverPreview(null); };
      reader.readAsDataURL(file);
    }
    e.target.value = "";
  });
  $("#f-cover-remove").addEventListener("click", () => {
    pendingCoverData = null;
    const id = $("#f-id").value.trim();
    if (id) clearLocalCover(id);
    $("#f-cover").value = "";
    updateCoverPreview(null);
    $("#f-cover-remove").hidden = true;
    $("#f-cover-preview").hidden = true;
  });

  /* ---------- قائمة العناصر ---------- */
  function renderList() {
    const filter = $("#list-filter") ? $("#list-filter").value : "all";
    $("#games-count").textContent = `${games.length} لعبة • ${apps.length} تطبيق`;
    $("#genres-list").innerHTML = Array.from(new Set(
      games.concat(apps).map((g) => g.genre).filter(Boolean)))
      .map((g) => `<option value="${esc(g)}">`).join("");

    const rows = [];
    if (filter === "all" || filter === "game") games.forEach((g) => rows.push({ item: g, kind: "game", kindLabel: "لعبة" }));
    if (filter === "all" || filter === "app") apps.forEach((g) => rows.push({ item: g, kind: "app", kindLabel: "تطبيق" }));

    $("#games-tbody").innerHTML = rows.map(({ item: g, kindLabel, kind }) => `<tr>
      <td><b dir="ltr">${esc(g.title)}</b>${g.titleAr ? `<br><span style="color:var(--muted)">${esc(g.titleAr)}</span>` : ""}</td>
      <td><span class="chip" style="cursor:default">${esc(kindLabel)}</span></td>
      <td>${esc(g.genre || "—")}</td>
      <td>${(g.links || []).filter((l) => l.url && l.url !== "#").length}${g.video || (window.AS_VIDEOS || {})[g.id] ? " + فيديو" : ""}</td>
      <td style="white-space:nowrap">
        <button class="btn ghost small" data-edit="${esc(g.id)}" data-kind="${kind}" type="button">تعديل</button>
        <button class="btn ghost small" data-del="${esc(g.id)}" data-kind="${kind}" type="button">حذف</button>
      </td></tr>`).join("") ||
      `<tr><td colspan="5" style="color:var(--muted)">لا توجد عناصر هنا بعد — أضف أول عنصر من النموذج أعلاه.</td></tr>`;

    document.querySelectorAll("[data-edit]").forEach((b) => b.addEventListener("click", () => fillForm(b.dataset.kind, b.dataset.edit)));
    document.querySelectorAll("[data-del]").forEach((b) => b.addEventListener("click", () => {
      const item = listOf(b.dataset.kind).find((x) => x.id === b.dataset.del);
      if (item && confirm(`حذف «${item.title}» نهائيًا من هذه النسخة المحلية؟`)) {
        const arr = listOf(b.dataset.kind);
        arr.splice(arr.indexOf(item), 1);
        clearLocalCover(item.id);
        if (b.dataset.kind === "app") saveApps(); else saveGames();
        if ($("#f-id").value === item.id) resetForm();
        renderList();
      }
    }));
  }
  if ($("#list-filter")) $("#list-filter").addEventListener("change", renderList);

  /* ---------- النموذج ---------- */
  const val = (id) => document.querySelector(id).value;
  function resetForm() {
    $("#game-form").reset();
    $("#f-id").value = ""; $("#f-kind").value = "game"; $("#f-hue").value = 210;
    $("#f-error").hidden = true;
    pendingCoverData = null;
    $("#f-cover-preview").hidden = true;
    $("#f-cover-remove").hidden = true;
  }
  $("#f-reset").addEventListener("click", resetForm);

  function fillForm(kind, id) {
    const g = listOf(kind).find((x) => x.id === id);
    if (!g) return;
    $("#f-id").value = g.id;
    $("#f-kind").value = kind;
    $("#f-title").value = g.title || "";
    $("#f-titleAr").value = g.titleAr || "";
    $("#f-genre").value = g.genre || "";
    $("#f-year").value = g.year || "";
    $("#f-size").value = g.size || "";
    $("#f-region").value = ["EU", "US", "JP", "ALL"].includes(g.region) ? g.region : "EU";
    $("#f-players").value = g.players || "";
    $("#f-cover").value = g.cover || `assets/covers/${g.id}.jpg`;
    $("#f-video").value = g.video || (window.AS_VIDEOS || {})[g.id] || "";
    $("#f-hue").value = typeof g.hue === "number" ? g.hue : 210;
    $("#f-desc").value = g.desc || "";
    $("#f-links").value = linksToText(g.links);
    pendingCoverData = null;
    updateCoverPreview(g);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  $("#game-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const err = $("#f-error"); err.hidden = true;
    const title = val("#f-title").trim(), genre = val("#f-genre").trim();
    if (!title || !genre) {
      err.textContent = "اسم اللعبة/التطبيق والنوع مطلوبان.";
      err.hidden = false; return;
    }
    const kind = val("#f-kind");
    const editId = val("#f-id").trim();
    const id = editId || slug(title) + "-" + Date.now().toString(36).slice(-4);

    if (pendingCoverData) setLocalCover(id, pendingCoverData);

    const item = {
      id,
      title, titleAr: val("#f-titleAr").trim(), genre,
      year: parseInt(val("#f-year"), 10) || "",
      size: val("#f-size").trim(), region: val("#f-region"),
      players: val("#f-players").trim(),
      cover: pendingCoverData ? "" : val("#f-cover").trim(),
      video: val("#f-video").trim(),
      hue: parseInt(val("#f-hue"), 10) || 210,
      desc: val("#f-desc").trim(), links: parseLinks(val("#f-links"))
    };

    const target = listOf(kind);
    const other = listOf(kind === "app" ? "game" : "app");
    const otherIdx = other.findIndex((g) => g.id === id);
    if (otherIdx >= 0) other.splice(otherIdx, 1); // نقل العنصر بين ألعاب/تطبيقات عند تغيير النوع أثناء التعديل
    const idx = target.findIndex((g) => g.id === id);
    if (idx >= 0) target[idx] = item; else target.push(item);
    saveGames(); saveApps();
    resetForm(); renderList();
  });

  /* ---------- تصدير / استيراد / إعادة ---------- */
  function download(content, filename, type) {
    const blob = content instanceof Blob ? content : new Blob([content], { type: type || "application/octet-stream" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = filename; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function cloneForExport(item) {
    const c = JSON.parse(JSON.stringify(item));
    const local = localCover(item.id);
    if (local) c.cover = local;
    else if (!c.cover) delete c.cover;
    if (!c.video) {
      const mv = (window.AS_VIDEOS || {})[item.id];
      if (mv) c.video = mv;
    }
    if (!c.video) delete c.video;
    return c;
  }

  $("#export-btn").addEventListener("click", () =>
    download(new Blob([JSON.stringify(games.map(cloneForExport), null, 2)], { type: "application/json;charset=utf-8" }), "games.json"));
  $("#export-apps-btn").addEventListener("click", () =>
    download(new Blob([JSON.stringify(apps.map(cloneForExport), null, 2)], { type: "application/json;charset=utf-8" }), "apps.json"));

  /* تصدير js/data.js جاهز: استبدل به js/data.js في مجلد المشروع فيُنشَر كل شيء دفعة واحدة */
  $("#export-datajs-btn").addEventListener("click", () => {
    const all = games.concat(apps).map(cloneForExport);
    const videos = {};
    all.forEach((it) => { if (it.video) videos[it.id] = it.video; });
    const stamp = new Date().toLocaleString("ar");
    const content =
      "/* AS PS3 Gaming — بيانات الموقع (مصدّرة من لوحة التحكم بتاريخ " + stamp + ")\n" +
      "   الألعاب والروابط والفيديوهات والأغلفة المرفوعة في هذا الملف. استبدل به js/data.js */\n" +
      "window.AS_CONFIG = " + JSON.stringify(loadConfig(), null, 2) + ";\n\n" +
      "window.SEED_GAMES = " + JSON.stringify(games.map(cloneForExport), null, 2) + ";\n\n" +
      "window.SEED_APPS = " + JSON.stringify(apps.map(cloneForExport), null, 2) + ";\n\n" +
      "window.AS_VIDEOS = " + JSON.stringify(videos, null, 2) + ";\n";
    download(content, "data.js", "text/javascript;charset=utf-8");
  });

  $("#import-file").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        const applyVideos = (arr) => arr.forEach((it) => {
          const mv = data.videos && data.videos[it.id];
          if (mv && !it.video) it.video = mv;
        });
        if (Array.isArray(data)) {
          if (val("#f-kind") === "app") { apps = data; saveApps(); }
          else { games = data; saveGames(); }
        } else if (data && typeof data === "object") {
          if (Array.isArray(data.games)) { games = data.games; applyVideos(games); saveGames(); }
          if (Array.isArray(data.apps)) { apps = data.apps; applyVideos(apps); saveApps(); }
          if (!Array.isArray(data.games) && !Array.isArray(data.apps)) throw new Error("bad shape");
        } else throw new Error("bad shape");
        resetForm(); renderList();
        alert("تم الاستيراد بنجاح.");
      } catch (err) { alert("ملف غير صالح. استخدم ملفًا مصدّرًا من هذه اللوحة (games.json / apps.json)."); }
    };
    reader.readAsText(file);
    e.target.value = "";
  });

  $("#reset-btn").addEventListener("click", () => {
    if (!confirm("استرجاع الألعاب والتطبيقات الافتراضية؟ ستفقد تعديلاتك المحلية في هذه اللوحة.")) return;
    games = (window.SEED_GAMES || []).map((g) => JSON.parse(JSON.stringify(g)));
    apps = (window.SEED_APPS || []).map((g) => JSON.parse(JSON.stringify(g)));
    try {
      localStorage.removeItem("asps3_games_v2");
      localStorage.removeItem("asps3_apps_v1");
      Object.keys(localStorage).filter((k) => k.startsWith("asps3_cover_")).forEach((k) => localStorage.removeItem(k));
    } catch (e) {}
    resetForm(); renderList();
  });

  /* ---------- النشر المباشر على GitHub ---------- */
  const GH_OWNER = "nnniiii547-spec";
  const GH_REPO = "AS-PS3-Gaming";
  const GH_BRANCH = "main";
  const GH_API = "https://api.github.com/repos/" + GH_OWNER + "/" + GH_REPO + "/contents/";

  function b64encodeText(text) {
    const bytes = new TextEncoder().encode(text);
    let bin = "";
    const CHUNK = 0x8000;
    for (let i = 0; i < bytes.length; i += CHUNK) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
    }
    return btoa(bin);
  }
  function b64OfDataUrl(dataUrl) {
    const comma = dataUrl.indexOf(",");
    return comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
  }
  async function ghPutFile(token, path, base64Content, message) {
    const url = GH_API + path.split("/").map(encodeURIComponent).join("/") + "?ref=" + GH_BRANCH;
    let sha = null;
    const head = await fetch(url, { headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json" } });
    if (head.status === 200) {
      const j = await head.json();
      sha = j.sha || null;
    } else if (head.status !== 404) {
      const t = await head.text();
      throw new Error("GitHub " + head.status + ": " + t.slice(0, 160));
    }
    const body = { message: message, content: base64Content, branch: GH_BRANCH };
    if (sha) body.sha = sha;
    const res = await fetch(GH_API + path.split("/").map(encodeURIComponent).join("/"), {
      method: "PUT",
      headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    if (!res.ok) {
      const t = await res.text();
      throw new Error("GitHub " + res.status + ": " + t.slice(0, 200));
    }
    return res.json();
  }
  function coverDataOf(item) {
    const local = localCover(item.id);
    if (local) return local;
    if (item && typeof item.cover === "string" && item.cover.indexOf("data:") === 0) return item.cover;
    return "";
  }
  function buildPublishDataJs() {
    const fixItem = (item) => {
      const c = JSON.parse(JSON.stringify(item));
      const local = coverDataOf(item);
      if (local) c.cover = "assets/covers/" + item.id + ".jpg";
      else if (c.cover && !/^https?:\/\//i.test(c.cover) && String(c.cover).indexOf("assets/") !== 0) delete c.cover;
      if (!c.video) {
        const mv = (window.AS_VIDEOS || {})[item.id];
        if (mv) c.video = mv;
      }
      if (!c.video) delete c.video;
      return c;
    };
    const pubGames = games.map(fixItem);
    const pubApps = apps.map(fixItem);
    const videos = {};
    pubGames.concat(pubApps).forEach((it) => { if (it.video) videos[it.id] = it.video; });
    const stamp = new Date().toLocaleString("ar");
    return (
      "/* AS PS3 Gaming — بيانات الموقع (منشورة من لوحة التحكم بتاريخ " + stamp + ") */\n" +
      "window.AS_CONFIG = " + JSON.stringify(loadConfig(), null, 2) + ";\n\n" +
      "window.SEED_GAMES = " + JSON.stringify(pubGames, null, 2) + ";\n\n" +
      "window.SEED_APPS = " + JSON.stringify(pubApps, null, 2) + ";\n\n" +
      "window.AS_VIDEOS = " + JSON.stringify(videos, null, 2) + ";\n"
    );
  }

  const publishBtn = $("#publish-btn");
  if (publishBtn) {
    try {
      const savedToken = localStorage.getItem("asps3_gh_token") || "";
      if (savedToken) $("#gh-token").value = savedToken;
    } catch (e) { /* تجاهل */ }
    publishBtn.addEventListener("click", async () => {
      const msg = $("#publish-msg");
      const show = (text, ok) => {
        msg.textContent = text;
        msg.className = "note " + (ok ? "ok" : "err");
        msg.hidden = false;
      };
      const token = ($("#gh-token").value || "").trim();
      if (!token) { show("الصق توكن GitHub أولًا (Contents: Read and write لهذا المستودع فقط).", false); return; }
      try { localStorage.setItem("asps3_gh_token", token); } catch (e) { /* تجاهل */ }
      publishBtn.disabled = true;
      show("جارٍ النشر على GitHub...", true);
      try {
        let uploaded = 0;
        for (const item of games.concat(apps)) {
          const local = coverDataOf(item);
          if (!local) continue;
          await ghPutFile(token, "assets/covers/" + item.id + ".jpg", b64OfDataUrl(local), "panel: cover " + item.id);
          uploaded++;
        }
        await ghPutFile(token, "js/data.js", b64encodeText(buildPublishDataJs()), "panel: publish data.js");
        show("تم النشر بنجاح" + (uploaded ? " (رفع " + uploaded + " صورة غلاف)" : "") + ". قد يستغرق ظهوره على المدونة دقيقة أو دقيقتين.", true);
      } catch (err) {
        show("فشل النشر: " + err.message + " — تأكد من أن التوكن له صلاحية Contents: Read and write على مستودع AS-PS3-Gaming.", false);
      } finally {
        publishBtn.disabled = false;
      }
    });
  }

  renderList();
})();
