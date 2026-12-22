const Store = (() => {
  const KEY = "shop_changes_v2";
  let mode = "local";

  const emptyChanges = () => ({ products: {}, customers: {}, orders: {}, deleted: { products: [], customers: [], orders: [] } });

  function loadChanges() {
    try {
      return { ...emptyChanges(), ...(JSON.parse(localStorage.getItem(KEY)) || {}) };
    } catch {
      return emptyChanges();
    }
  }

  function saveChanges(c) {
    try {
      localStorage.setItem(KEY, JSON.stringify(c));
    } catch {
      throw new Error("瀏覽器無法儲存資料");
    }
  }

  const baseOrders = () => {
    const items = new Map();
    ORDER_ITEMS.forEach(([order, product, color, size, qty, price]) => {
      if (!items.has(order)) items.set(order, []);
      items.get(order).push({ product, color, size, qty, price });
    });
    return ORDERS.map(([id, customer, date, status, payment, phone, city, address, note]) => ({
      id, customer, date, status, payment, phone, city, address, note, items: items.get(id) || [],
    }));
  };

  function merge(base, table, changes) {
    const gone = new Set(changes.deleted[table]);
    const map = new Map(base.filter((r) => !gone.has(r.id)).map((r) => [r.id, r]));
    Object.values(changes[table]).forEach((r) => {
      if (!gone.has(r.id)) map.set(r.id, { ...(map.get(r.id) || {}), ...r });
    });
    return [...map.values()];
  }

  let waiting = 0;
  async function api(path, options) {
    waiting += 1;
    const slow = setTimeout(() => document.body.classList.add("waiting"), 250);
    try {
      return await request(path, options);
    } finally {
      clearTimeout(slow);
      waiting -= 1;
      if (!waiting) document.body.classList.remove("waiting");
    }
  }
  async function request(path, options = {}) {
    let res;
    try {
      res = await fetch(`/api/${path}`, { headers: { "Content-Type": "application/json" }, ...options });
    } catch {
      throw new Error("連不到伺服器，請再雙擊一次「1_開網站」，再重新整理網頁");
    }
    const body = res.status === 204 ? null : await res.json().catch(() => null);
    if (!res.ok) throw new Error(body?.error || `伺服器錯誤 ${res.status}`);
    return body;
  }

  async function init() {
    if (location.protocol.startsWith("http")) {
      try {
        const res = await fetch("/api/health", { cache: "no-store" });
        if (res.ok) mode = "server";
      } catch {
        mode = "local";
      }
    }
    return mode;
  }

  async function proc(name, input) {
    return api(`procs/${encodeURIComponent(name)}`, { method: "POST", body: JSON.stringify(input) });
  }

  async function search(table, params) {
    return api(`search/${table}?${new URLSearchParams(params)}`);
  }

  async function tables() {
    if (mode === "server") return api("tables");
    const d = await all();
    const sum = (list, f) => list.reduce((n, x) => n + f(x), 0);
    return {
      tables: { 顧客: d.customers.length, 商品: d.products.length, 商品尺寸: sum(d.products, (p) => p.sizes.length), 分類: new Set(d.products.map((p) => p.category)).size, 顏色: COLORS.length, 訂單: d.orders.length, 訂單明細: sum(d.orders, (o) => o.items.length), 訂單狀態紀錄: loadLog().length },
      views: 6, procs: 5, triggers: 3,
    };
  }

  async function code(name) {
    if (mode === "server") return (await api(`code/${encodeURIComponent(name)}`)).code;
    return SQL_CODE[name] || "";
  }

  async function view(name) {
    return api(`views/${encodeURIComponent(name)}`);
  }

  async function all() {
    if (mode === "server") return api("all");
    const c = loadChanges();
    return {
      products: merge(PRODUCTS.map((p) => ({ active: true, ...p })), "products", c),
      customers: merge(CUSTOMERS, "customers", c),
      orders: merge(baseOrders(), "orders", c),
    };
  }

  const nextId = (rows, prefix, width) => {
    const max = rows.reduce((m, r) => Math.max(m, Number(String(r.id).replace(/\D/g, "")) || 0), 0);
    return `${prefix}${String(max + 1).padStart(width, "0")}`;
  };

  async function saveProduct(p) {
    if (mode === "server") return api(p.id ? `products/${p.id}` : "products", { method: p.id ? "PUT" : "POST", body: JSON.stringify(p) });
    const c = loadChanges();
    const data = await all();
    const row = { ...p, id: p.id || nextId(data.products, "P", 2) };
    c.products[row.id] = row;
    saveChanges(c);
    return row;
  }

  async function deleteProduct(id) {
    if (mode === "server") return api(`products/${id}`, { method: "DELETE" });
    const data = await all();
    const c = loadChanges();
    if (data.orders.some((o) => o.items.some((i) => i.product === id))) {
      c.products[id] = { ...(c.products[id] || {}), id, active: false };
      saveChanges(c);
      return { result: "hidden" };
    }
    c.deleted.products.push(id);
    saveChanges(c);
    return { result: "deleted" };
  }

  const LOG_KEY = "shop_status_log_v1";
  const loadLog = () => {
    try {
      return JSON.parse(localStorage.getItem(LOG_KEY)) || [];
    } catch {
      return [];
    }
  };
  const saveLog = (log) => localStorage.setItem(LOG_KEY, JSON.stringify(log));
  const stamp = () => {
    const d = new Date();
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  };

  async function triggers() {
    if (mode === "server") return api("triggers");
    return { triggers: [], logs: loadLog().slice().reverse().slice(0, 20) };
  }

  async function orderHistory(id) {
    if (mode === "server") return api(`orders/${id}/history`);
    return loadLog().filter((l) => l.order === id);
  }

  async function saveCustomer(cu) {
    if (mode === "server") return api(cu.id ? `customers/${cu.id}` : "customers", { method: cu.id ? "PUT" : "POST", body: JSON.stringify(cu) });
    const c = loadChanges();
    const data = await all();
    if (data.customers.some((x) => x.email === cu.email && x.id !== cu.id)) throw new Error("這個 Email 已經有人用了。");
    const row = { ...cu, id: cu.id || nextId(data.customers, "C", 3), joined: cu.joined || DATA_END };
    c.customers[row.id] = row;
    saveChanges(c);
    return row;
  }

  async function deleteCustomer(id) {
    if (mode === "server") return api(`customers/${id}`, { method: "DELETE" });
    const data = await all();
    if (data.orders.some((o) => o.customer === id)) throw new Error("這位顧客有訂單紀錄，不能刪除。");
    const c = loadChanges();
    c.deleted.customers.push(id);
    saveChanges(c);
  }

  async function createOrder(order) {
    if (mode === "server") return api("orders", { method: "POST", body: JSON.stringify(order) });
    const c = loadChanges();
    const data = await all();
    if (order.items.some((i) => data.products.find((p) => p.id === i.product)?.active === false)) throw new Error("商品已下架，不能下單。");
    const row = { ...order, id: nextId(data.orders, "O", 5), date: DATA_END, status: "已成立", isNew: true };
    c.orders[row.id] = row;
    saveChanges(c);
    return row;
  }

  async function updateOrder(id, patch) {
    if (mode === "server") return api(`orders/${id}`, { method: "PATCH", body: JSON.stringify(patch) });
    const before = (await all()).orders.find((o) => o.id === id);
    const c = loadChanges();
    c.orders[id] = { ...(c.orders[id] || {}), id, ...patch };
    saveChanges(c);
    if (before && patch.status && patch.status !== before.status) {
      const log = loadLog();
      log.push({ id: (log.at(-1)?.id || 0) + 1, order: id, from: before.status, to: patch.status, time: stamp() });
      saveLog(log);
    }
  }

  async function deleteOrder(id) {
    if (mode === "server") return api(`orders/${id}`, { method: "DELETE" });
    const c = loadChanges();
    if (c.orders[id]?.isNew) delete c.orders[id];
    else c.deleted.orders.push(id);
    saveChanges(c);
    saveLog(loadLog().filter((l) => l.order !== id));
  }

  async function reset() {
    if (mode === "server") return api("reset", { method: "POST" });
    saveChanges(emptyChanges());
    saveLog([]);
  }

  return { init, all, tables, search, code, view, proc, triggers, orderHistory, saveProduct, deleteProduct, saveCustomer, deleteCustomer, createOrder, updateOrder, deleteOrder, reset, get mode() { return mode; } };
})();
