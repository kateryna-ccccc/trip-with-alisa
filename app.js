// Логіка сайту. Дані лежать у Supabase: таблиця tasks + bucket photos.
(() => {
  const cfg = window.APP_CONFIG || {};
  const $ = (id) => document.getElementById(id);
  const status = $("status");

  if (!window.supabase || !cfg.SUPABASE_URL || cfg.SUPABASE_URL.includes("YOUR-PROJECT")) {
    status.textContent = "Заповни config.js: адресу й ключ Supabase.";
    return;
  }
  if (cfg.TITLE) { $("title").textContent = cfg.TITLE; document.title = cfg.TITLE; }

  const sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);

  let me = null;          // пошта того, хто увійшов
  let tasks = [];         // усі справи
  let names = {};         // пошта → ім'я (з таблиці allowed_users)
  let urls = {};          // photo_path → тимчасове посилання на фото
  let cur = null;         // справа, відкрита у вікні
  let pendingFile = null; // нове фото, ще не збережене
  let delArm = false;     // перше натискання «Видалити» лише питає
  let channel = null;

  // ───────── допоміжне ─────────
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const fmt = (t) => t ? new Date(t).toLocaleDateString("uk-UA", { day: "numeric", month: "short" }) : "";
  const who = (email) => names[(email || "").toLowerCase()] || "";
  // кожен полароїд трохи нахилений, але завжди однаково
  const tilt = (id) => { let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) | 0; return ((Math.abs(h) % 7) - 3) * 0.8; };

  // ───────── вхід ─────────
  $("loginf").onsubmit = async (e) => {
    e.preventDefault();
    const email = $("email").value.trim();
    $("loginerr").textContent = "";
    if (!/^\S+@\S+\.\S+$/.test(email)) { $("loginerr").textContent = "Схоже, в пошті помилка."; return; }
    const btn = e.submitter; btn.disabled = true;
    const { error } = await sb.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: location.origin + location.pathname },
    });
    btn.disabled = false;
    $("loginerr").textContent = error ? "Не вдалося надіслати. Спробуй за хвилину." : "";
    if (!error) status.textContent = "Готово! Перевір пошту й відкрий посилання з листа.";
  };
  $("logout").onclick = () => sb.auth.signOut();

  sb.auth.onAuthStateChange((_ev, session) => {
    const email = session?.user?.email || null;
    if (email === me) return;
    me = email;
    if (me) start(); else stop();
  });

  function stop() {
    if (channel) { sb.removeChannel(channel); channel = null; }
    tasks = []; urls = {};
    $("app").hidden = true; $("logout").hidden = true; $("login").hidden = false;
    status.textContent = "";
  }

  async function start() {
    $("login").hidden = true; $("logout").hidden = false;
    status.textContent = "Завантажую…";
    const { data: people, error } = await sb.from("allowed_users").select("email,name");
    if (error || !people?.length) {
      status.textContent = "У цієї пошти немає доступу. Попроси додати її в список.";
      return;
    }
    names = Object.fromEntries(people.map((p) => [p.email.toLowerCase(), p.name]));
    $("app").hidden = false;
    await load();
    // живе оновлення: зміни від Аліси з'являються одразу
    channel = sb.channel("tasks")
      .on("postgres_changes", { event: "*", schema: "public", table: "tasks" }, () => load())
      .subscribe();
  }

  // ───────── дані ─────────
  async function load() {
    const { data, error } = await sb.from("tasks").select("*").order("created_at");
    if (error) { status.textContent = "Не вдалося завантажити список. Перевір інтернет."; return; }
    tasks = data;
    status.textContent = "";
    // тимчасові посилання на фото (діють годину), лише для нових
    const need = tasks.map((t) => t.photo_path).filter((p) => p && !urls[p]);
    if (need.length) {
      const { data: signed } = await sb.storage.from("photos").createSignedUrls(need, 3600);
      (signed || []).forEach((s) => { if (s.signedUrl) urls[s.path] = s.signedUrl; });
    }
    render();
    if (cur) { const n = tasks.find((t) => t.id === cur.id); if (!n) closeSheet(); }
  }

  // ───────── малювання ─────────
  function render() {
    const done = tasks.filter((t) => t.done).length, total = tasks.length;
    const p = total ? Math.round((done / total) * 100) : 0;
    $("cnt").textContent = done + " з " + total;
    $("pct").textContent = p + "%";
    $("bar").style.width = p + "%";
    $("barw").setAttribute("aria-valuenow", p);
    $("empty").hidden = total > 0;

    $("grid").replaceChildren(...tasks.map((t) => {
      const c = el("div", "pol" + (t.done ? "" : " todo"));
      c.tabIndex = 0; c.setAttribute("role", "button");
      c.setAttribute("aria-label", t.title + (t.done ? ", зроблено" : ", ще не зроблено"));
      c.style.transform = `rotate(${tilt(t.id)}deg)`;

      const ph = el("div", "ph");
      const u = t.photo_path && urls[t.photo_path];
      if (t.done && u) { const im = new Image(); im.src = u; im.alt = t.title; im.loading = "lazy"; ph.append(im); }
      else if (t.done) ph.append(el("span", "hw", "✓"));
      else ph.append(el("span", null, "+"));
      c.append(ph, el("div", "cap", t.title));

      if (t.done) {
        const w = el("div", "who");
        w.append(el("span", null, fmt(t.done_at)), el("span", null, who(t.done_by)));
        c.append(w);
      }
      c.onclick = () => openSheet(t.id);
      c.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openSheet(t.id); } };
      return c;
    }));
  }

  // ───────── додати справу ─────────
  $("addf").onsubmit = async (e) => {
    e.preventDefault();
    const v = $("newt").value.trim();
    $("adderr").textContent = "";
    if (!v) { $("adderr").textContent = "Спершу напиши, що хочете зробити."; return; }
    const { error } = await sb.from("tasks").insert({ title: v });
    if (error) $("adderr").textContent = "Не вдалося додати. Спробуй ще раз.";
    else { $("newt").value = ""; load(); }
  };
  $("newt").oninput = () => { $("adderr").textContent = ""; };

  // ───────── вікно справи ─────────
  function openSheet(id) {
    cur = tasks.find((t) => t.id === id); if (!cur) return;
    pendingFile = null; delArm = false;
    $("stitle").textContent = cur.done ? "Спогад" : "Ще не зроблено";
    $("ttl").value = cur.title; $("capt").value = cur.caption || "";
    $("serr").textContent = ""; $("del").textContent = "Видалити";
    $("undo").hidden = !cur.done;
    $("save").textContent = cur.done ? "Зберегти" : "Позначити зробленим";
    $("smeta").textContent = cur.done ? "Зроблено " + fmt(cur.done_at) + (who(cur.done_by) ? " · додала " + who(cur.done_by) : "") : "";
    showPhoto(cur.photo_path && urls[cur.photo_path]);
    $("ov").classList.add("on"); $("ov").setAttribute("aria-hidden", "false");
    $("ttl").focus();
  }
  function showPhoto(src) {
    const b = $("sph"); b.replaceChildren();
    if (src) { const im = new Image(); im.src = src; im.alt = "Фото"; b.append(im); }
    else b.append(el("span", "plus", "+"), el("span", "hw", "додати фото"));
  }
  function closeSheet() {
    $("ov").classList.remove("on"); $("ov").setAttribute("aria-hidden", "true");
    cur = null; pendingFile = null;
  }

  $("sph").onclick = () => $("file").click();
  $("sph").onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $("file").click(); } };
  $("file").onchange = () => {
    const f = $("file").files[0]; $("file").value = "";
    if (!f) return;
    if (!f.type.startsWith("image/")) { $("serr").textContent = "Це не схоже на фото. Обери картинку."; return; }
    pendingFile = f; showPhoto(URL.createObjectURL(f)); $("serr").textContent = "";
    if (!cur.done) $("stitle").textContent = "Майже спогад";
  };

  // фото з телефона зменшуємо до 1600 px, щоб швидко вантажились
  async function shrink(f) {
    try {
      const bm = await createImageBitmap(f);
      const s = Math.min(1, 1600 / Math.max(bm.width, bm.height));
      const c = document.createElement("canvas");
      c.width = Math.round(bm.width * s); c.height = Math.round(bm.height * s);
      c.getContext("2d").drawImage(bm, 0, 0, c.width, c.height);
      return (await new Promise((r) => c.toBlob(r, "image/jpeg", 0.85))) || f;
    } catch { return f; }
  }

  $("save").onclick = async () => {
    if (!cur) return;
    const title = $("ttl").value.trim();
    if (!title) { $("serr").textContent = "Напиши назву справи."; return; }
    const btn = $("save"), old = btn.textContent;
    btn.disabled = true; btn.textContent = "Зберігаю…";
    try {
      const upd = { title, caption: $("capt").value.trim() };
      if (pendingFile) {
        const path = `${cur.id}/${Date.now()}.jpg`;
        const { error } = await sb.storage.from("photos").upload(path, await shrink(pendingFile), { contentType: "image/jpeg" });
        if (error) throw error;
        if (cur.photo_path) await sb.storage.from("photos").remove([cur.photo_path]);
        upd.photo_path = path;
      }
      if (!cur.done) { upd.done = true; upd.done_at = new Date().toISOString(); upd.done_by = me; }
      const { error } = await sb.from("tasks").update(upd).eq("id", cur.id);
      if (error) throw error;
      closeSheet(); load();
    } catch {
      $("serr").textContent = "Не вдалося зберегти. Спробуй ще раз.";
    }
    btn.disabled = false; btn.textContent = old;
  };

  $("undo").onclick = async () => {
    if (!cur) return;
    if (cur.photo_path) await sb.storage.from("photos").remove([cur.photo_path]);
    const { error } = await sb.from("tasks").update({ done: false, done_at: null, done_by: null, photo_path: null }).eq("id", cur.id);
    if (error) $("serr").textContent = "Не вдалося. Спробуй ще раз."; else { closeSheet(); load(); }
  };

  $("del").onclick = async () => {
    if (!cur) return;
    if (!delArm) { delArm = true; $("del").textContent = "Точно видалити?"; return; }
    if (cur.photo_path) await sb.storage.from("photos").remove([cur.photo_path]);
    const { error } = await sb.from("tasks").delete().eq("id", cur.id);
    if (error) $("serr").textContent = "Не вдалося видалити."; else { closeSheet(); load(); }
  };

  $("close").onclick = closeSheet;
  $("ov").onclick = (e) => { if (e.target === $("ov")) closeSheet(); };
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && cur) closeSheet(); });

  // перший запуск: показати вхід, якщо ще не увійшли
  sb.auth.getSession().then(({ data }) => { if (!data.session) stop(); });
})();
