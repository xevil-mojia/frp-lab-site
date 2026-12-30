// FRP LAB — cart drawer + shop grid + Telegram handoff (native JS, localStorage)
(() => {
  const TG_ID = "7267812217";
  const KEY = "frplab_cart_v1";
  const PRODUCTS = window.FRP_PRODUCTS || [];
  const faNum = (n) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[+d]);
  const money = (n) => faNum(Number(n).toLocaleString("en-US")) + " تومان";
  const esc = (s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  let cart = {};
  try { cart = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) { cart = {}; }

  // ---------- shared helpers (app.js uses these too) ----------
  function toast(msg) {
    const t = document.getElementById("toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("on");
    clearTimeout(t._tm);
    t._tm = setTimeout(() => t.classList.remove("on"), 2200);
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).catch(() => {});
    const ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); } catch (e) {}
    ta.remove();
    return Promise.resolve();
  }

  // Open Telegram with the message pre-filled when possible.
  // 1) With a username: t.me/<username>?text= opens the DM directly with the text in the input box.
  // 2) Without a username: tg://user?id= opens the DM directly; text goes to the clipboard to paste.
  function tgLink(text) {
    const u = (window.FRPLAB_CFG && window.FRPLAB_CFG.telegram_username) || "";
    if (u) {
      const msg = encodeURIComponent(text || "");
      return "https://t.me/" + encodeURIComponent(u.replace(/^@/, "")) + "?text=" + msg;
    }
    return "tg://user?id=" + TG_ID;
  }
  function talkTelegram(text) {
    if (text && !(window.FRPLAB_CFG && window.FRPLAB_CFG.telegram_username)) {
      copyText(text);
      toast("متن کپی شد، توی چت باز پیست کن و بفرست");
    }
    setTimeout(() => { window.location.href = tgLink(text); }, 200);
  }
  window.FRPLAB = { TG_ID, faNum, money, esc, toast, copyText, talkTelegram };

  // ---------- cart state ----------
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch (e) {} };
  const items = () => Object.keys(cart).map((id) => ({ p: PRODUCTS.find((x) => x.id === id), qty: cart[id] })).filter((x) => x.p && x.qty > 0);
  const count = () => items().reduce((s, x) => s + x.qty, 0);
  const total = () => items().reduce((s, x) => s + x.qty * x.p.price, 0);

  function add(id) {
    if (!PRODUCTS.some((p) => p.id === id)) return;
    cart[id] = (cart[id] || 0) + 1;
    save(); renderCart(); toast("به سبد اضافه شد");
    const b = document.querySelector(".cart-fab");
    if (b) { b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump"); }
  }
  function setQty(id, q) {
    if (q <= 0) delete cart[id]; else cart[id] = q;
    save(); renderCart();
  }

  // ---------- shop grid ----------
  const $grid = document.getElementById("shopGrid");
  if ($grid) {
    $grid.innerHTML = PRODUCTS.map((p) => `
      <article class="prod">
        <div class="prod-top">
          <span class="tag">${esc(p.tag || "سرویس")}</span>
          <span class="prod-price">${money(p.price)}</span>
        </div>
        <h3>${esc(p.name)}</h3>
        <p>${esc(p.desc)}</p>
        <button type="button" class="add-btn" data-add="${esc(p.id)}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
          افزودن به سبد
        </button>
      </article>`).join("");
  }

  // ---------- cart render ----------
  const $list = document.getElementById("cartList");
  const $total = document.getElementById("cartTotal");
  const $badge = document.getElementById("cartCount");
  const $drawer = document.getElementById("cartDrawer");
  const $overlay = document.getElementById("cartOverlay");
  const $checkout = document.getElementById("checkout");

  function renderCart() {
    const rows = items();
    if ($badge) {
      $badge.textContent = faNum(count());
      $badge.hidden = count() === 0;
    }
    if ($total) $total.textContent = money(total());
    if (!$list) return;
    if (!rows.length) {
      $list.innerHTML = `<div class="cart-empty">سبد خالیه.<br><span>از خدمات پایین یکی رو اضافه کن.</span></div>`;
    } else {
      $list.innerHTML = rows.map(({ p, qty }) => `
        <div class="ci">
          <div class="ci-info">
            <strong>${esc(p.name)}</strong>
            <span>${money(p.price)}</span>
          </div>
          <div class="ci-qty">
            <button type="button" data-q="${esc(p.id)}" data-d="-1" aria-label="کم">−</button>
            <b>${faNum(qty)}</b>
            <button type="button" data-q="${esc(p.id)}" data-d="1" aria-label="زیاد">+</button>
          </div>
          <button type="button" class="ci-del" data-del="${esc(p.id)}" aria-label="حذف">×</button>
        </div>`).join("");
    }
    if ($checkout) $checkout.disabled = !rows.length;
  }

  function openCart() { $drawer.classList.add("open"); $overlay.classList.add("on"); }
  function closeCart() { $drawer.classList.remove("open"); $overlay.classList.remove("on"); }

  // ---------- events ----------
  document.addEventListener("click", (e) => {
    const addBtn = e.target.closest("[data-add]");
    if (addBtn) { add(addBtn.dataset.add); return; }

    const qBtn = e.target.closest("[data-q]");
    if (qBtn) {
      const id = qBtn.dataset.q;
      setQty(id, (cart[id] || 0) + Number(qBtn.dataset.d));
      return;
    }
    const del = e.target.closest("[data-del]");
    if (del) { setQty(del.dataset.del, 0); return; }

    if (e.target.closest("#cartOpen")) openCart();
    if (e.target.closest("#cartClose") || e.target.closest("#cartOverlay")) closeCart();

    if (e.target.closest("#checkout")) {
      const rows = items();
      if (!rows.length) return;
      let text = "سلام، از سایت FRP LAB این سبد رو می‌خوام:\n";
      rows.forEach(({ p, qty }) => { text += `- ${p.name} × ${faNum(qty)} — ${money(p.price * qty)}\n`; });
      text += `جمع: ${money(total())}`;
      window.FRPLAB.talkTelegram(text);
    }
  });

  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeCart(); });

  renderCart();
})();
