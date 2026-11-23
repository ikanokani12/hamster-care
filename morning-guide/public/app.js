(() => {
  "use strict";

  const FORM_TAGS = ["トースト", "ゆで卵", "茶碗蒸し", "サラダ", "小倉", "ご飯もの", "麺類", "デザート", "選べる", "豪華"];
  const cfg = window.MORNING_CONFIG || {};
  const $ = (id) => document.getElementById(id);
  const state = { q: "", area: "", maxPrice: "", sort: "new", tags: new Set(), lat: null, lng: null };
  let lastShops = [];

  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  // LINE ボタン
  if (cfg.lineAddUrl) {
    for (const id of ["lineLink", "lineLink2"]) {
      $(id).href = cfg.lineAddUrl;
      $(id).target = "_blank";
      $(id).rel = "noopener";
      $(id).hidden = false;
    }
  } else {
    $("lineLink").hidden = false; // ページ内の説明へ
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
    $("summary").textContent = "読み込み中…";
    try {
      const res = await fetch(`/api/shops?${p}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || res.statusText);
      lastShops = data.shops;
      renderFilters(data);
      renderList(data);
    } catch (e) {
      $("summary").textContent = `読み込みに失敗しました（${e.message}）`;
    }
  }

  function renderFilters({ areas, tags }) {
    const areaSel = $("area");
    if (areaSel.options.length <= 1) {
      for (const a of areas) areaSel.add(new Option(a, a));
      $("areaList").innerHTML = areas.map((a) => `<option value="${esc(a)}">`).join("");
    }
    const box = $("tags");
    if (!box.childElementCount) {
      box.innerHTML = tags
        .map((t) => `<button type="button" class="chip" data-tag="${esc(t)}" aria-pressed="false">${esc(t)}</button>`)
        .join("");
    }
  }

  function priceHtml(n) {
    return `<div class="price"><small>ドリンク代</small><strong>${esc(n)}<span>円</span></strong></div>`;
  }

  function renderList({ shops, total }) {
    const filtered = shops.length !== total;
    $("summary").textContent = filtered ? `${total}店中 ${shops.length}店が該当` : `${total}店を掲載中`;
    const list = $("list");
    if (!shops.length) {
      list.innerHTML = `<p class="empty">条件に合うお店がありません。<br>条件を変えるか、<a href="#add">お店を追加</a>してください。</p>`;
      return;
    }
    list.innerHTML = shops
      .map((s) => {
        const meta = [s.area, s.distanceKm != null ? `約${s.distanceKm}km` : null].filter(Boolean).join(" ・ ");
        return `<button type="button" class="card" data-id="${esc(s.id)}">
          <div class="card-head">
            <div><h3>${esc(s.name)}</h3><div class="meta">${esc(meta)}</div></div>
            ${priceHtml(s.drinkPrice)}
          </div>
          ${s.contents ? `<p class="contents">🍞 ${esc(s.contents)}</p>` : ""}
          ${s.morningHours ? `<p class="hours">⏰ ${esc(s.morningHours)}${s.closedDays ? `　休：${esc(s.closedDays)}` : ""}</p>` : ""}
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
      ["ドリンク代", `${s.drinkPrice}円`],
      ["エリア", s.area],
      ["内容", s.contents],
      ["時間", s.morningHours],
      ["定休日", s.closedDays],
      ["住所", s.address],
      ["駐車場", yesNo(s.parking)],
      ["たばこ", s.smoking],
      ["特長", s.comment],
    ].filter(([, v]) => v);
    $("detailBody").innerHTML = `
      <h2>${esc(s.name)}</h2>
      <dl>${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>
      ${s.tags?.length ? `<div class="tag-list">${s.tags.map((t) => `<span class="tag">#${esc(t)}</span>`).join("")}</div>` : ""}
      <div class="detail-actions">
        <a class="btn btn-sub" href="${esc(mapUrl(s))}" target="_blank" rel="noopener">🗺 地図で見る</a>
        ${s.url && /^https?:\/\//.test(s.url) ? `<a class="btn btn-sub" href="${esc(s.url)}" target="_blank" rel="noopener nofollow">🔗 お店のページ</a>` : ""}
        <button class="btn btn-sub" type="button" id="shareBtn">↗ 共有</button>
      </div>`;
    $("shareBtn").onclick = async () => {
      const url = `${location.origin}/?shop=${encodeURIComponent(s.id)}`;
      const text = `${s.name}（${s.area}）ドリンク代${s.drinkPrice}円のモーニング`;
      if (navigator.share) navigator.share({ title: s.name, text, url }).catch(() => {});
      else {
        await navigator.clipboard?.writeText(`${text}\n${url}`).catch(() => {});
        $("shareBtn").textContent = "✓ コピーしました";
      }
    };
    const d = $("detail");
    if (!d.open) d.showModal();
  }

  async function openFromUrl() {
    const id = new URLSearchParams(location.search).get("shop");
    if (!id) return;
    const hit = lastShops.find((s) => s.id === id);
    if (hit) return showDetail(hit);
    const res = await fetch(`/api/shops/${encodeURIComponent(id)}`);
    if (res.ok) showDetail((await res.json()).shop);
  }

  // ---- イベント ----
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
    if (!card) return;
    const s = lastShops.find((x) => x.id === card.dataset.id);
    if (s) {
      history.replaceState(null, "", `?shop=${encodeURIComponent(s.id)}`);
      showDetail(s);
    }
  });
  $("detail").addEventListener("close", () => history.replaceState(null, "", location.pathname + location.hash));
  $("detail").addEventListener("click", (e) => {
    if (e.target === e.currentTarget) e.currentTarget.close();
  });

  $("nearBtn").addEventListener("click", () => {
    if (!navigator.geolocation) return alert("この端末では位置情報が使えません");
    $("nearBtn").textContent = "📍 取得中…";
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        state.lat = pos.coords.latitude;
        state.lng = pos.coords.longitude;
        state.sort = "distance";
        const opt = $("sort").querySelector('[value="distance"]');
        opt.disabled = false;
        $("sort").value = "distance";
        $("nearBtn").textContent = "📍 近い順";
        load();
      },
      () => {
        $("nearBtn").textContent = "📍 近い順";
        alert("位置情報を取得できませんでした");
      },
      { enableHighAccuracy: false, timeout: 10000 }
    );
  });

  // ---- 投稿フォーム ----
  $("formTags").innerHTML = FORM_TAGS.map(
    (t) => `<button type="button" class="chip" data-tag="${esc(t)}" aria-pressed="false">${esc(t)}</button>`
  ).join("");
  $("formTags").addEventListener("click", (e) => {
    const chip = e.target.closest(".chip");
    if (chip) chip.setAttribute("aria-pressed", chip.getAttribute("aria-pressed") !== "true");
  });

  $("addForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const msg = $("formMsg");
    const data = Object.fromEntries(new FormData(form));
    data.tags = [...$("formTags").querySelectorAll('[aria-pressed="true"]')].map((c) => c.dataset.tag);
    if (data.parking === "") delete data.parking;
    const btn = form.querySelector('[type="submit"]');
    btn.disabled = true;
    msg.className = "form-msg";
    msg.textContent = "送信中…";
    try {
      const res = await fetch("/api/shops", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || "送信に失敗しました");
      msg.className = "form-msg ok";
      msg.textContent =
        out.status === "published" ? "登録しました！ありがとうございます☕" : "受け付けました！確認後に公開されます☕";
      form.reset();
      $("formTags").querySelectorAll(".chip").forEach((c) => c.setAttribute("aria-pressed", "false"));
      if (out.status === "published") load();
    } catch (err) {
      msg.className = "form-msg err";
      msg.textContent = err.message;
    } finally {
      btn.disabled = false;
    }
  });

  load().then(openFromUrl);
})();
