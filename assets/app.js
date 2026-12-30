// FRP LAB — search over window.FRP_MODELS (native JS, no deps)
(() => {
  const RAW = window.FRP_MODELS || [];
  const TOOL_LABEL = { unlock: "Unlock Tool", samfw: "SamFW", z3x: "Z3X" };
  const PAGE = 24;

  // ---- Persian/Arabic -> searchable latin normalizer ----
  const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩";
  const PHRASES = [
    ["شیائومی", "xiaomi"], ["شایومی", "xiaomi"], ["سامسونگ", "samsung"], ["گوشی", " "],
    ["گلکسی", " "], ["هوآوی", "huawei"], ["آنر", " "], ["موتورولا", "motorola"], ["نوکیا", "nokia"],
    ["تکنو", "tecno"], ["اینفینیکس", "infinix"], ["ایتل", "itel"], ["اوپو", "oppo"],
    ["ویوو", "vivo"], ["ریلمی", "realme"], ["وان پلاس", "oneplus"], ["وانپلاس", "oneplus"],
    ["زد تی ای", "zte"], ["لنوو", "lenovo"], ["سوني", "sony"], ["سونی", "sony"],
    ["ایسوس", "asus"], ["اسوس", "asus"], ["ال جی", "lg"], ["ایفون", "iphone"],
    ["تبلت", " "], ["سری", " "], ["مدل", " "],
  ];

  function norm(s) {
    s = String(s || "").toLowerCase();
    let out = "";
    for (const ch of s) {
      const d = FA_DIGITS.indexOf(ch);
      out += d >= 0 ? String(d % 10) : ch;
    }
    out = out.replace(/[\u200c\u200f\u200e]/g, "").replace(/[يى]/g, "ی").replace(/ك/g, "ک");
    for (const [fa, en] of PHRASES) out = out.split(fa).join(" " + en + " ");
    out = out.replace(/آ/g, "a");
    return out.replace(/[^a-z0-9+]+/g, " ").trim();
  }

  // precompute searchable text per model once
  const ITEMS = RAW.map((row) => {
    const [brand, model, model_number, chipset, functions, tools] = row;
    const toolList = (tools || "").split(";").filter(Boolean);
    const hay = norm([brand, model, model_number, chipset, functions,
      toolList.map((t) => TOOL_LABEL[t] || t).join(" ")].join(" "));
    return { brand, model, model_number, chipset, functions, toolList, hay };
  });

  // ---- elements ----
  const $q = document.getElementById("q");
  const $clear = document.getElementById("clear");
  const $results = document.getElementById("results");
  const $count = document.getElementById("count");
  const $more = document.getElementById("more");
  const $notfound = document.getElementById("notfound");
  const $chips = document.getElementById("toolChips");

  let tool = "all";
  let shown = PAGE;
  let matched = [];

  const faNum = (n) => String(n).replace(/\d/g, (d) => FA_DIGITS[+d]);
  const esc = (s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  function search() {
    const query = norm($q.value);
    const terms = query ? query.split(" ").filter(Boolean) : [];
    const hits = ITEMS.filter((it) => {
      if (tool !== "all" && !it.toolList.includes(tool)) return false;
      for (const t of terms) if (!it.hay.includes(t)) return false;
      return true;
    });
    matched = hits;
    shown = PAGE;
    render(true);
  }

  function render(reset) {
    if (reset) $results.innerHTML = "";
    const slice = matched.slice(0, shown);
    const from = reset ? 0 : $results.children.length;
    const frag = document.createDocumentFragment();

    for (let i = from; i < slice.length; i++) {
      const it = slice[i];
      const card = document.createElement("article");
      card.className = "card";
      const code = it.model_number
        ? `<span class="code" title="${esc(it.model_number)}">${esc(it.model_number)}</span>` : "";
      const fn = (it.functions || "").split(";").map((s) => s.trim()).filter(Boolean).slice(0, 5);
      card.innerHTML =
        `<div class="card-top"><h3>${esc(it.model)}</h3>${code}</div>` +
        `<div class="meta">` +
        (it.chipset ? `<span class="tag chipset">${esc(it.chipset)}</span>` : "") +
        (it.brand ? `<span class="tag">${esc(it.brand)}</span>` : "") +
        `</div>` +
        `<div class="badges">${it.toolList.map((t) => `<span class="badge ${esc(t)}">${esc(TOOL_LABEL[t] || t)}</span>`).join("")}</div>` +
        (fn.length ? `<div class="fn">${fn.map((f) => `<span>${esc(f)}</span>`).join("")}</div>` : "") +
        `<button type="button" class="card-cta" data-service="${esc(it.model)}" data-brand="${esc(it.brand)}" data-code="${esc(it.model_number)}" data-chipset="${esc(it.chipset)}">
           <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21.5 3.5 2.8 10.9c-.9.4-.9 1.6 0 1.9l4.6 1.5 1.8 5.6c.2.7 1.1.9 1.6.4l2.5-2.5 4.7 3.5c.6.4 1.4.1 1.6-.6l3.4-16c.2-1-.6-1.8-1.5-1.2Z"/></svg>
           سرویس با تکنسین
         </button>`;
      frag.appendChild(card);
    }
    $results.appendChild(frag);

    const hasQuery = $q.value.trim().length > 0;
    $count.innerHTML = hasQuery
      ? (matched.length ? `<b>${faNum(matched.length)}</b> مدل پیدا شد` : "چیزی پیدا نشد")
      : `<b>${faNum(ITEMS.length)}</b> مدل توی لیست پشتیبانی`;

    $more.hidden = shown >= matched.length;
    $notfound.hidden = !(hasQuery && matched.length === 0);
    $more.textContent = `نمایش بیشتر (${faNum(matched.length - shown)} تا دیگه)`;
  }

  // ---- events ----
  let timer;
  $q.addEventListener("input", () => {
    $clear.classList.toggle("on", $q.value.length > 0);
    clearTimeout(timer);
    timer = setTimeout(search, 120);
  });
  $q.addEventListener("keydown", (e) => { if (e.key === "Enter") { clearTimeout(timer); search(); } });
  $clear.addEventListener("click", () => { $q.value = ""; $clear.classList.remove("on"); search(); $q.focus(); });
  $more.addEventListener("click", () => { shown += PAGE; render(false); });

  document.querySelectorAll("#quick button").forEach((b) =>
    b.addEventListener("click", () => { $q.value = b.dataset.q; $clear.classList.add("on"); search(); }));
  $chips.addEventListener("click", (e) => {
    const b = e.target.closest(".chip"); if (!b) return;
    tool = b.dataset.tool;
    $chips.querySelectorAll(".chip").forEach((c) => c.classList.toggle("on", c === b));
    search();
  });

  // model card → Telegram DM with the technician, message pre-filled with brand + model + code
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-service]");
    if (!b || !window.FRPLAB) return;
    const d = b.dataset;
    let msg = "سلام، برای این گوشی سرویس می‌خوام:\n";
    msg += "مدل: " + d.service;
    if (d.brand) msg += " (" + d.brand + ")";
    if (d.code) msg += " — کد مدل: " + d.code;
    if (d.chipset) msg += "، تراشه: " + d.chipset;
    window.FRPLAB.talkTelegram(msg);
  });

  search();
})();
