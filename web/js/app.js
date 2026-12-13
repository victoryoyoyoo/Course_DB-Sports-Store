const DAY = 86400000;
let TODAY = DATA_END;
const STATUSES = ["已成立", "已出貨", "已完成", "已取消"];
const STATUS_CLASS = Object.fromEntries(STATUSES.map((s, i) => [s, `s${i}`]));
const CITIES = ["台北市", "新北市", "桃園市", "台中市", "台南市", "高雄市", "新竹市", "基隆市", "嘉義市", "宜蘭縣"];
const IMAGE_KEYS = ["jersey", "tee", "hoodie", "shorts", "socks", "sneaker", "backpack", "bottle", "towel", "headband", "wristband"];
const DEFAULT_COLOR = { jersey: "crimson", tee: "royal", hoodie: "steel", shorts: "jade", socks: "teal", sneaker: "sunset", backpack: "steel", bottle: "crimson", towel: "jade", headband: "teal", wristband: "violet" };

const local = {
  get(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      return;
    }
  },
};

const $ = (id) => document.getElementById(id);
const money = (n) => `NT$${Math.round(n).toLocaleString("en-US")}`;
const pct = (v) => `${Math.round(v * 100)}%`;
const days = (a, b) => Math.round((new Date(b) - new Date(a)) / DAY);
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const colorByKey = Object.fromEntries(COLORS.map((c) => [c.key, c]));
const img = (key, color) => `img/p/${key}_${color || DEFAULT_COLOR[key]}.webp`;
const PAIR = { jersey: "navy", tee: "sunset", hoodie: "crimson", shorts: "onyx", socks: "crimson", sneaker: "royal", backpack: "navy", bottle: "indigo", towel: "sand", headband: "onyx", wristband: "sunset" };
const pairImgs = (p) => (PAIR[p.key] ? [img(p.key), img(p.key, PAIR[p.key])] : [img(p.key)]);
const TAGLINES = {
  jersey: "排汗網眼布，無袖剪裁", tee: "棉感排汗布，訓練日常都能穿", hoodie: "內刷毛保暖，袋鼠口袋",
  shorts: "側邊撞色條，寬鬆好跑動", socks: "毛巾底，加厚緩衝", sneaker: "高筒包覆，EU 38–46",
  backpack: "25L，放得下球和鞋", bottle: "擠壓式瓶身，單手就能喝", towel: "純棉毛圈，吸汗快",
  headband: "毛巾布吸汗，彈性不勒頭", wristband: "毛巾布吸汗，一組 2 入",
};
const taglineOf = (p) => TAGLINES[p.key] || String(p.description || "").split(/[；。]/)[0];
const orderTotal = (o) => o.items.reduce((s, i) => s + i.qty * i.price, 0);
const FREE_SHIPPING = 2000;
const SHIPPING_FEE = 80;
const shippingOf = (sub) => (sub === 0 || sub >= FREE_SHIPPING ? 0 : SHIPPING_FEE);

let db = { products: [], customers: [], orders: [] };
let state = {};

const productById = (id) => db.products.find((p) => p.id === id);
const customerById = (id) => db.customers.find((c) => c.id === id);

async function reload() {
  db = await Store.all();
  db.orders.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id.localeCompare(a.id)));
  recompute();
}

function rfm(orders, refDate, customers) {
  const by = new Map(customers.map((c) => [c, []]));
  orders.forEach((o) => {
    if (o.status !== "已取消" && o.date <= refDate && by.has(o.customer)) by.get(o.customer).push(o);
  });
  return customers.map((c) => {
    const list = by.get(c);
    if (!list.length) return null;
    const dates = list.map((o) => o.date).sort();
    const monetary = list.reduce((s, o) => s + orderTotal(o), 0);
    return { id: c, recency: days(dates[dates.length - 1], refDate), frequency: list.length, monetary, average: monetary / list.length };
  }).filter(Boolean);
}

function recompute() {
  const ids = db.customers.map((c) => c.id);
  const valid = db.orders.filter((o) => o.status !== "已取消");
  const profiles = rfm(valid, TODAY, ids);
  state = { profiles };
}

document.querySelectorAll(".nav-item").forEach((b) => b.addEventListener("click", () => showTab(b.dataset.tab)));

function showTab(name) {
  const side = document.querySelector(`.nav-item[data-tab="${name}"]`)?.dataset.side || "front";
  document.body.dataset.side = side;
  document.title = side === "front" ? "運動用品商店" : "資料庫操作｜運動用品商店";
  closeAccountMenu();
  document.querySelectorAll(".nav-item").forEach((n) => n.classList.toggle("active", n.dataset.tab === name));
  document.querySelectorAll(".panel").forEach((p) => p.classList.toggle("active", p.id === name));
  replay($(name), "enter");
  requestAnimationFrame(() => reveal());
  if (name === "shop") replay($("product-grid"), "enter");
  window.scrollTo(0, 0);
  renderTab(name);
}

const STILL = new URLSearchParams(location.search).has("still");
document.documentElement.classList.toggle("still", STILL);
const reduceMotion = () => STILL || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function replay(el, cls) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
  clearTimeout(el._replay);
  el._replay = setTimeout(() => el.classList.remove(cls), 1100);
}

const revealer = "IntersectionObserver" in window ? new IntersectionObserver((entries) => entries.forEach((en) => {
  if (!en.isIntersecting) return;
  en.target.classList.add("shown");
  revealer.unobserve(en.target);
}), { rootMargin: "0px 0px -60px 0px" }) : null;
function reveal(root = document) {
  if (!revealer || reduceMotion() || document.body.dataset.side === "back") return;
  root.querySelectorAll(".panel.active .block:not(.shown), .panel.active .member:not(.shown)").forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.top < innerHeight) { el.classList.add("shown"); return; }
    el.classList.add("reveal");
    revealer.observe(el);
  });
}
if ("IntersectionObserver" in window) {
  new IntersectionObserver(([en]) => document.body.classList.toggle("scrolled", !en.isIntersecting)).observe($("top-sentinel"));
}

function countUp(el, value, format) {
  if (reduceMotion() || !value) {
    el.textContent = format(value);
    return;
  }
  const start = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - start) / 700);
    el.textContent = format(value * (1 - Math.pow(1 - t, 3)));
    if (t < 1) el._count = requestAnimationFrame(step);
  };
  cancelAnimationFrame(el._count);
  el._count = requestAnimationFrame(step);
}

function roll(el, value, format, from = el._val) {
  cancelAnimationFrame(el._roll);
  if (reduceMotion() || from === undefined || from === value) {
    el._val = value;
    el.textContent = format(value);
    return;
  }
  const start = performance.now();
  const step = (now) => {
    const t = Math.max(0, Math.min(1, (now - start) / 600));
    el._val = t < 1 ? from + (value - from) * (1 - Math.pow(1 - t, 3)) : value;
    el.textContent = format(el._val);
    if (t < 1) el._roll = requestAnimationFrame(step);
  };
  el._val = from;
  el.textContent = format(from);
  el._roll = requestAnimationFrame(step);
}

function slideNumber(el, value, up) {
  el.textContent = value;
  if (reduceMotion()) return;
  el.animate([{ transform: `translateY(${up ? 14 : -14}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 240, easing: "cubic-bezier(.2, .8, .2, 1)" });
}

async function crossfade(el, src) {
  const next = new Image();
  next.src = src;
  await next.decode().catch(() => {});
  if (el._want !== src) return;
  if (!reduceMotion()) {
    const old = el.cloneNode();
    old.removeAttribute("id");
    old.alt = "";
    old.classList.add("fade-old");
    el.after(old);
    old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, easing: "ease-out", fill: "forwards" }).finished.catch(() => {}).then(() => old.remove());
  }
  el.src = src;
}
function swapImage(el, src) {
  el._want = src;
  crossfade(el, src);
}

function growFrom(el, from) {
  if (reduceMotion() || !from?.width) return;
  const to = el.getBoundingClientRect();
  if (!to.width) return;
  const x = from.left + from.width / 2 - (to.left + to.width / 2);
  const y = from.top + from.height / 2 - (to.top + to.height / 2);
  el.animate([{ transform: `translate(${x}px, ${y}px) scale(${from.width / to.width})` }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.2, .8, .2, 1)" });
}

const HERO = [["c1", "sneaker", ["sunset", "violet", "jade", "sand"]], ["c2", "jersey", ["royal", "sunset", "crimson", "teal"]], ["c3", "backpack", ["jade", "royal", "navy", "violet"]]];
let heroAt = 0;
setInterval(() => {
  if (reduceMotion() || document.hidden || $("dialog").open || currentTab() !== "shop" || $("hero").hidden || scrollY > 360) return;
  heroAt += 1;
  const [cls, key, colors] = HERO[(heroAt - 1) % 3];
  const el = document.querySelector(`.hero-card.${cls}:not(.fade-old)`);
  swapImage(el, img(key, colors[Math.ceil(heroAt / 3) % colors.length]));
}, 1600);

function markRow(el) {
  const row = el?.closest("tr");
  if (!row) return;
  row.classList.add("row-mark");
  setTimeout(() => row.scrollIntoView({ block: "nearest", behavior: reduceMotion() ? "auto" : "smooth" }), 80);
  setTimeout(() => row.classList.remove("row-mark"), 2600);
}

function flyToCart(from, src) {
  const to = document.querySelector(".cart-link")?.getBoundingClientRect();
  if (reduceMotion() || !to?.width || !from?.width) return;
  const size = 120;
  const ghost = document.createElement("img");
  ghost.src = src;
  ghost.alt = "";
  ghost.className = "fly";
  ghost.style.left = `${from.left + from.width / 2 - size / 2}px`;
  ghost.style.top = `${from.top + from.height / 2 - size / 2}px`;
  document.body.append(ghost);
  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  ghost.animate([
    { transform: "none", opacity: 1 },
    { transform: `translate(${dx * 0.55}px, ${dy * 0.75 - 40}px) scale(.6)`, opacity: 1, offset: 0.55 },
    { transform: `translate(${dx}px, ${dy}px) scale(.12)`, opacity: 0.3 },
  ], { duration: 620, easing: "cubic-bezier(.4, 0, .3, 1)" }).finished.catch(() => {}).then(() => ghost.remove());
}

const hero = $("hero");
hero.addEventListener("pointermove", (e) => {
  if (reduceMotion() || e.pointerType !== "mouse") return;
  const r = hero.getBoundingClientRect();
  hero.style.setProperty("--mx", ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
  hero.style.setProperty("--my", ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
});
hero.addEventListener("pointerleave", () => ["--mx", "--my"].forEach((v) => hero.style.removeProperty(v)));

function renderTab(name) {
  ({ shop: renderShop, cart: renderCart, mine: renderMine, orders: renderOrders, admin: renderAdmin }[name] || (() => {}))();
}

const currentTab = () => document.querySelector(".nav-item.active").dataset.tab;

window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => renderTab(currentTab()));

let account = local.get("shop_account", "C002");
const user = () => account;
const personSvg = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="12" cy="8.5" r="3.6" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M4.8 19.5c1.2-3.4 4-5.2 7.2-5.2s6 1.8 7.2 5.2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
function setAccount(id) {
  account = id;
  local.set("shop_account", id);
  renderAccount();
  renderTab(currentTab());
}
function renderAccount() {
  const btn = $("account-btn");
  const c = account && customerById(account);
  btn.classList.toggle("signed-in", !!c);
  btn.setAttribute("aria-label", c ? `帳號 ${c.id}` : "登入");
  btn.innerHTML = c
    ? `<span class="avatar">${personSvg}</span><span>${c.id}</span><svg class="caret" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="m7 10 5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`
    : `<span class="avatar">${personSvg}</span><span>登入</span>`;
  $("account-menu").innerHTML = c
    ? `<div class="account-head"><strong>${c.id}</strong><small>${esc(c.email)}</small></div>
       <button role="menuitem" data-acc="mine">我的訂單</button>
       <button role="menuitem" data-acc="fav">我的收藏</button>
       <button role="menuitem" data-acc="switch">切換帳號</button>
       <button role="menuitem" data-acc="out" class="out">登出</button>`
    : "";
}
function closeAccountMenu() {
  $("account-menu").hidden = true;
  $("account-btn").setAttribute("aria-expanded", "false");
}
$("account-btn").addEventListener("click", (e) => {
  e.stopPropagation();
  if (!account) return openLogin();
  const open = $("account-menu").hidden;
  $("account-menu").hidden = !open;
  $("account-btn").setAttribute("aria-expanded", String(open));
});
$("account-menu").addEventListener("click", (e) => {
  const b = e.target.closest("[data-acc]");
  if (!b) return;
  closeAccountMenu();
  const act = b.dataset.acc;
  if (act === "mine") showTab("mine");
  if (act === "fav") { filter = FAV; showTab("shop"); }
  if (act === "switch") openLogin();
  if (act === "out") { setAccount(null); toast("已登出"); }
});
document.addEventListener("click", (e) => {
  if (!e.target.closest("#account")) closeAccountMenu();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeAccountMenu();
});
const QUICK_ACCOUNTS = ["C002", "C060", "C001"];
function openLogin(next) {
  const quick = QUICK_ACCOUNTS.map(customerById).filter(Boolean);
  openDialog(`
    <form class="form login" id="login-form" novalidate>
      <h2>登入</h2>
      <p class="muted">登入後可以結帳、看自己的訂單，收藏也會幫你記住。</p>
      <label>Email 或顧客編號<input name="who" autocomplete="username" placeholder="例如 C001" required></label>
      <p class="field-error" id="login-error" role="alert"></p>
      <button class="btn wide go" type="submit">登入</button>
      ${quick.length ? `<div class="quick-login"><span>示範帳號</span>${quick.map((c) => `<button type="button" class="chip" data-login="${c.id}">${c.id}<small>${esc(c.email)}</small></button>`).join("")}</div>` : ""}
    </form>`, "small");
  const form = $("login-form");
  const done = (id) => {
    closeDialog();
    setAccount(id);
    toast(`已登入 ${id}`);
    if (next) next();
  };
  form.querySelector("input").focus();
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const v = form.who.value.trim();
    const c = db.customers.find((x) => x.id === v.toUpperCase() || x.email.toLowerCase() === v.toLowerCase());
    if (!c) {
      $("login-error").textContent = v ? "找不到這個帳號，請確認 Email 或顧客編號。" : "請輸入 Email 或顧客編號。";
      form.who.focus();
      return;
    }
    done(c.id);
  });
  form.addEventListener("click", (e) => {
    const b = e.target.closest("[data-login]");
    if (b) done(b.dataset.login);
  });
}
const requireLogin = (next) => {
  if (account) return true;
  openLogin(next);
  return false;
};

function openDialog(html, cls = "") {
  const d = $("dialog");
  d.className = cls;
  $("dialog-body").onclick = null;
  $("dialog-body").innerHTML = html;
  if (!d.open) d.showModal();
  return d;
}
const closeDialog = () => $("dialog").close();
$("dialog-close").addEventListener("click", closeDialog);
$("dialog").addEventListener("click", (e) => {
  if (e.target.id === "dialog") closeDialog();
});

function confirmBox(text, okLabel = "確定") {
  return new Promise((resolve) => {
    openDialog(`<div class="confirm"><p>${esc(text)}</p><div class="actions end"><button class="ghost" data-c="0">取消</button><button class="btn danger" data-c="1">${okLabel}</button></div></div>`, "small");
    const d = $("dialog");
    const onClose = () => resolve(false);
    d.addEventListener("close", onClose, { once: true });
    $("dialog-body").onclick = (e) => {
      const b = e.target.closest("[data-c]");
      if (!b) return;
      d.removeEventListener("close", onClose);
      $("dialog-body").onclick = null;
      closeDialog();
      resolve(b.dataset.c === "1");
    };
  });
}

let toastTimer;
function toast(text, kind = "", action) {
  const t = $("toast");
  t.textContent = text;
  if (action) {
    const b = document.createElement("button");
    b.textContent = action.label;
    b.onclick = () => {
      t.className = "toast";
      action.run();
    };
    t.append(b);
  }
  t.className = `toast show ${kind} ${action ? "has-action" : ""}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.className = "toast"), action ? 4000 : 2400);
}

let filter = "全部";
const FAV = "收藏";
const favKey = () => `shop_fav_${user()}`;
const getFavs = () => new Set(local.get(favKey(), []));
function toggleFav(pid) {
  const favs = getFavs();
  favs.has(pid) ? favs.delete(pid) : favs.add(pid);
  local.set(favKey(), [...favs]);
  return favs.has(pid);
}
const heartSvg = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.4 4.5 6.9 4.5c2 0 3.4 1.1 5.1 3 1.7-1.9 3.1-3 5.1-3 3.5 0 5.5 3.5 4.2 6.8-1.8 4.6-9.3 9.2-9.3 9.2z"/></svg>';
const heartBtn = (pid, on) => `<button class="heart ${on ? "on" : ""}" data-fav="${pid}" aria-pressed="${on}" aria-label="${on ? "取消收藏" : "加入收藏"}">${heartSvg}</button>`;
const SHOP_HEAD = { 全部: ["SHOP ALL", "全部商品"], 服裝: ["APPAREL", "服裝"], 鞋款: ["SHOES", "鞋款"], 配件: ["ACCESSORIES", "配件"], [FAV]: ["FAVORITES", "我的收藏"] };
document.addEventListener("click", (e) => {
  const h = e.target.closest("[data-fav]");
  if (!h) return;
  e.stopPropagation();
  if (!account) {
    if ($("dialog").open) closeDialog();
    openLogin();
    return;
  }
  const on = toggleFav(h.dataset.fav);
  document.querySelectorAll(`[data-fav="${h.dataset.fav}"]`).forEach((b) => {
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", on);
    b.setAttribute("aria-label", on ? "取消收藏" : "加入收藏");
    b.classList.remove("pop");
    void b.offsetWidth;
    b.classList.add("pop");
  });
  if (filter === FAV && !on && currentTab() === "shop") renderShop();
}, true);
$("search").addEventListener("input", renderShop);
$("hero-shop").addEventListener("click", () => $("category-filter").scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "start" }));
$("hero-hot").addEventListener("click", () => {
  $("sort").value = "popular";
  renderShop();
  replay($("product-grid"), "enter");
  $("category-filter").scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "start" });
});
$("sort").addEventListener("change", renderShop);
$("category-filter").addEventListener("click", (e) => {
  const cat = e.target.closest("[data-cat]")?.dataset.cat;
  if (!cat || cat === filter) return;
  filter = cat;
  renderShop();
  replay($("product-grid"), "enter");
});

function soldCount() {
  const n = {};
  db.orders.forEach((o) => o.status !== "已取消" && o.items.forEach((i) => (n[i.product] = (n[i.product] || 0) + i.qty)));
  return n;
}

const promoTile = (i) => `<button class="product promo" type="button" data-hot style="--i:${i}">
  <span class="promo-art" aria-hidden="true"><img src="img/p/bottle_sunset.webp" alt=""><img src="img/p/socks_teal.webp" alt=""></span>
  <strong>滿 ${money(FREE_SHIPPING)} 免運</strong><span>看熱銷商品 <i aria-hidden="true">→</i></span></button>`;
$("product-grid").addEventListener("click", (e) => e.target.closest("[data-hot]") && $("hero-hot").click());

function renderShop() {
  const cats = ["全部", ...new Set(db.products.filter((p) => p.active).map((p) => p.category))];
  if (!cats.includes(filter) && filter !== FAV) filter = "全部";
  $("category-filter").innerHTML = [...cats, FAV].map((c) => `<button class="seg ${c === filter ? "active" : ""} ${c === FAV ? "seg-fav" : ""}" data-cat="${esc(c)}">${c === FAV ? `${heartSvg}收藏` : esc(c)}</button>`).join("");
  const q = $("search").value.trim();
  const sold = soldCount();
  const favs = getFavs();
  const activeCount = db.products.filter((p) => p.active).length;
  const [eyebrow, title] = SHOP_HEAD[filter] || [filter, filter];
  $("shop-eyebrow").textContent = eyebrow;
  $("shop-title").textContent = title;
  $("hero").hidden = filter !== "全部";
  $("shop-sub").textContent = `${activeCount} 種商品・${COLORS.length} 款配色・單筆滿 ${money(FREE_SHIPPING)} 免運`;
  let list = db.products.filter((p) => p.active && (filter === "全部" || (filter === FAV ? favs.has(p.id) : p.category === filter)) && (!q || p.name.includes(q)));
  const sort = $("sort").value;
  if (sort === "price-asc") list = [...list].sort((a, b) => a.price - b.price);
  if (sort === "price-desc") list = [...list].sort((a, b) => b.price - a.price);
  if (sort === "popular") list = [...list].sort((a, b) => (sold[b.id] || 0) - (sold[a.id] || 0));
  $("product-grid").innerHTML = list.length
    ? list.map((p, i) => `
      <article class="product" style="--i:${i}">
        <button class="product-img pair" data-open="${p.id}" aria-label="查看${esc(p.name)}">${pairImgs(p).map((src, i) => `<img src="${src}" alt="${i ? "" : esc(p.name)}" loading="lazy">`).join("")}</button>
        <div class="product-body">
          <div class="product-head"><h3><button class="link" data-open="${p.id}">${esc(p.name)}</button></h3><strong class="price">${money(p.price)}</strong></div>
          <p class="tagline">${esc(taglineOf(p))}</p>
          <div class="product-foot"><button class="more" data-open="${p.id}">查看商品 <span aria-hidden="true">→</span></button>${heartBtn(p.id, favs.has(p.id))}</div>
        </div>
      </article>`).join("") + (filter === "全部" && list.length % 4 === 3 ? promoTile(list.length) : "")
    : `<p class="empty">${filter === FAV ? "還沒有收藏的商品，按商品卡片上的愛心就會出現在這裡。" : "找不到符合的商品。"}</p>`;
}

const picker = { pid: null, color: null, size: null, qty: 1 };
function openProduct(pid, from) {
  const p = productById(pid);
  if (!p) return;
  Object.assign(picker, { pid, color: DEFAULT_COLOR[p.key] || COLORS[0].key, size: p.sizes.length === 1 ? p.sizes[0] : null, qty: 1 });
  const points = String(p.description || "").split(/[；。]/).map((x) => x.trim()).filter(Boolean);
  const fav = getFavs().has(p.id);
  openDialog(`
    <div class="detail">
      <section class="stage-card">
        <div class="stage-view">
          <div class="detail-img"><img id="detail-img" src="${img(p.key, picker.color)}" alt="${esc(p.name)}"></div>
          ${heartBtn(p.id, fav)}
        </div>
        <div class="stage-caption">
          <h2>${esc(p.name)}<span class="dot">・</span><span id="color-name">${colorByKey[picker.color].name}</span></h2>
          <p class="muted" id="pick-line">${esc(p.category)}・${p.id}</p>
          <p class="detail-price">${money(p.price)}</p>
        </div>
      </section>
      <section class="detail-info">
        <div class="opt"><div class="opt-head"><h3>顏色</h3><span id="color-name-2">${colorByKey[picker.color].name}</span></div>
          <div class="swatches">${COLORS.map((c) => `<button class="swatch-btn ${c.key === picker.color ? "on" : ""}" data-color="${c.key}" style="--c:${c.hex}" aria-label="${c.name}" title="${c.name}"></button>`).join("")}</div></div>
        <div class="opt"><div class="opt-head"><h3>尺寸</h3><span id="size-name">${picker.size ? esc(picker.size) : "請選擇"}</span></div>
          <div class="sizes">${p.sizes.map((s) => `<button class="size-btn ${s === picker.size ? "on" : ""}" data-size="${esc(s)}">${esc(s)}</button>`).join("")}</div></div>
        ${points.length ? `<div class="opt"><div class="opt-head"><h3>商品特色</h3></div><ul class="points">${points.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
        <div class="buy">
          <div class="buy-row"><span class="buy-label">數量</span><div class="qty"><button data-q="-1" aria-label="減少">−</button><span id="pick-qty">1</span><button data-q="1" aria-label="增加">+</button></div>
            <span class="buy-sub">小計 <strong id="pick-sub">${money(p.price)}</strong></span></div>
          <p class="form-msg" id="pick-msg"></p>
          <button class="btn wide go" id="pick-add">加入購物車<span class="go-arrow" aria-hidden="true">→</span></button>
        </div>
      </section>
    </div>`, "wide product-dialog");
  $("pick-sub")._val = p.price;
  growFrom(document.querySelector(".stage-view .detail-img"), from);
  const updateLine = () => {
    $("size-name").textContent = picker.size || "請選擇";
    $("pick-line").textContent = `${p.category}・${p.id}${picker.size ? `・${picker.size}` : ""}${picker.qty > 1 ? `・×${picker.qty}` : ""}`;
    roll($("pick-sub"), p.price * picker.qty, money);
  };
  $("dialog-body").onclick = (e) => {
    const c = e.target.closest("[data-color]");
    const s = e.target.closest("[data-size]");
    const q = e.target.closest("[data-q]");
    if (c) {
      picker.color = c.dataset.color;
      swapImage($("detail-img"), img(p.key, picker.color));
      $("color-name").textContent = $("color-name-2").textContent = colorByKey[picker.color].name;
      document.querySelectorAll(".swatch-btn").forEach((b) => b.classList.toggle("on", b === c));
    }
    if (s) {
      picker.size = s.dataset.size;
      document.querySelectorAll(".size-btn").forEach((b) => b.classList.toggle("on", b === s));
      $("pick-msg").textContent = "";
    }
    if (q) {
      const was = picker.qty;
      picker.qty = Math.min(20, Math.max(1, picker.qty + Number(q.dataset.q)));
      if (picker.qty !== was) slideNumber($("pick-qty"), picker.qty, picker.qty > was);
    }
    if (s || q) updateLine();
    if (e.target.closest("#pick-add")) {
      if (!picker.size) {
        $("pick-msg").textContent = "請先選尺寸。";
        document.querySelector(".sizes")?.classList.remove("shake");
        void document.querySelector(".sizes")?.offsetWidth;
        document.querySelector(".sizes")?.classList.add("shake");
        return;
      }
      const from = $("detail-img").getBoundingClientRect();
      const src = img(p.key, picker.color);
      addToCart(picker.pid, picker.color, picker.size, picker.qty);
      closeDialog();
      flyToCart(from, src);
    }
  };
}

document.addEventListener("click", (e) => {
  const open = e.target.closest("[data-open]");
  if (open) openProduct(open.dataset.open, (open.closest(".product")?.querySelector(".product-img img") || open.querySelector("img"))?.getBoundingClientRect());
});

const cartKey = (pid, color, size) => `${pid}|${color}|${size}`;
const getCart = () => local.get("shop_cart_v2", {});
function setCart(cart) {
  local.set("shop_cart_v2", cart);
  const n = Object.values(cart).reduce((s, v) => s + v, 0);
  const badge = $("cart-count");
  if (String(n || "") !== badge.textContent && n) {
    badge.classList.remove("bump");
    void badge.offsetWidth;
    badge.classList.add("bump");
  }
  badge.textContent = n || "";
}

function addToCart(pid, color, size, qty = 1) {
  const cart = getCart();
  const k = cartKey(pid, color, size);
  cart[k] = Math.min(20, (cart[k] || 0) + qty);
  setCart(cart);
  toast(`已加入購物車：${productById(pid).name}（${colorByKey[color].name}・${size}）`, "", currentTab() === "cart" ? null : { label: "查看購物車", run: () => showTab("cart") });
  if (currentTab() === "cart") renderCart();
}

function cartLines() {
  return Object.entries(getCart()).map(([k, qty]) => {
    const [pid, color, size] = k.split("|");
    return { k, p: productById(pid), color, size, qty };
  }).filter((l) => l.p && l.p.active && l.qty > 0);
}

let cartWas = new Map();
function renderCart() {
  const lines = cartLines();
  const sub = lines.reduce((s, l) => s + l.p.price * l.qty, 0);
  const ship = shippingOf(sub);
  $("cart-customer").textContent = user() || "未登入";
  $("cart-body").innerHTML = lines.length
    ? lines.map((l) => `<tr>
        <td><div class="cart-item"><img src="${img(l.p.key, l.color)}" alt=""><div><span>${esc(l.p.name)}</span><small>${colorByKey[l.color]?.name || l.color}・${esc(l.size)}</small></div></div></td>
        <td class="num">${money(l.p.price)}</td>
        <td><div class="qty"><button data-k="${l.k}" data-d="-1" aria-label="減少">−</button><span data-qty="${l.k}">${l.qty}</span><button data-k="${l.k}" data-d="1" aria-label="增加">+</button></div></td>
        <td class="num" data-line="${l.k}">${money(l.p.price * l.qty)}</td>
        <td class="num"><button class="icon-btn" data-remove="${l.k}">移除</button></td>
      </tr>`).join("")
    : `<tr><td colspan="5" class="empty">購物車是空的，到「商品」挑幾樣吧。</td></tr>`;
  $("cart-clear").hidden = !lines.length;
  lines.forEach((l) => {
    const was = cartWas.get(l.k);
    if (!was || was === l.qty) return;
    roll(document.querySelector(`[data-line="${l.k}"]`), l.p.price * l.qty, money, l.p.price * was);
    slideNumber(document.querySelector(`[data-qty="${l.k}"]`), l.qty, l.qty > was);
  });
  cartWas = new Map(lines.map((l) => [l.k, l.qty]));
  roll($("cart-subtotal"), sub, money);
  roll($("cart-shipping"), ship, (v) => (v === 0 && sub >= FREE_SHIPPING ? "免運" : money(v)));
  roll($("cart-total"), sub + ship, money);
  $("free-hint").textContent = sub > 0 && sub < FREE_SHIPPING ? `再買 ${money(FREE_SHIPPING - sub)} 就免運` : sub >= FREE_SHIPPING ? "已達免運門檻" : `滿 ${money(FREE_SHIPPING)} 免運`;
  $("checkout").disabled = !lines.length;
}

$("cart-body").addEventListener("click", (e) => {
  const b = e.target.closest("[data-k]");
  const r = e.target.closest("[data-remove]");
  if (!b && !r) return;
  const cart = getCart();
  if (b) cart[b.dataset.k] = Math.min(20, Math.max(0, (cart[b.dataset.k] || 0) + Number(b.dataset.d)));
  const gone = r || (b && !cart[b.dataset.k]) ? e.target.closest("tr") : null;
  if (r) cart[r.dataset.remove] = 0;
  Object.keys(cart).forEach((k) => !cart[k] && delete cart[k]);
  setCart(cart);
  if (!gone || reduceMotion()) return renderCart();
  gone.inert = true;
  gone.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateX(40px)" }], { duration: 220, easing: "ease-in", fill: "forwards" }).finished.catch(() => {}).then(renderCart);
});

$("cart-continue").addEventListener("click", () => showTab("shop"));
$("cart-clear").addEventListener("click", async () => {
  if (await confirmBox("確定要清空購物車嗎？", "清空")) {
    setCart({});
    renderCart();
  }
});

$("checkout").addEventListener("click", () => {
  if (!requireLogin(() => $("checkout").click())) return;
  const c = customerById(user());
  const last = db.orders.filter((o) => o.customer === user() && o.address).at(-1);
  const lines = cartLines();
  const sub = lines.reduce((s, l) => s + l.p.price * l.qty, 0);
  openDialog(`
    <form class="form" id="checkout-form" novalidate>
      <h2>填寫收件資料</h2>
      <div class="grid-form">
        <label>手機<input name="phone" value="${esc(c?.phone)}" placeholder="0912-345-678" required></label>
        <label>縣市<select name="city">${CITIES.map((x) => `<option ${x === c?.city ? "selected" : ""}>${x}</option>`).join("")}</select></label>
        <label class="span-2">地址<input name="address" value="${esc(last?.address || "")}" placeholder="路名、門牌號碼" required maxlength="60"></label>
      </div>
      <fieldset class="pay"><legend>付款方式</legend>
        ${["信用卡", "貨到付款", "ATM 轉帳"].map((x, i) => `<label class="pay-option"><input type="radio" name="payment" value="${x}" ${i === 0 ? "checked" : ""}><span>${x}</span></label>`).join("")}
      </fieldset>
      <label class="full">備註<input name="note" maxlength="80" placeholder="選填"></label>
      <div class="sum-line"><span>共 ${lines.reduce((s, l) => s + l.qty, 0)} 件</span><strong>應付 ${money(sub + shippingOf(sub))}</strong></div>
      <p class="form-msg" id="form-msg"></p>
      <div class="actions end"><button type="button" class="ghost" id="form-cancel">返回</button><button class="btn go" type="submit">確認下單<span class="go-arrow" aria-hidden="true">→</span></button></div>
    </form>`);
  $("form-cancel").onclick = closeDialog;
  $("checkout-form").onsubmit = submitOrder;
});

const PHONE = /^09\d{2}-?\d{3}-?\d{3}$/;

async function submitOrder(e) {
  e.preventDefault();
  const f = e.target;
  const data = Object.fromEntries(new FormData(f));
  const bad = { phone: !PHONE.test(data.phone.trim()), address: data.address.trim().length < 5 };
  Object.entries(bad).forEach(([k, v]) => f[k].classList.toggle("bad", v));
  const errs = [bad.phone && "手機格式（例如 0912-345-678）", bad.address && "地址"].filter(Boolean);
  if (errs.length) {
    $("form-msg").textContent = `請確認：${errs.join("、")}`;
    return;
  }
  const lines = cartLines();
  try {
    const order = await Store.createOrder({
      customer: user(), payment: data.payment, phone: data.phone.trim(), city: data.city,
      address: data.address.trim(), note: data.note.trim(),
      items: lines.map((l) => ({ product: l.p.id, color: l.color, size: l.size, qty: l.qty, price: l.p.price })),
    });
    setCart({});
    await reload();
    ranOrder(order);
    const sub = orderTotal(order);
    openDialog(`
      <div class="done">
        <div class="done-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="28" height="28"><path class="tick" pathLength="1" d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
        <h2>訂單已成立</h2>
        <p>訂單編號 <b>${order.id}</b>，應付 ${money(sub + shippingOf(sub))}（${esc(order.payment)}）。</p>
        <p class="muted">出貨後狀態會更新，可以在「我的訂單」查看。</p>
        <div class="actions end"><button class="ghost" id="done-orders">查看訂單</button><button class="btn" id="done-shop">繼續購物</button></div>
      </div>`, "small");
    $("done-orders").onclick = () => { closeDialog(); showTab("mine"); openOrder(order.id); };
    $("done-shop").onclick = () => { closeDialog(); showTab("shop"); };
    renderCart();
  } catch (err) {
    $("form-msg").textContent = err.message;
  }
}

let orderPage = 0;
const found = { customers: null, products: null, orders: null };
const like = (cols, q) => cols.map((c) => `${c} LIKE N'%${q.replace(/'/g, "''")}%'`).join(" OR ");
const FIND = {
  customers: { input: "c-search", label: "查詢顧客", sql: (q) => `SELECT * FROM 顧客\nWHERE ${like(["顧客編號", "電子郵件", "縣市"], q)}\nORDER BY 顧客編號;` },
  products: { input: "p-search", label: "查詢商品", sql: (q) => `SELECT * FROM 商品\nWHERE ${like(["商品編號", "商品名稱"], q)}\nORDER BY 商品編號;` },
  orders: { input: "o-search", label: "查詢訂單", sql: (q, st) => `SELECT * FROM 訂單\nWHERE ${[q && `(${like(["訂單編號", "顧客編號"], q)})`, st && `狀態 = N'${st}'`].filter(Boolean).join("\n  AND ")}\nORDER BY 訂購日期 DESC, 訂單編號 DESC;` },
};
let findTurn = 0;
async function runFind(table) {
  const turn = ++findTurn;
  const q = $(FIND[table].input).value.trim();
  const status = table === "orders" ? $("o-status").value : "";
  orderPage = 0;
  custPage = 0;
  if (Store.mode !== "server" || (!q && !status)) {
    found[table] = null;
    renderTab(currentTab());
    return;
  }
  try {
    const ids = await Store.search(table, table === "orders" ? { q, status } : { q });
    if (turn !== findTurn) return;
    found[table] = new Set(ids);
    renderTab(currentTab());
    const sql = FIND[table].sql(q, status);
    showRan(`${FIND[table].label}（${ids.length.toLocaleString("en-US")} 筆）`, sql, sql);
  } catch (err) {
    toast(err.message, "error");
  }
}
document.querySelectorAll("[data-find]").forEach((f) => {
  f.addEventListener("submit", (e) => { e.preventDefault(); runFind(f.dataset.find); });
  f.addEventListener("input", (e) => {
    if (Store.mode !== "server" || e.target.tagName === "SELECT" || !e.target.value) runFind(f.dataset.find);
  });
});

function renderOrders() {
  renderDbBar();
  renderOrderTable();
}

function filteredOrders() {
  const q = $("o-search").value.trim();
  const st = $("o-status").value;
  if (Store.mode === "server") return found.orders ? db.orders.filter((o) => found.orders.has(o.id)) : db.orders;
  return db.orders.filter((o) => (!st || o.status === st) && (!q || o.id.includes(q.toUpperCase()) || o.customer.includes(q.toUpperCase())));
}

function renderOrderTable() {
  const list = filteredOrders();
  const per = 12;
  const pages = Math.max(1, Math.ceil(list.length / per));
  orderPage = Math.min(orderPage, pages - 1);
  $("o-body").innerHTML = list.length
    ? list.slice(orderPage * per, orderPage * per + per).map((o) => `
      <tr class="clickable" data-order="${o.id}" tabindex="0">
        <td>${o.id}</td><td>${o.date}</td><td>${o.customer}</td>
        <td class="ellipsis">${o.items.map((i) => `${esc(productById(i.product)?.name || i.product)} ×${i.qty}`).join("、")}</td>
        <td class="num">${money(orderTotal(o))}</td><td><span class="status s${STATUSES.indexOf(o.status)}">${o.status}</span></td>
      </tr>`).join("")
    : `<tr><td colspan="6" class="empty">沒有符合的訂單。</td></tr>`;
  $("o-page").textContent = `${orderPage + 1} / ${pages}（共 ${list.length.toLocaleString("en-US")} 筆）`;
  $("o-prev").disabled = orderPage === 0;
  $("o-next").disabled = orderPage >= pages - 1;
}
$("o-prev").addEventListener("click", () => { orderPage -= 1; renderOrderTable(); });
$("o-next").addEventListener("click", () => { orderPage += 1; renderOrderTable(); });
$("o-body").addEventListener("click", (e) => {
  const r = e.target.closest("[data-order]");
  if (r) openOrder(r.dataset.order);
});
$("o-body").addEventListener("keydown", (e) => {
  const r = e.target.closest("[data-order]");
  if (r && e.key === "Enter") openOrder(r.dataset.order);
});

function renderMine() {
  if (!account) {
    $("mine-summary").innerHTML = "";
    $("mine-title").textContent = "我的訂單";
    $("mine-body").innerHTML = `<tr><td colspan="5" class="empty">登入後就能看到你的訂單。<button class="btn-sm" data-login-open>登入</button></td></tr>`;
    return;
  }
  $("mine-title").textContent = `${user()} 的訂單`;
  const list = db.orders.filter((o) => o.customer === user());
  const me = customerById(user());
  const paid = list.filter((o) => o.status !== "已取消");
  const spent = paid.reduce((s, o) => s + orderTotal(o) + shippingOf(orderTotal(o)), 0);
  const pieces = paid.reduce((s, o) => s + o.items.reduce((a, i) => a + i.qty, 0), 0);
  $("mine-summary").innerHTML = `
    <div class="member-id"><span class="member-avatar">${personSvg}</span><div><strong>${esc(user())}</strong><small>${esc(me?.city || "")}・${me?.joined ? `${me.joined.slice(0, 4)} 年加入` : "會員"}</small></div></div>
    <div class="member-stat"><span>訂單</span><strong data-count="${list.length}">${list.length}</strong></div>
    <div class="member-stat"><span>累計消費</span><strong data-money="${spent}">${money(spent)}</strong></div>
    <div class="member-stat"><span>買過的件數</span><strong data-count="${pieces}">${pieces}</strong></div>`;
  $("mine-summary").querySelectorAll("[data-money]").forEach((el) => countUp(el, Number(el.dataset.money), money));
  $("mine-summary").querySelectorAll("[data-count]").forEach((el) => countUp(el, Number(el.dataset.count), (n) => Math.round(n).toLocaleString("en-US")));
  const thumbs = (o) => `<span class="thumbs">${o.items.slice(0, 3).map((i) => `<img src="${img(productById(i.product)?.key || "jersey", i.color)}" alt="">`).join("")}${o.items.length > 3 ? `<em>+${o.items.length - 3}</em>` : ""}</span>`;
  $("mine-body").innerHTML = list.length
    ? list.map((o) => `
      <tr class="clickable" data-order="${o.id}" tabindex="0">
        <td>${o.id}</td><td>${o.date}</td>
        <td class="ellipsis"><div class="order-items">${thumbs(o)}<span>${o.items.map((i) => `${esc(productById(i.product)?.name || i.product)} ×${i.qty}`).join("、")}</span></div></td>
        <td class="num">${money(orderTotal(o) + shippingOf(orderTotal(o)))}</td><td><span class="status s${STATUSES.indexOf(o.status)}">${o.status}</span></td>
      </tr>`).join("")
    : `<tr><td colspan="5" class="empty">還沒有訂單，去逛逛吧。</td></tr>`;
}
$("mine-body").addEventListener("click", (e) => {
  if (e.target.closest("[data-login-open]")) return openLogin();
  const r = e.target.closest("[data-order]");
  if (r) openOrder(r.dataset.order);
});
$("mine-body").addEventListener("keydown", (e) => {
  const r = e.target.closest("[data-order]");
  if (r && e.key === "Enter") openOrder(r.dataset.order);
});

function openOrder(id) {
  const o = db.orders.find((x) => x.id === id);
  if (!o) return;
  const sub = orderTotal(o);
  openDialog(`
    <div class="order-detail">
      <h2>訂單 ${o.id}</h2>
      <dl class="kv">
        <dt>日期</dt><dd>${o.date}</dd><dt>顧客</dt><dd>${o.customer}</dd>
        <dt>收件電話</dt><dd>${esc(o.phone || "")}</dd><dt>地址</dt><dd>${esc(o.city)}${esc(o.address || "")}</dd>
        <dt>付款</dt><dd>${esc(o.payment)}</dd>${o.note ? `<dt>備註</dt><dd>${esc(o.note)}</dd>` : ""}
      </dl>
      <table class="table"><thead><tr><th>商品</th><th>顏色／尺寸</th><th class="num">單價</th><th class="num">數量</th><th class="num">小計</th></tr></thead><tbody>
        ${o.items.map((i) => `<tr><td><div class="cart-item">${productById(i.product) ? `<img src="${img(productById(i.product).key, i.color)}" alt="">` : ""}<span>${esc(productById(i.product)?.name || i.product)}</span></div></td><td>${colorByKey[i.color]?.name || i.color}／${esc(i.size)}</td><td class="num">${money(i.price)}</td><td class="num">${i.qty}</td><td class="num">${money(i.price * i.qty)}</td></tr>`).join("")}
      </tbody></table>
      <dl class="sum"><dt>商品金額</dt><dd>${money(sub)}</dd><dt>運費</dt><dd>${shippingOf(sub) ? money(shippingOf(sub)) : "免運"}</dd><dt class="total">總計</dt><dd class="total">${money(sub + shippingOf(sub))}</dd></dl>
      ${document.body.dataset.side === "back" ? `<div class="history" id="od-history"></div>
      <div class="actions between">
        <button class="ghost danger-text" id="od-delete">刪除訂單</button>
        <div class="actions"><label class="inline">狀態 <select id="od-status">${STATUSES.map((s) => `<option ${s === o.status ? "selected" : ""}>${s}</option>`).join("")}</select></label><button class="btn" id="od-save">儲存</button></div>
      </div>` : `<p class="muted">訂單狀態：${o.status}</p>`}
    </div>`, "wide");
  if (document.body.dataset.side !== "back") return;
  Store.orderHistory(o.id).then((logs) => {
    if (!$("od-history")) return;
    $("od-history").innerHTML = `<h3>狀態紀錄 <span class="muted small">由觸發程序自動記錄</span></h3>${logs.length
      ? `<ol>${logs.map((l) => `<li><span class="status ${STATUS_CLASS[l.from] || ""}">${esc(l.from)}</span><span class="arrow" aria-hidden="true">→</span><span class="status ${STATUS_CLASS[l.to] || ""}">${esc(l.to)}</span><span class="muted small">${esc(l.time)}</span></li>`).join("")}</ol>`
      : `<p class="muted small">還沒改過狀態。改狀態按儲存後，資料庫會自動記一筆。</p>`}`;
  }).catch(() => {});
  $("od-save").onclick = async () => {
    const status = $("od-status").value;
    try {
      await Store.updateOrder(o.id, { status });
      flowAt = "訂單狀態紀錄_TRIGGER";
    } catch (err) {
      closeDialog();
      toast(err.message, "error");
      return;
    }
    await reload();
    closeDialog();
    renderOrders();
    markRow(document.querySelector(`#o-body [data-order="${o.id}"]`));
    showRan("修改訂單狀態（預存程序）", `EXEC 修改訂單狀態_PROC @訂單編號 = ${lit(o.id)}, @狀態 = ${lit(status)};`, `SELECT * FROM 訂單 WHERE 訂單編號 = ${lit(o.id)};\nSELECT * FROM 訂單狀態紀錄 WHERE 訂單編號 = ${lit(o.id)};`);
    toast(`訂單 ${o.id} 已改成「${status}」`);
  };
  $("od-delete").onclick = async () => {
    if (!(await confirmBox(`確定要刪除訂單 ${o.id}？刪除後無法復原。`, "刪除"))) return;
    try {
      await Store.deleteOrder(o.id);
    } catch (err) {
      toast(err.message, "error");
      return;
    }
    await reload();
    renderOrders();
    showRan("刪除訂單（明細一起刪）", `DELETE FROM 訂單 WHERE 訂單編號 = ${lit(o.id)};`, `SELECT * FROM 訂單 WHERE 訂單編號 = ${lit(o.id)};\nSELECT * FROM 訂單明細 WHERE 訂單編號 = ${lit(o.id)};`);
    toast(`已刪除訂單 ${o.id}`);
  };
}

$("o-export").addEventListener("click", () => {
  const rows = [["order_id", "date", "customer_id", "status", "product_id", "color", "size", "qty", "price"]];
  filteredOrders().forEach((o) => o.items.forEach((i) => rows.push([o.id, o.date, o.customer, o.status, i.product, i.color, i.size, i.qty, i.price])));
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["﻿" + rows.map((r) => r.join(",")).join("\n")], { type: "text/csv" }));
  a.download = "orders.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

let adminView = "home";
let custPage = 0;
document.querySelectorAll("[data-admin]").forEach((b) => b.addEventListener("click", () => {
  if (!b.classList.contains("active")) $("ran").hidden = true;
  if (b.dataset.admin === "orders") { showTab("orders"); return; }
  adminView = b.dataset.admin;
  showTab("admin");
}));

const ICONS = {
  table: '<rect x="3" y="4.5" width="18" height="15" rx="2"/><path d="M3 9.5h18M3 14.5h18M9 9.5v10"/>',
  view: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
  proc: '<circle cx="12" cy="12" r="9"/><path d="M10 8.5v7l5.5-3.5z"/>',
  code: '<path d="m8 7-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14"/>',
  page: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 8.5h18M6 6.3h.01M8.5 6.3h.01"/>',
  click: '<path d="m9 9 11 4-4.6 2-2 4.6z"/><path d="M4.5 4.5 6 6M9 3v2M3 9h2"/>',
  bolt: '<path d="M13 2.5 5 13.5h6l-1 8 8-11h-6z"/>',
};
function drawFlow(id, steps) {
  $(id).style.setProperty("--n", steps.length);
  $(id).innerHTML = steps.map(([icon, where, name, text], i) => `<div class="flow-step ${icon}" style="--i:${i}">
    <span class="flow-icon"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[icon]}</svg></span>
    <small>${where}</small><strong>${esc(name)}</strong><span class="flow-text">${esc(text)}</span></div>`).join("");
  playFlow(id);
}
function playFlow(id) {
  $(id).classList.remove("play");
  void $(id).offsetWidth;
  $(id).classList.add("play");
}

const VIEW_FROM = {
  熱銷商品前五名檢視: ["訂單明細、訂單、商品、分類", "JOIN 四張表"], 商品銷售檢視: ["商品、分類、訂單明細、訂單", "LEFT JOIN 四張表"],
  顧客RFM檢視: ["顧客、訂單金額檢視", "表和檢視表可以一起 JOIN"], 顧客公開資料檢視: ["顧客", "只拿三個欄位"],
  上架商品檢視: ["商品", "只拿上架中的"], 訂單金額檢視: ["訂單、訂單明細", "JOIN 兩張表"],
};
const VIEWS = [
  { name: "熱銷商品前五名檢視", note: "TOP 5 加上 JOIN 四張表，算出賣最多件的商品。", sql: "SELECT * FROM 熱銷商品前五名檢視 ORDER BY 銷售件數 DESC" },
  { name: "商品銷售檢視", note: "LEFT JOIN，沒賣過的商品也會列出來。", sql: "SELECT * FROM 商品銷售檢視 ORDER BY 銷售金額 DESC" },
  { name: "顧客RFM檢視", note: "每位顧客最近一次購買、購買次數、總金額，用 GROUP BY 一次算好。", sql: "SELECT TOP 20 * FROM 顧客RFM檢視 ORDER BY 總金額 DESC" },
  { name: "顧客公開資料檢視", note: "只給客服看的欄位，電子郵件和手機被藏起來。", sql: "SELECT TOP 20 * FROM 顧客公開資料檢視 ORDER BY 顧客編號" },
  { name: "上架商品檢視", note: "只來自一張表，可以透過它新增、修改；WITH CHECK OPTION 不讓資料改成下架。", sql: "SELECT * FROM 上架商品檢視 ORDER BY 商品編號" },
  { name: "訂單金額檢視", note: "訂單總金額不存在資料表裡，由明細即時加總。", sql: "SELECT TOP 20 * FROM 訂單金額檢視 ORDER BY 訂購日期 DESC, 訂單編號 DESC" },
];
$("v-name").innerHTML = VIEWS.map((v) => `<option>${v.name}</option>`).join("");
$("v-name").addEventListener("change", renderViews);
$("v-code").addEventListener("click", () => showCode($("v-name").value));
$("tg-code").addEventListener("click", () => showCode(flowAt));
$("pr-code").addEventListener("click", () => showCode($("pr-name").value));
$("tg-body").addEventListener("click", (e) => e.target.dataset.code && showCode(e.target.dataset.code));

const SQL_WORDS = /\b(CREATE|OR|ALTER|VIEW|PROC|TRIGGER|AS|ON|AFTER|INSTEAD|OF|INSERT|INTO|UPDATE|DELETE|SELECT|TOP|FROM|LEFT|INNER|JOIN|WHERE|AND|NOT|IN|IS|NULL|EXISTS|GROUP|BY|ORDER|HAVING|DESC|SET|VALUES|IF|ELSE|BEGIN|END|RETURN|DECLARE|OUTPUT|WITH|CHECK|OPTION|ROLLBACK|TRANSACTION|RAISERROR|CASE|WHEN|THEN|SUM|COUNT|MAX|MIN|AVG|DATEDIFF|GETDATE|CAST|ISNULL|ROUND|DISTINCT)\b/g;
const paintSql = (code) => code.split("\n").map((line) => {
  const at = line.indexOf("--");
  const body = at < 0 ? line : line.slice(0, at);
  return body.split(/(N?'[^']*')/).map((x, i) => (i % 2 ? `<i class="s">${esc(x)}</i>` : esc(x).replace(SQL_WORDS, "<b>$1</b>"))).join("") + (at < 0 ? "" : `<i class="c">${esc(line.slice(at))}</i>`);
}).join("\n");
const codeFile = (name) => (name.endsWith("_TRIGGER") ? "09_建立觸發程序.sql" : name.endsWith("_PROC") ? "07_建立預存程序.sql" : "03_建立檢視表.sql");
async function showCode(name) {
  try {
    const code = (await Store.code(name)).replace(/\r/g, "").trim();
    openDialog(`<div class="code-view"><h2>${esc(name)}</h2>
      <p class="muted">${Store.mode === "server" ? "這段程式碼是從 SQL Server 讀出來的。" : ""}建立的檔案：database/${codeFile(name)}</p>
      <pre class="sql">${paintSql(code)}</pre></div>`, "wide");
  } catch (err) {
    toast(err.message, "error");
  }
}

const PROCS = [
  {
    name: "查詢顧客訂單_PROC", kind: "傳入參數＋RETURN", back: "訂單清單＋RETURN",
    note: "傳入顧客編號，查這位顧客的所有訂單（程序裡查的是訂單金額檢視）。RETURN 0 找到、1 沒有這位顧客、2 還沒有訂單。",
    fields: [{ key: "顧客編號", value: "C002" }],
  },
  {
    name: "商品銷售統計_PROC", kind: "OUTPUT 傳出參數", back: "件數、金額（OUTPUT）",
    note: "傳入商品編號，用兩個 OUTPUT 參數傳回賣了幾件、賣了多少錢（不算已取消的訂單）。",
    fields: [{ key: "商品編號", value: "P06" }],
  },
  {
    name: "分類調價_PROC", kind: "預設值參數", back: "新定價＋改了幾筆",
    note: "整個分類一起調價。折數留空就用預設值 0.9（打 9 折）；@筆數 OUTPUT 傳回改了幾個商品。這個會真的改價格，可以按「還原示範資料」改回來。",
    fields: [{ key: "分類名稱", value: "配件", options: ["服裝", "鞋款", "配件"] }, { key: "折數", value: "", placeholder: "留空＝0.9" }],
  },
];
$("pr-name").innerHTML = PROCS.map((p) => `<option value="${p.name}">${p.name}（${p.kind}）</option>`).join("");
$("pr-name").addEventListener("change", renderProcForm);

function renderProcForm() {
  const p = PROCS.find((x) => x.name === $("pr-name").value) || PROCS[0];
  $("pr-note").textContent = p.note + (Store.mode === "server" ? "" : " 目前沒連資料庫，網頁會照同樣的規則算給你看；連 SQL Server 時由 C# 直接 EXEC 預存程序。");
  $("pr-form").innerHTML = p.fields.map((f) => `<label>${f.key}${f.options
    ? `<select name="${f.key}">${f.options.map((o) => `<option${o === f.value ? " selected" : ""}>${o}</option>`).join("")}</select>`
    : `<input name="${f.key}" value="${esc(f.value)}" placeholder="${esc(f.placeholder || "")}">`}</label>`).join("") + `<button class="btn" type="submit">執行</button>`;
  drawFlow("pr-flow", [
    ["click", "網頁", "按「執行」", "把參數送出去"],
    ["code", "C# 程式", "RunProcAsync", "EXEC 預存程序"],
    ["proc", "預存程序", p.name, "在 SQL Server 裡執行"],
    ["table", "結果", p.back, "傳回網頁顯示"],
  ]);
  $("pr-sql").textContent = `EXEC ${p.name} ...`;
  $("pr-result").innerHTML = "";
  $("pr-table").innerHTML = "";
  if (p.name !== "分類調價_PROC") $("pr-form").requestSubmit();
}

async function localProc(name, input) {
  const valid = db.orders.filter((o) => o.status !== "已取消");
  if (name === "查詢顧客訂單_PROC") {
    const id = input["顧客編號"];
    const exec = `DECLARE @結果 INT;\nEXEC @結果 = 查詢顧客訂單_PROC '${id}';`;
    if (!customerById(id)) return { exec, returnValue: 1, meaning: "沒有這位顧客", outputs: [], columns: [], rows: [] };
    const rows = db.orders.filter((o) => o.customer === id).map((o) => [o.id, o.date, o.status, o.items.reduce((s, i) => s + i.qty, 0), orderTotal(o)]);
    return { exec, returnValue: rows.length ? 0 : 2, meaning: rows.length ? "查到訂單" : "這位顧客還沒有訂單", outputs: [], columns: ["訂單編號", "訂購日期", "狀態", "件數", "小計"], rows };
  }
  if (name === "商品銷售統計_PROC") {
    const id = input["商品編號"];
    const exec = `DECLARE @結果 INT, @件數 INT, @金額 INT;\nEXEC @結果 = 商品銷售統計_PROC '${id}', @件數 OUTPUT, @金額 OUTPUT;`;
    if (!productById(id)) return { exec, returnValue: 1, meaning: "沒有這個商品", outputs: [], columns: [], rows: [] };
    const lines = valid.flatMap((o) => o.items.filter((i) => i.product === id));
    return { exec, returnValue: 0, meaning: "查到了", columns: [], rows: [], outputs: [
      { name: "@銷售件數", value: lines.reduce((s, i) => s + i.qty, 0) },
      { name: "@銷售金額", value: lines.reduce((s, i) => s + i.qty * i.price, 0) },
    ] };
  }
  const category = input["分類名稱"];
  const rateText = (input["折數"] || "").trim();
  const rate = rateText ? Number(rateText) : 0.9;
  const exec = rateText
    ? `DECLARE @結果 INT, @筆數 INT;\nEXEC @結果 = 分類調價_PROC N'${category}', ${rateText}, @筆數 OUTPUT;`
    : `DECLARE @結果 INT, @筆數 INT;\nEXEC @結果 = 分類調價_PROC @分類名稱 = N'${category}', @筆數 = @筆數 OUTPUT;  -- 折數用預設值 0.9`;
  if (!Number.isFinite(rate) || rate < 0.5 || rate > 1.5) return { exec, returnValue: 2, meaning: "折數要在 0.5 到 1.5 之間", outputs: [], columns: [], rows: [] };
  const list = db.products.filter((p) => p.category === category);
  for (const p of list) await Store.saveProduct({ ...p, price: Math.round(p.price * rate) });
  await reload();
  const after = db.products.filter((p) => p.category === category);
  return { exec, returnValue: 0, meaning: "調價完成", outputs: [{ name: "@筆數", value: after.length }], columns: ["商品編號", "商品名稱", "新定價"], rows: after.map((p) => [p.id, p.name, p.price]) };
}

$("pr-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = $("pr-name").value;
  const input = Object.fromEntries(new FormData(e.target));
  const btn = e.target.querySelector("button");
  btn.disabled = true;
  try {
    const r = Store.mode === "server" ? await Store.proc(name, input) : await localProc(name, input);
    if (Store.mode === "server" && name === "分類調價_PROC") await reload();
    $("pr-sql").textContent = r.exec;
    playFlow("pr-flow");
    const ok = r.returnValue === 0;
    $("pr-result").innerHTML = `<span class="proc-chip ${ok ? "ok" : "bad"}">RETURN ${r.returnValue}</span><span>${esc(r.meaning)}</span>`
      + r.outputs.map((o) => `<span class="proc-chip">${esc(o.name)} = ${o.value === null ? "NULL" : /金額/.test(o.name) ? money(o.value) : Number(o.value).toLocaleString("en-US")}</span>`).join("");
    const cell = (c, x) => (x === null || x === undefined ? "" : typeof x === "number" ? (/金額|小計|定價/.test(c) ? money(x) : x.toLocaleString("en-US")) : esc(x));
    $("pr-table").innerHTML = r.columns.length
      ? `<thead><tr>${r.columns.map((c, i) => `<th${typeof r.rows[0]?.[i] === "number" ? ' class="num"' : ""}>${esc(c)}</th>`).join("")}</tr></thead><tbody>${r.rows.map((row) => `<tr>${row.map((x, i) => `<td${typeof x === "number" ? ' class="num"' : ""}>${cell(r.columns[i], x)}</td>`).join("")}</tr>`).join("")}</tbody>`
      : "";
    if (name === "分類調價_PROC" && ok) toast("價格已更新，商品頁也會跟著變");
  } catch (err) {
    $("pr-result").innerHTML = `<span class="proc-chip bad">錯誤</span><span>${esc(err.message)}</span>`;
    $("pr-table").innerHTML = "";
  } finally {
    btn.disabled = false;
  }
});

function localView(name) {
  const valid = db.orders.filter((o) => o.status !== "已取消");
  const sales = db.products.map((p) => {
    const lines = valid.flatMap((o) => o.items.filter((i) => i.product === p.id));
    return [p.id, p.name, p.category, lines.reduce((s, i) => s + i.qty, 0), lines.reduce((s, i) => s + i.qty * i.price, 0)];
  });
  if (name === "熱銷商品前五名檢視") return { columns: ["商品編號", "商品名稱", "分類名稱", "銷售件數"], rows: [...sales].sort((a, b) => b[3] - a[3]).slice(0, 5).map((r) => r.slice(0, 4)) };
  if (name === "商品銷售檢視") return { columns: ["商品編號", "商品名稱", "分類名稱", "銷售件數", "銷售金額"], rows: [...sales].sort((a, b) => b[4] - a[4]) };
  if (name === "顧客RFM檢視") {
    return { columns: ["顧客編號", "最近購買天數", "購買次數", "總金額", "平均金額"], rows: state.profiles.map((p) => [p.id, p.recency, p.frequency, p.monetary, Math.round(p.average)]).sort((a, b) => b[3] - a[3]).slice(0, 20) };
  }
  if (name === "上架商品檢視") return { columns: ["商品編號", "商品名稱", "分類名稱", "定價", "上架"], rows: db.products.filter((p) => p.active).map((p) => [p.id, p.name, p.category, p.price, 1]) };
  if (name === "顧客公開資料檢視") return { columns: ["顧客編號", "縣市", "加入日期"], rows: [...db.customers].sort((a, b) => a.id.localeCompare(b.id)).slice(0, 20).map((c) => [c.id, c.city, c.joined]) };
  return {
    columns: ["訂單編號", "顧客編號", "訂購日期", "狀態", "小計", "件數"],
    rows: [...db.orders].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id.localeCompare(a.id))).slice(0, 20).map((o) => [o.id, o.customer, o.date, o.status, orderTotal(o), o.items.reduce((s, i) => s + i.qty, 0)]),
  };
}

async function renderViews() {
  const v = VIEWS.find((x) => x.name === $("v-name").value) || VIEWS[0];
  $("v-note").textContent = `${v.note}${Store.mode === "server" ? "下面的資料由 C# 程式直接查詢 SQL Server 的檢視表。" : "目前沒連資料庫，用同樣的規則在網頁上算；連 SQL Server 時會直接查詢檢視表。"}`;
  $("v-sql").textContent = v.sql + ";";
  if ($("v-flow").dataset.at !== v.name || !$("v-flow").classList.contains("play")) drawFlow("v-flow", [
    ["table", "資料表", VIEW_FROM[v.name][0], VIEW_FROM[v.name][1]],
    ["view", "檢視表", v.name, "只存 SELECT，不存資料"],
    ["code", "C# 程式", "LoadViewAsync", "SELECT 這個檢視表"],
    ["page", "網頁", "檢視表頁", "一列一列顯示在下面"],
  ]);
  $("v-flow").dataset.at = v.name;
  try {
    const data = Store.mode === "server" ? await Store.view(v.name) : localView(v.name);
    const money2 = (c) => /金額|小計/.test(c);
    const cell = (c, x) => (x === null || x === undefined ? "" : typeof x === "number" ? (money2(c) ? money(x) : Math.round(x).toLocaleString("en-US")) : esc(x));
    $("v-table").innerHTML = `<thead><tr>${data.columns.map((c) => `<th${typeof data.rows[0]?.[data.columns.indexOf(c)] === "number" ? ' class="num"' : ""}>${esc(c)}</th>`).join("")}</tr></thead><tbody>${data.rows.map((r) => `<tr>${r.map((x, i) => `<td${typeof x === "number" ? ' class="num"' : ""}>${cell(data.columns[i], x)}</td>`).join("")}</tr>`).join("")}</tbody>`;
  } catch (err) {
    $("v-table").innerHTML = `<tbody><tr><td class="empty">${esc(err.message)}</td></tr></tbody>`;
  }
}

const TRIGGERS = [
  { name: "訂單狀態紀錄_TRIGGER", table: "訂單", type: "AFTER UPDATE", does: "訂單狀態一改，自動在「訂單狀態紀錄」記一筆：舊狀態、新狀態、時間。用 deleted（改之前）和 inserted（改之後）兩張表比對。", where: "訂單 → 點一筆訂單 → 改狀態 → 儲存。打開同一筆訂單就看得到紀錄。" },
  { name: "下架商品不能下單_TRIGGER", table: "訂單明細", type: "AFTER INSERT", does: "新增的明細如果是已下架的商品，RAISERROR 顯示訊息並 ROLLBACK，整筆訂單都不會存進去。", where: "購物車 → 結帳。結帳前商品剛好被下架（例如店家按了刪除），整筆訂單會被擋下。在 SSMS 直接新增明細也一樣。" },
  { name: "刪除商品改下架_TRIGGER", table: "商品", type: "INSTEAD OF DELETE", does: "刪除商品時改做別的事：有人買過的改成下架（舊訂單還要用），沒人買過的才真的刪掉。", where: "商品 → 刪除。" },
];

const TRIGGER_FLOW = {
  訂單狀態紀錄_TRIGGER: [["click", "網頁", "改狀態，按儲存", "訂單頁"], ["table", "訂單", "UPDATE 狀態", "由修改訂單狀態_PROC 執行"], ["bolt", "觸發程序", "自動執行", "比對 deleted 和 inserted"], ["table", "訂單狀態紀錄", "INSERT 一筆", "舊狀態 → 新狀態"]],
  下架商品不能下單_TRIGGER: [["click", "網頁", "購物車結帳", "裡面有剛下架的商品"], ["table", "訂單明細", "INSERT 明細", "和訂單在同一個交易"], ["bolt", "觸發程序", "自動檢查", "商品已下架就 ROLLBACK"], ["table", "結果", "整筆不存", "網頁顯示不能下單"]],
  刪除商品改下架_TRIGGER: [["click", "網頁", "按刪除", "商品頁"], ["table", "商品", "DELETE 商品", "由刪除商品_PROC 執行"], ["bolt", "觸發程序", "代替 DELETE", "先看有沒有人買過"], ["table", "商品", "改成下架", "沒人買過才真的刪"]],
};
let flowAt = "訂單狀態紀錄_TRIGGER";
function renderTriggerFlow() {
  $("tg-tabs").innerHTML = TRIGGERS.map((t) => `<button class="seg ${t.name === flowAt ? "active" : ""}" type="button" data-flow="${t.name}">${t.name.replace("_TRIGGER", "")}</button>`).join("");
  drawFlow("tg-flow", TRIGGER_FLOW[flowAt]);
}
$("tg-tabs").addEventListener("click", (e) => {
  if (!e.target.dataset.flow) return;
  flowAt = e.target.dataset.flow;
  renderTriggerFlow();
});
["v-flow", "pr-flow", "tg-flow"].forEach((id) => $(id).addEventListener("click", () => playFlow(id)));

let lastLog = 0;
async function renderTriggers() {
  const server = Store.mode === "server";
  $("tg-note").textContent = "觸發程序不用自己呼叫：資料表一有新增、修改、刪除，SQL Server 就自動執行。C# 程式裡沒有寫這些規則，都是資料庫自己做的。"
    + (server ? "" : " 目前沒連資料庫，網頁照同樣的規則模擬；連 SQL Server 時由資料庫執行。");
  renderTriggerFlow();
  $("tg-body").innerHTML = TRIGGERS.map((t) => `<tr><td><strong>${t.name}</strong><div class="muted small">掛在「${t.table}」</div><button class="icon-btn" type="button" data-code="${t.name}">看程式碼</button></td><td class="nowrap">${t.type}</td><td>${esc(t.does)}</td><td>${esc(t.where)}</td></tr>`).join("");
  try {
    const data = await Store.triggers();
    $("tg-count").textContent = server ? `SQL Server 裡有 ${data.triggers.length} 個觸發程序` : "";
    $("tg-log").innerHTML = data.logs.length
      ? `<thead><tr><th class="num">紀錄編號</th><th>訂單編號</th><th>舊狀態</th><th>新狀態</th><th>修改時間</th></tr></thead><tbody>${data.logs.map((l) => `<tr><td class="num">${l.id}</td><td>${esc(l.order)}</td><td><span class="status ${STATUS_CLASS[l.from] || ""}">${esc(l.from)}</span></td><td><span class="status ${STATUS_CLASS[l.to] || ""}">${esc(l.to)}</span></td><td>${esc(l.time)}</td></tr>`).join("")}</tbody>`
      : `<tbody><tr><td class="empty">還沒有紀錄。到「訂單」改一筆訂單的狀態，這裡就會多一筆。</td></tr></tbody>`;
    const newest = data.logs[0]?.id || 0;
    if (newest > lastLog) markRow($("tg-log").querySelector("tbody tr"));
    lastLog = newest;
  } catch (err) {
    $("tg-log").innerHTML = `<tbody><tr><td class="empty">${esc(err.message)}</td></tr></tbody>`;
  }
}

function renderDbBar() {
  const at = currentTab() === "orders" ? "orders" : adminView;
  document.querySelectorAll("[data-admin]").forEach((b) => b.classList.toggle("active", b.dataset.admin === at));
  $("mode-label").textContent = Store.mode === "server" ? "資料來源：SQL Server" : "資料來源：本機示範資料（存在這台電腦的瀏覽器）";
}

const lit = (v) => (v === null || v === undefined ? "NULL" : typeof v === "number" ? String(v) : `${/[^\x00-\x7f]/.test(v) ? "N" : ""}'${String(v).replace(/'/g, "''")}'`);
function showRan(title, sql, check) {
  if (Store.mode !== "server") return;
  local.set("shop_ran", { title, sql, check, at: Date.now() });
  if (document.body.dataset.side === "back") drawRan({ title, sql, check });
  else waitingRan = { title, sql, check };
}
let waitingRan = null;
function drawRan({ title, sql, check }) {
  $("ran-title").textContent = `剛剛執行的 SQL：${title}`;
  $("ran-sql").textContent = sql;
  $("ran-check").textContent = check;
  $("ran").hidden = false;
  replay($("ran"), "enter");
}
window.addEventListener("storage", async (e) => {
  if (e.key !== "shop_ran" || !e.newValue || document.body.dataset.side !== "back") return;
  await reload();
  renderTab(currentTab());
  drawRan(JSON.parse(e.newValue));
});
$("ran-close").addEventListener("click", () => ($("ran").hidden = true));
$("ran-copy").addEventListener("click", async () => {
  const text = `USE 運動用品商店;\n${$("ran-check").textContent}`;
  try {
    await navigator.clipboard.writeText(text);
    toast("已複製，到 SSMS 按「新增查詢」貼上，再按 F5");
  } catch {
    getSelection().selectAllChildren($("ran-check"));
    toast("按 Ctrl+C 複製選起來的文字");
  }
});

const ranCustomer = (c, isNew) => showRan(isNew ? "新增顧客" : "修改顧客", isNew
  ? `INSERT INTO 顧客 (顧客編號, 電子郵件, 手機, 縣市)\nVALUES (${[c.id, c.email, c.phone, c.city].map(lit).join(", ")});`
  : `UPDATE 顧客\nSET 電子郵件 = ${lit(c.email)}, 手機 = ${lit(c.phone)}, 縣市 = ${lit(c.city)}\nWHERE 顧客編號 = ${lit(c.id)};`,
`SELECT * FROM 顧客 WHERE 顧客編號 = ${lit(c.id)};`);
const ranProduct = (p, isNew) => {
  const cat = `(SELECT 分類編號 FROM 分類 WHERE 分類名稱 = ${lit(p.category)})`;
  const on = p.active ? 1 : 0;
  const sizes = `INSERT INTO 商品尺寸 (商品編號, 尺寸, 排序)\nVALUES ${p.sizes.map((x, i) => `(${lit(p.id)}, ${lit(x)}, ${i + 1})`).join(", ")};`;
  showRan(isNew ? "新增商品" : "修改商品", (isNew
    ? `INSERT INTO 商品 (商品編號, 商品名稱, 分類編號, 定價, 圖片代碼, 說明, 上架)\nVALUES (${lit(p.id)}, ${lit(p.name)}, ${cat}, ${p.price}, ${lit(p.key)}, ${lit(p.description)}, ${on});\n`
    : `UPDATE 商品\nSET 商品名稱 = ${lit(p.name)}, 分類編號 = ${cat},\n    定價 = ${p.price}, 圖片代碼 = ${lit(p.key)}, 說明 = ${lit(p.description)}, 上架 = ${on}\nWHERE 商品編號 = ${lit(p.id)};\nDELETE FROM 商品尺寸 WHERE 商品編號 = ${lit(p.id)};\n`) + sizes,
  `SELECT * FROM 商品 WHERE 商品編號 = ${lit(p.id)};\nSELECT * FROM 商品尺寸 WHERE 商品編號 = ${lit(p.id)};`);
};
const ranOrder = (o) => showRan("新增訂單（交易）", `BEGIN TRAN;
INSERT INTO 訂單 (訂單編號, 顧客編號, 訂購日期, 狀態, 付款方式, 收件電話, 收件縣市, 收件地址, 備註)
VALUES (${[o.id, o.customer, o.date, o.status, o.payment, o.phone, o.city, o.address, o.note].map(lit).join(", ")});
${o.items.map((i, n) => `INSERT INTO 訂單明細 (訂單編號, 項次, 商品編號, 顏色代碼, 尺寸, 數量, 成交單價)\nVALUES (${[o.id, n + 1, i.product, i.color, i.size, i.qty, i.price].map(lit).join(", ")});`).join("\n")}
COMMIT;`, `SELECT * FROM 訂單 WHERE 訂單編號 = ${lit(o.id)};\nSELECT * FROM 訂單明細 WHERE 訂單編號 = ${lit(o.id)};`);

const TABLES = [
  ["顧客", "顧客編號", "Email、手機、縣市", "customers"], ["訂單", "訂單編號", "誰買的、日期、狀態、收件資料", "orders"],
  ["訂單明細", "訂單編號＋項次", "買了什麼、顏色、尺寸、數量", "orders"], ["商品", "商品編號", "名稱、定價、有沒有上架", "products"],
  ["商品尺寸", "商品編號＋尺寸", "一種商品有很多尺寸", "products"], ["分類", "分類編號", "服裝、鞋款、配件", "products"],
  ["顏色", "顏色代碼", "12 款配色", "products"], ["訂單狀態紀錄", "紀錄編號", "觸發程序自動寫入", "triggers"],
];
async function renderHome() {
  const whole = (n) => Math.round(n).toLocaleString("en-US");
  if (!$("db-tables").children.length) {
    $("db-stats").innerHTML = ["資料表", "檢視表", "預存程序", "觸發程序"].map((x) => `<div><dd>0</dd><dt>${x}</dt></div>`).join("");
    $("db-tables").innerHTML = TABLES.map(([name, key, text, to], i) => `<button class="db-table" type="button" data-goto="${to}" style="--i:${i}"><strong>${name}</strong><span class="rows"><b data-rows="${name}">0</b> 筆</span><span class="key">主鍵　${key}</span><small>${text}</small></button>`).join("");
    replay($("db-tables"), "enter");
  }
  try {
    const d = await Store.tables();
    [Object.keys(d.tables).length, d.views, d.procs, d.triggers].forEach((n, i) => roll($("db-stats").querySelectorAll("dd")[i], n, whole, $("db-stats").querySelectorAll("dd")[i]._val ?? 0));
    document.querySelectorAll("[data-rows]").forEach((el) => roll(el, d.tables[el.dataset.rows] ?? 0, whole, el._val ?? 0));
  } catch (err) {
    toast(err.message, "error");
  }
}
$("admin-home").addEventListener("click", (e) => {
  const go = e.target.closest("[data-goto]");
  if (go) document.querySelector(`[data-admin="${go.dataset.goto}"]`).click();
  const map = e.target.closest("[data-map]");
  if (map) openDialog(`<div class="map-view"><h2>${map.dataset.name}</h2><img src="database/diagrams/${map.dataset.map}.svg" alt="${map.dataset.name}"></div>`, "wide map-dialog");
});

function renderAdmin() {
  renderDbBar();
  $("admin-home").hidden = adminView !== "home";
  if (adminView === "home") renderHome();
  $("admin-products").hidden = adminView !== "products";
  $("admin-customers").hidden = adminView !== "customers";
  $("admin-views").hidden = adminView !== "views";
  $("admin-procs").hidden = adminView !== "procs";
  $("admin-triggers").hidden = adminView !== "triggers";
  if (adminView === "triggers") renderTriggers();
  if (adminView === "views") renderViews();
  if (adminView === "procs") renderProcForm();
  const sold = soldCount();
  const pq = $("p-search").value.trim();
  const products = db.products.filter((p) => (Store.mode === "server" ? !found.products || found.products.has(p.id) : !pq || p.id.includes(pq.toUpperCase()) || p.name.includes(pq)));
  $("p-body").innerHTML = products.map((p) => `
    <tr>
      <td><img class="thumb" src="${img(p.key)}" alt=""></td><td>${p.id}</td><td>${esc(p.name)}</td><td>${esc(p.category)}</td>
      <td class="num">${money(p.price)}</td><td class="sizes-cell">${p.sizes.map(esc).join(" ")}</td><td class="num">${(sold[p.id] || 0).toLocaleString("en-US")}</td>
      <td><span class="status ${p.active ? "s2" : "s3"}">${p.active ? "上架中" : "已下架"}</span></td>
      <td class="num nowrap"><button class="icon-btn" data-edit-p="${p.id}">編輯</button><button class="icon-btn danger-text" data-del-p="${p.id}">刪除</button></td>
    </tr>`).join("");
  const q = $("c-search").value.trim();
  const orderCount = {};
  db.orders.forEach((o) => (orderCount[o.customer] = (orderCount[o.customer] || 0) + 1));
  const list = Store.mode === "server" ? db.customers.filter((c) => !found.customers || found.customers.has(c.id)) : db.customers.filter((c) => !q || c.id.includes(q.toUpperCase()) || c.email.includes(q) || c.city.includes(q));
  const per = 12;
  const pages = Math.max(1, Math.ceil(list.length / per));
  custPage = Math.min(custPage, pages - 1);
  $("c-body").innerHTML = list.slice(custPage * per, custPage * per + per).map((c) => `
    <tr><td>${c.id}</td><td>${esc(c.email)}</td><td class="nowrap">${esc(c.phone)}</td><td>${esc(c.city)}</td><td class="nowrap">${c.joined}</td><td class="num">${orderCount[c.id] || 0}</td>
    <td class="num nowrap"><button class="icon-btn" data-edit-c="${c.id}">編輯</button><button class="icon-btn danger-text" data-del-c="${c.id}">刪除</button></td></tr>`).join("") || `<tr><td colspan="7" class="empty">沒有符合的顧客。</td></tr>`;
  $("c-page").textContent = `${custPage + 1} / ${pages}（共 ${list.length} 位）`;
  $("c-prev").disabled = custPage === 0;
  $("c-next").disabled = custPage >= pages - 1;
}
$("c-prev").addEventListener("click", () => { custPage -= 1; renderAdmin(); });
$("c-next").addEventListener("click", () => { custPage += 1; renderAdmin(); });

function productForm(p) {
  const isNew = !p;
  p = p || { name: "", category: "配件", price: 500, sizes: ["單一尺寸"], description: "", key: "towel", active: true };
  openDialog(`
    <form class="form" id="p-form" novalidate>
      <h2>${isNew ? "新增商品" : `編輯商品 ${p.id}`}</h2>
      <div class="grid-form">
        <label>商品名稱<input name="name" value="${esc(p.name)}" required maxlength="30"></label>
        <label>分類<select name="category">${["服裝", "鞋款", "配件"].map((x) => `<option ${x === p.category ? "selected" : ""}>${x}</option>`).join("")}</select></label>
        <label>價格（元）<input name="price" type="number" min="1" max="100000" value="${p.price}" required></label>
        <label>尺寸（用空白分開）<input name="sizes" value="${esc(p.sizes.join(" "))}" required></label>
        <label>商品圖<select name="key">${IMAGE_KEYS.map((k) => `<option value="${k}" ${k === p.key ? "selected" : ""}>${k}</option>`).join("")}</select></label>
        <label>狀態<select name="active"><option value="1" ${p.active ? "selected" : ""}>上架中</option><option value="0" ${!p.active ? "selected" : ""}>已下架</option></select></label>
      </div>
      <label class="full">說明<textarea name="description" rows="3" maxlength="200">${esc(p.description)}</textarea></label>
      <p class="form-msg" id="form-msg"></p>
      <div class="actions end"><button type="button" class="ghost" id="form-cancel">取消</button><button class="btn" type="submit">${isNew ? "新增" : "儲存"}</button></div>
    </form>`);
  $("form-cancel").onclick = closeDialog;
  $("p-form").onsubmit = async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    const sizes = d.sizes.trim().split(/\s+/).filter(Boolean);
    const price = Number(d.price);
    if (!d.name.trim() || !sizes.length || !(price > 0)) {
      $("form-msg").textContent = "請填商品名稱、尺寸，價格要大於 0。";
      return;
    }
    try {
      const saved = await Store.saveProduct({ ...p, name: d.name.trim(), category: d.category, price, sizes, key: d.key, description: d.description.trim(), active: d.active === "1" });
      await reload();
      closeDialog();
      renderAdmin();
      if (found.products && !found.products.has(saved.id)) { found.products = null; $("p-search").value = ""; renderAdmin(); }
      markRow(document.querySelector(`[data-edit-p="${saved.id}"]`));
      ranProduct(productById(saved.id) || saved, isNew);
      toast(isNew ? `已新增商品 ${saved.id}` : `已更新商品 ${saved.id}`);
    } catch (err) {
      $("form-msg").textContent = err.message;
    }
  };
}

function showCustomer(id) {
  $("c-search").value = "";
  found.customers = null;
  custPage = Math.floor(Math.max(0, db.customers.findIndex((x) => x.id === id)) / 12);
  renderAdmin();
  markRow(document.querySelector(`[data-edit-c="${id}"]`));
}

function customerForm(c) {
  const isNew = !c;
  c = c || { email: "", phone: "", city: "台北市" };
  openDialog(`
    <form class="form" id="c-form" novalidate>
      <h2>${isNew ? "新增顧客" : `編輯顧客 ${c.id}`}</h2>
      <div class="grid-form">
        <label>Email<input name="email" type="email" value="${esc(c.email)}" required maxlength="60"></label>
        <label>手機<input name="phone" value="${esc(c.phone)}" placeholder="0912-345-678" required></label>
        <label>縣市<select name="city">${CITIES.map((x) => `<option ${x === c.city ? "selected" : ""}>${x}</option>`).join("")}</select></label>
      </div>
      <p class="form-msg" id="form-msg"></p>
      <div class="actions end"><button type="button" class="ghost" id="form-cancel">取消</button><button class="btn" type="submit">${isNew ? "新增" : "儲存"}</button></div>
    </form>`);
  $("form-cancel").onclick = closeDialog;
  $("c-form").onsubmit = async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    const errs = [];
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email.trim())) errs.push("Email 格式");
    if (!PHONE.test(d.phone.trim())) errs.push("手機格式");
    if (errs.length) {
      $("form-msg").textContent = `請確認：${errs.join("、")}`;
      return;
    }
    try {
      const saved = await Store.saveCustomer({ ...c, email: d.email.trim(), phone: d.phone.trim(), city: d.city });
      await reload();
      closeDialog();
      showCustomer(saved.id);
      ranCustomer(customerById(saved.id) || saved, isNew);
      toast(isNew ? `已新增顧客 ${saved.id}` : `已更新顧客 ${saved.id}`);
    } catch (err) {
      $("form-msg").textContent = err.message;
    }
  };
}

document.querySelector("main").addEventListener("click", async (e) => {
  const t = e.target.closest("button");
  if (!t) return;
  try {
    if (t.id === "p-add") productForm(null);
    if (t.id === "c-add") customerForm(null);
    if (t.dataset.editP) productForm(productById(t.dataset.editP));
    if (t.dataset.editC) customerForm(customerById(t.dataset.editC));
    if (t.dataset.delP && (await confirmBox(`確定要刪除商品 ${t.dataset.delP}「${productById(t.dataset.delP)?.name}」？`, "刪除"))) {
      const r = await Store.deleteProduct(t.dataset.delP);
      await reload();
      renderAdmin();
      if (r?.result === "hidden") markRow(document.querySelector(`[data-edit-p="${t.dataset.delP}"]`));
      showRan("刪除商品（預存程序）", `EXEC 刪除商品_PROC @商品編號 = ${lit(t.dataset.delP)};`, `SELECT 商品編號, 商品名稱, 上架 FROM 商品 WHERE 商品編號 = ${lit(t.dataset.delP)};`);
      flowAt = "刪除商品改下架_TRIGGER";
      toast(r?.result === "hidden" ? "這個商品有人買過，觸發程序已改成下架" : "已刪除商品");
    }
    if (t.dataset.delC && (await confirmBox(`確定要刪除顧客 ${t.dataset.delC}？`, "刪除"))) {
      await Store.deleteCustomer(t.dataset.delC);
      await reload();
      renderAdmin();
      showRan("刪除顧客", `DELETE FROM 顧客 WHERE 顧客編號 = ${lit(t.dataset.delC)};`, `SELECT * FROM 顧客 WHERE 顧客編號 = ${lit(t.dataset.delC)};`);
      toast("已刪除顧客");
    }
    if (t.id === "reset-all" && (await confirmBox("要把資料還原成一開始的樣子嗎？新增、修改、刪除的內容都會清掉。", "還原"))) {
      await Store.reset();
      await reload();
      setCart({});
      renderTab(currentTab());
      $("ran").hidden = true;
      lastLog = 0;
      toast("已還原示範資料");
    }
  } catch (err) {
    toast(err.message, "error");
  }
});

(async () => {
  if ((await Store.init()) === "server") {
    const d = new Date();
    TODAY = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  await reload();
  if (account && !customerById(account)) account = null;
  renderAccount();
  setCart(getCart());
  renderShop();
  openFromHash();
})();

function openFromHash() {
  let [tab, sub] = location.hash.slice(1).split("/").map(decodeURIComponent);
  if (tab === "db") tab = sub === "orders" ? "orders" : "admin";
  if (!tab || !document.getElementById(tab)?.classList.contains("panel")) return;
  if (tab === "admin" && sub) adminView = sub;
  if ($("dialog").open) closeDialog();
  $("toast").classList.remove("show");
  showTab(tab);
  if (document.body.dataset.side === "back" && waitingRan) {
    drawRan(waitingRan);
    waitingRan = null;
  }
}
window.addEventListener("hashchange", openFromHash);
const openDb = () => (location.hash = "db");
document.querySelector(".store").addEventListener("dblclick", () => document.body.dataset.side === "front" && openDb());

const DEMO = [
  ["資料庫總覽：8 張表、ER 圖", () => document.querySelector('[data-admin="home"]').click()],
  ["顧客：新增、修改、查詢", () => document.querySelector('[data-admin="customers"]').click()],
  ["到商店下單，按 D 回來", () => (location.hash = "shop")],
  ["訂單：修改狀態、刪除", () => document.querySelector('[data-admin="orders"]').click()],
  ["商品：新增、修改、刪除", () => document.querySelector('[data-admin="products"]').click()],
  ["檢視表（view）", () => document.querySelector('[data-admin="views"]').click()],
  ["預存程序（stored procedure）", () => document.querySelector('[data-admin="procs"]').click()],
  ["觸發程序（trigger）", () => document.querySelector('[data-admin="triggers"]').click()],
];
let demoAt = -1;
function renderDemo() {
  $("demo-steps").innerHTML = DEMO.map(([label], i) => `<li><button class="${i === demoAt ? "on" : i < demoAt ? "done" : ""}" data-step="${i}"><span>${i + 1}</span>${label}</button></li>`).join("");
}
function toggleDemo(show = $("demo").hidden) {
  $("demo").hidden = !show;
  if (show) renderDemo();
}
$("demo-steps").addEventListener("click", (e) => {
  const b = e.target.closest("[data-step]");
  if (!b) return;
  demoAt = Number(b.dataset.step);
  if ($("dialog").open) closeDialog();
  DEMO[demoAt][1]();
  renderDemo();
});
$("demo-close").addEventListener("click", () => toggleDemo(false));
document.addEventListener("keydown", (e) => {
  if (e.code !== "KeyD" || e.repeat) return;
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest("input, select, textarea, [contenteditable]")) return;
  if (document.body.dataset.side === "back") toggleDemo();
  else openDb();
});

