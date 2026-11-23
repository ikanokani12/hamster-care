(() => {
  "use strict";

  const FORM_TAGS = ["トースト", "ゆで卵", "茶碗蒸し", "サラダ", "小倉", "ご飯もの", "麺類", "デザート", "選べる", "豪華"];
  const RATING_WORDS = ["", "ふつう", "まあまあ", "いいね", "すき！", "ほお袋いっぱい！"];
  const KEY_STORE = "chiroru-admin-key";
  const cfg = window.MORNING_CONFIG || {};
  const $ = (id) => document.getElementById(id);
  const state = { q: "", area: "", maxPrice: "", sort: "new", tags: new Set(), lat: null, lng: null };
  let lastShops = [];
  let filtersReady = false;

  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const seedsHtml = (n) =>
    n ? `<span class="rating" aria-label="チロル評価 ${n}">${[1, 2, 3, 4, 5].map((i) => `<span class="${i <= n ? "" : "off"}">🌻</span>`).join("")}</span>` : "";
  const store = {
    get: (k) => { try { return localStorage.getItem(k) || ""; } catch { return ""; } },
    set: (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* 保存できなくても動く */ } },
  };

  // LINE ボタン
  if (cfg.lineAddUrl) {
    for (const id of ["lineLink", "lineLink2"]) {
      Object.assign($(id), { href: cfg.lineAddUrl, target: "_blank", rel: "noopener", hidden: false });
    }
  }

  // ---- 状態表示（チロルの写真つき） ----
  function showState(kind, html) {
    const img = { loading: "wheel", empty: "sniff", error: "sniff" }[kind];
    $("list").innerHTML = `<div class="state ${kind}"><img src="img/${img}.webp" alt="" width="180" height="180"><p>${html}</p></div>`;
  }

  // ---- 一覧 ----
  async function load() {
    const p = new URLSearchParams();
    if (state.q) p.set("q", state.q);
    if (state.area) p.set("area", state.area);
    if (state.maxPrice) p.set("maxPrice", state.maxPrice);
    if (state.tags.size) p.set("tags", [...state.tags].join(","));
    if (state.lat !== null) {
      p.set("lat", state.lat);
      p.set("lng", state.lng);
    }
    p.set("sort", state.sort);
    $("summary").textContent = "";
    if (!lastShops.length) showState("loading", "チロルがさがしてるよ…");
    try {
      const res = await fetch(`/api/shops?${p}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || res.statusText);
      lastShops = data.shops;
      renderFilters(data);
      renderList(data);
    } catch (e) {
      showState("error", `うまく読みこめなかったよ…<br><small>${esc(e.message)}</small>`);
    }
  }

  function renderFilters({ areas, tags, stats }) {
    if (stats) {
      $("stats").innerHTML = [
        ["しまったお店", `${stats.total}<small>店</small>`],
        stats.avgPrice != null && ["ドリンク代の平均", `${stats.avgPrice}<small>円</small>`],
        stats.minPrice != null && ["いちばん安い", `${stats.minPrice}<small>円</small>`],
      ]
        .filter(Boolean)
        .map(([k, v]) => `<li>${k}<b>${v}</b></li>`)
        .join("");
    }
    if (filtersReady) return;
    filtersReady = true;
    for (const a of areas) $("area").add(new Option(a, a));
    $("areaList").innerHTML = areas.map((a) => `<option value="${esc(a)}">`).join("");
    $("tags").innerHTML = tags
      .map((t) => `<button type="button" class="chip" data-tag="${esc(t)}" aria-pressed="false">${esc(t)}</button>`)
      .join("");
  }

  function renderList({ shops, total }) {
    const filtered = shops.length !== total;
    $("summary").textContent = filtered ? `🐹 ${total}店のうち ${shops.length}店みつけたよ` : `🐹 ${total}店をしまってあるよ`;
    if (!shops.length) {
      showState(
        "empty",
        total ? "くんくん…条件に合うお店が見つからないよ。<br>条件をゆるめてみてね。" : 'まだお店がないよ。<br><a href="#add">さいしょのお店をしまう</a>'
      );
      return;
    }
    $("list").innerHTML = shops
      .map((s) => {
        const meta = [s.area, s.distanceKm != null ? `約${s.distanceKm}km` : null].filter(Boolean).join(" ・ ");
        return `<button type="button" class="card" data-id="${esc(s.id)}">
          <div class="card-head">
            <div><h3>${esc(s.name)}</h3><div class="meta">${esc(meta)}</div>${seedsHtml(s.rating)}</div>
            <div class="toast-price" aria-label="ドリンク代 ${esc(s.drinkPrice)}円"><small>ドリンク代</small><strong>${esc(s.drinkPrice)}<span>円</span></strong></div>
          </div>
          ${s.contents ? `<p class="contents">🍞 ${esc(s.contents)}</p>` : ""}
          ${s.morningHours ? `<p class="hours">⏰ ${esc(s.morningHours)}${s.closedDays ? `　休み：${esc(s.closedDays)}` : ""}</p>` : ""}
          ${s.tags?.length ? `<div class="tag-list">${s.tags.map((t) => `<span class="tag">#${esc(t)}</span>`).join("")}</div>` : ""}
        </button>`;
      })
      .join("");
  }

  // ---- 詳細 ----
  function mapUrl(s) {
    const query = s.lat != null ? `${s.lat},${s.lng}` : `${s.name} ${s.address || s.area}`;
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
  }

  function showDetail(s) {
    const yesNo = (v) => (v === true ? "あり" : v === false ? "なし" : "");
    const rows = [
      ["エリア", s.area],
      ["ついてくる", s.contents],
      ["時間", s.morningHours],
      ["休み", s.closedDays],
      ["住所", s.address],
      ["駐車場", yesNo(s.parking)],
      ["たばこ", s.smoking],
      ["ひとこと", s.comment],
    ].filter(([, v]) => v);
    $("detailBody").innerHTML = `
      <div class="detail-head"><img src="img/face.webp" alt="" width="52" height="52"><h2>${esc(s.name)}</h2></div>
      <div class="detail-price"><span class="muted">ドリンク代</span><strong>${esc(s.drinkPrice)}円</strong>${seedsHtml(s.rating)}</div>
      ${s.rating ? `<p class="muted">チロル評価：${RATING_WORDS[s.rating]}</p>` : ""}
      <dl>${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>
      ${s.tags?.length ? `<div class="tag-list">${s.tags.map((t) => `<span class="tag">#${esc(t)}</span>`).join("")}</div>` : ""}
      <div class="detail-actions">
        <a class="btn btn-sub" href="${esc(mapUrl(s))}" target="_blank" rel="noopener">🗺 地図</a>
        ${s.url && /^https?:\/\//.test(s.url) ? `<a class="btn btn-sub" href="${esc(s.url)}" target="_blank" rel="noopener nofollow">🔗 お店のページ</a>` : ""}
        <button class="btn btn-sub" type="button" id="shareBtn">↗ 共有</button>
      </div>`;
    $("shareBtn").onclick = async () => {
      const url = `${location.origin}/?shop=${encodeURIComponent(s.id)}`;
      const text = `${s.name}（${s.area}）ドリンク代${s.drinkPrice}円のモーニング🐹`;
      if (navigator.share) navigator.share({ title: s.name, text, url }).catch(() => {});
      else {
        await navigator.clipboard?.writeText(`${text}\n${url}`).catch(() => {});
        $("shareBtn").textContent = "✓ コピーしたよ";
      }
    };
    if (!$("detail").open) $("detail").showModal();
  }

  async function openFromUrl() {
    const id = new URLSearchParams(location.search).get("shop");
    if (!id) return;
    const hit = lastShops.find((s) => s.id === id);
    if (hit) return showDetail(hit);
    const res = await fetch(`/api/shops/${encodeURIComponent(id)}`);
    if (res.ok) showDetail((await res.json()).shop);
  }

  // ---- 検索まわりのイベント ----
  let timer;
  $("q").addEventListener("input", (e) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      state.q = e.target.value.trim();
      load();
    }, 250);
  });
  for (const key of ["area", "maxPrice", "sort"]) {
    $(key).addEventListener("change", (e) => {
      state[key] = e.target.value;
      load();
    });
  }
  $("tags").addEventListener("click", (e) => {
    const chip = e.target.closest(".chip");
    if (!chip) return;
    const t = chip.dataset.tag;
    state.tags.has(t) ? state.tags.delete(t) : state.tags.add(t);
    chip.setAttribute("aria-pressed", state.tags.has(t));
    load();
  });
  $("list").addEventListener("click", (e) => {
    const card = e.target.closest(".card");
    const s = card && lastShops.find((x) => x.id === card.dataset.id);
    if (!s) return;
    history.replaceState(null, "", `?shop=${encodeURIComponent(s.id)}`);
    showDetail(s);
  });
  $("detail").addEventListener("close", () => history.replaceState(null, "", location.pathname + location.hash));
  $("detail").addEventListener("click", (e) => {
    if (e.target === e.currentTarget) e.currentTarget.close();
  });

  $("nearBtn").addEventListener("click", () => {
    const btn = $("nearBtn");
    if (!navigator.geolocation) return alert("この端末では位置情報が使えないよ");
    btn.textContent = "📍 さがし中…";
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        state.lat = pos.coords.latitude;
        state.lng = pos.coords.longitude;
        state.sort = "distance";
        $("sort").querySelector('[value="distance"]').disabled = false;
        $("sort").value = "distance";
        btn.textContent = "📍 近く";
        load();
      },
      () => {
        btn.textContent = "📍 近く";
        alert("位置情報をとれなかったよ");
      },
      { enableHighAccuracy: false, timeout: 10000 }
    );
  });

  // ---- 投稿フォーム ----
  let rating = 0;
  const ratingButtons = [...$("ratingInput").querySelectorAll("button")];
  function setRating(n) {
    rating = n;
    ratingButtons.forEach((b) => {
      const v = Number(b.dataset.v);
      b.classList.toggle("on", v <= n);
      b.setAttribute("aria-checked", v === n);
    });
    $("ratingNote").textContent = n ? RATING_WORDS[n] : "タップしてね";
  }
  $("ratingInput").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b) setRating(Number(b.dataset.v) === rating ? 0 : Number(b.dataset.v));
  });

  $("formTags").innerHTML = FORM_TAGS.map(
    (t) => `<button type="button" class="chip" data-tag="${esc(t)}" aria-pressed="false">${esc(t)}</button>`
  ).join("");
  $("formTags").addEventListener("click", (e) => {
    const chip = e.target.closest(".chip");
    if (chip) chip.setAttribute("aria-pressed", chip.getAttribute("aria-pressed") !== "true");
  });

  // 合言葉（この端末に保存）
  const keyInput = $("adminKey");
  keyInput.value = store.get(KEY_STORE);
  async function checkKey() {
    const key = keyInput.value.trim();
    store.set(KEY_STORE, key);
    if (!key) return ($("keyMsg").textContent = "");
    const res = await fetch("/api/admin/check", { headers: { "X-Admin-Key": key } }).catch(() => null);
    $("keyMsg").textContent = res?.ok ? "✓ 合言葉OK。すぐ公開されるよ" : "合言葉がちがうみたい…";
  }
  keyInput.addEventListener("change", checkKey);
  if (keyInput.value) checkKey();

  $("addForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const msg = $("formMsg");
    const data = Object.fromEntries(new FormData(form));
    data.tags = [...$("formTags").querySelectorAll('[aria-pressed="true"]')].map((c) => c.dataset.tag);
    if (rating) data.rating = rating;
    if (data.parking === "") delete data.parking;
    const btn = form.querySelector('[type="submit"]');
    btn.disabled = true;
    msg.className = "form-msg";
    msg.textContent = "しまってるよ…";
    try {
      const headers = { "Content-Type": "application/json" };
      if (keyInput.value.trim()) headers["X-Admin-Key"] = keyInput.value.trim();
      const res = await fetch("/api/shops", { method: "POST", headers, body: JSON.stringify(data) });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || "送れなかったよ");
      msg.className = "form-msg ok";
      msg.innerHTML = `<img src="img/cheeks.webp" alt="" width="64" height="64"><span>${
        out.status === "published" ? `「${esc(data.name)}」をほお袋にしまったよ！` : "受け取ったよ！確認してから公開するね"
      }</span>`;
      form.reset();
      keyInput.value = store.get(KEY_STORE);
      setRating(0);
      $("formTags").querySelectorAll(".chip").forEach((c) => c.setAttribute("aria-pressed", "false"));
      if (out.status === "published") {
        const area = String(data.area || "").trim();
        if (area && ![...$("area").options].some((o) => o.value === area)) $("area").add(new Option(area, area));
        load();
      }
    } catch (err) {
      msg.className = "form-msg err";
      msg.textContent = err.message;
    } finally {
      btn.disabled = false;
    }
  });

  load().then(openFromUrl);
})();
