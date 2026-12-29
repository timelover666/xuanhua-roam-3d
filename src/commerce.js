/*!
 * 宣化漫游 3D — XHCommerce (virtual commerce core, no DOM / no network)
 * ---------------------------------------------------------------------------
 * 纯逻辑交易模块；不依赖 THREE、window.UI、DOM、网络或支付 SDK。
 * 所有商品、库存、金额和订单都是**虚构游戏数据**，不代表真实售价、商家报价或授权。
 * 不发起真实付款、不联网、不收集身份/支付信息。
 *
 * 浏览器（需由主控在 build.cjs 的脚本顺序里加入 commerce）：
 *   const shop = window.XHCommerce.create({ storage: window.localStorage })
 *   shop.addToBasket('fruit-white-grape', 1)
 *   shop.addToBasket('fruit-apple', 2)
 *   const bill = shop.getBasket()             // { total, lines, blockers, ... }
 *   const done = shop.checkout({ idempotencyKey: 'nandajie-0001' })
 *   // done.order.id === 'order-000001'；done.duplicate === false
 *
 * 可选的两步取消流程（不预占库存；任何改动都会使旧票据失效）：
 *   const quote = shop.beginCheckout()        // { ok, token, total }
 *   shop.cancelCheckout(quote.token)         // 不改余额/购物篮
 *   // 或者：shop.commitCheckout(quote.token) // 原子扣款
 *
 * 本地存档：state = { version: 1, balance, stock, basket, backpack, orders,
 *                     nextOrderSeq, usedIdempotencyKeys, revision }
 * 存档损坏、旧版/未知版本或字段非法时回退到初始状态（原始内容备份到
 * `${storageKey}.corrupt`，并尽量写回一份干净的初始存档）。
 *
 * CommonJS（Node 测试）：const XHCommerce = require('./src/commerce.js')
 * 无 window / localStorage 的环境仍可使用；默认退化为内存存档。
 */
(function (root, factory) {
  'use strict'
  var api = factory()
  if (typeof module === 'object' && module && module.exports) module.exports = api
  if (root && typeof root === 'object') root.XHCommerce = api
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this), function () {
  'use strict'

  var VERSION = 1
  var STORAGE_KEY = 'xhcommerce.v1'
  var DEFAULT_INITIAL_BALANCE = 100
  var MAX_QTY = 999
  var IDEMPOTENCY_KEY_RE = /^[A-Za-z0-9_.:-]{1,128}$/

  var CURRENCY = Object.freeze({ code: 'XHG', name: '古城币', symbol: '币', fictional: true })
  var PRICE_NOTICE = '所有价格均为虚构游戏数值，不是真实价格或商家报价。'
  var NOTICE = '纯虚拟游戏交易：不涉及真实付款，不联网，不收集个人资料；店铺和商品均为游戏虚构。'

  var ERROR_CODES = Object.freeze({
    INVALID_PRODUCT: 'INVALID_PRODUCT',
    INVALID_QUANTITY: 'INVALID_QUANTITY',
    NOT_IN_BASKET: 'NOT_IN_BASKET',
    EMPTY_BASKET: 'EMPTY_BASKET',
    OUT_OF_STOCK: 'OUT_OF_STOCK',
    INSUFFICIENT_FUNDS: 'INSUFFICIENT_FUNDS',
    INVALID_IDEMPOTENCY_KEY: 'INVALID_IDEMPOTENCY_KEY',
    UNKNOWN_TICKET: 'UNKNOWN_TICKET',
    STALE_TICKET: 'STALE_TICKET',
    INSUFFICIENT_BACKPACK: 'INSUFFICIENT_BACKPACK',
    STORAGE_ERROR: 'STORAGE_ERROR',
    INVALID_STATE: 'INVALID_STATE',
    UNSUPPORTED_VERSION: 'UNSUPPORTED_VERSION',
    INVALID_JSON: 'INVALID_JSON'
  })

  function isObject(v) { return v !== null && typeof v === 'object' && !Array.isArray(v) }
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k) }
  function isInt(v) { return typeof v === 'number' && Number.isSafeInteger(v) }
  function isQty(v) { return isInt(v) && v > 0 && v <= MAX_QTY }
  function isKey(v) { return typeof v === 'string' && v !== '__proto__' && IDEMPOTENCY_KEY_RE.test(v) }
  function clone(v) { return JSON.parse(JSON.stringify(v)) }

  function deepFreeze(o) {
    if (o && typeof o === 'object' && !Object.isFrozen(o)) {
      Object.freeze(o)
      for (var k of Object.keys(o)) deepFreeze(o[k])
    }
    return o
  }

  // ---- deterministic virtual catalog (pure data; stable public IDs) ---------
  // These IDs are intentionally stable and must not be renamed by UI code.
  var shopSeed = [
    { id: 'fruit-stall', kind: 'fruit-stall', name: '南大街虚拟果摊', tagline: '白牛奶葡萄 · 苹果 · 梨', virtual: true, priceNotice: PRICE_NOTICE },
    { id: 'guaihewei', kind: 'delicatessen', name: '怪合味香酥鸡鸭（虚拟）', tagline: '虚拟门头 · 非真实商家页面', virtual: true, priceNotice: PRICE_NOTICE },
    { id: 'supermarket', kind: 'supermarket', name: '宣化虚拟超市', tagline: '纯虚构商品 · 不对应真实门店', virtual: true, priceNotice: PRICE_NOTICE }
  ]
  var productSeed = [
    { id: 'fruit-white-grape', shopId: 'fruit-stall', name: '白牛奶葡萄', price: 8, unit: '串', stock: 12, category: 'fruit' },
    { id: 'fruit-apple', shopId: 'fruit-stall', name: '苹果', price: 5, unit: '个', stock: 24, category: 'fruit' },
    { id: 'fruit-pear', shopId: 'fruit-stall', name: '梨', price: 5, unit: '个', stock: 24, category: 'fruit' },
    { id: 'guaihewei-crispy-chicken', shopId: 'guaihewei', name: '香酥鸡', price: 28, unit: '只', stock: 6, category: 'delicatessen' },
    { id: 'guaihewei-crispy-duck', shopId: 'guaihewei', name: '香酥鸭', price: 30, unit: '只', stock: 6, category: 'delicatessen' },
    { id: 'guaihewei-chicken-leg', shopId: 'guaihewei', name: '香酥鸡腿', price: 12, unit: '只', stock: 10, category: 'delicatessen' },
    { id: 'guaihewei-peanuts', shopId: 'guaihewei', name: '香酥花生', price: 6, unit: '袋', stock: 12, category: 'delicatessen' },
    { id: 'super-water', shopId: 'supermarket', name: '矿泉水', price: 2, unit: '瓶', stock: 30, category: 'drink' },
    { id: 'super-milk', shopId: 'supermarket', name: '盒装牛奶', price: 5, unit: '盒', stock: 20, category: 'drink' },
    { id: 'super-bread', shopId: 'supermarket', name: '面包', price: 4, unit: '个', stock: 20, category: 'food' },
    { id: 'super-eggs', shopId: 'supermarket', name: '鸡蛋', price: 8, unit: '盒', stock: 12, category: 'food' },
    { id: 'super-noodles', shopId: 'supermarket', name: '方便面', price: 4, unit: '包', stock: 20, category: 'food' }
  ]
  // Attach deterministic productIds to each shop (still plain JSON data).
  for (var si = 0; si < shopSeed.length; si++) {
    shopSeed[si].productIds = productSeed.filter(function (p) { return p.shopId === shopSeed[si].id }).map(function (p) { return p.id })
    shopSeed[si].priceNotice = PRICE_NOTICE
    shopSeed[si].virtual = true
  }
  var SHOPS = deepFreeze(shopSeed)
  var PRODUCTS = deepFreeze(productSeed)
  var CATALOG = deepFreeze({
    id: 'xuanhua-old-town-virtual-commerce',
    version: VERSION,
    currency: CURRENCY,
    notice: NOTICE,
    priceNotice: PRICE_NOTICE,
    shops: SHOPS,
    products: PRODUCTS
  })

  var productIndex = new Map(PRODUCTS.map(function (p) { return [p.id, p] }))
  var shopIndex = new Map(SHOPS.map(function (s) { return [s.id, s] }))

  // ---- state construction / validation --------------------------------------
  function initialStockMap(overrides) {
    var stock = {}
    for (var p of PRODUCTS) stock[p.id] = p.stock
    if (overrides !== undefined) {
      if (!isObject(overrides)) throw new TypeError('XHCommerce: initialStock must be a plain object')
      for (var id of Object.keys(overrides)) {
        if (!productIndex.has(id)) throw new TypeError('XHCommerce: unknown initialStock product ' + id)
        if (!isInt(overrides[id]) || overrides[id] < 0) throw new RangeError('XHCommerce: invalid initialStock for ' + id)
        stock[id] = overrides[id]
      }
    }
    return stock
  }

  function freshState(initialBalance, stockOverrides) {
    return {
      version: VERSION,
      balance: initialBalance,
      stock: initialStockMap(stockOverrides),
      basket: {},
      backpack: {},
      orders: [],
      usedIdempotencyKeys: {},
      nextOrderSeq: 1,
      revision: 0
    }
  }

  function validLine(line) {
    if (!isObject(line) || !productIndex.has(line.productId)) return false
    var p = productIndex.get(line.productId)
    if (!isQty(line.qty) || !isInt(line.price) || line.price < 0) return false
    if (typeof line.name !== 'string' || !line.name) return false
    if (line.shopId !== p.shopId || line.unit !== p.unit) return false
    if (!isInt(line.lineTotal) || line.lineTotal !== line.price * line.qty) return false
    return true
  }
  function validOrder(o) {
    if (!isObject(o) || typeof o.id !== 'string' || !o.id) return false
    if (!isInt(o.seq) || o.seq < 1 || !isInt(o.total) || o.total < 0) return false
    if (!isInt(o.balanceBefore) || o.balanceBefore < 0 || !isInt(o.balanceAfter) || o.balanceAfter < 0) return false
    if (o.balanceAfter !== o.balanceBefore - o.total) return false
    if (o.idempotencyKey !== null && !isKey(o.idempotencyKey)) return false
    if (!Array.isArray(o.lines) || !o.lines.length) return false
    var sum = 0
    for (var line of o.lines) { if (!validLine(line)) return false; sum += line.lineTotal }
    if (sum !== o.total) return false
    return true
  }
  function validateState(s) {
    if (!isObject(s) || s.version !== VERSION) return false
    if (!isInt(s.balance) || s.balance < 0 || !isInt(s.revision) || s.revision < 0) return false
    if (!isInt(s.nextOrderSeq) || s.nextOrderSeq < 1) return false
    if (!isObject(s.stock) || !isObject(s.basket) || !isObject(s.backpack) || !isObject(s.usedIdempotencyKeys)) return false
    if (!Array.isArray(s.orders)) return false
    for (var stockId of Object.keys(s.stock)) if (!productIndex.has(stockId)) return false
    for (var p of PRODUCTS) if (!isInt(s.stock[p.id]) || s.stock[p.id] < 0) return false
    for (var mapName of ['basket', 'backpack']) {
      for (var id of Object.keys(s[mapName])) if (!productIndex.has(id) || !isQty(s[mapName][id])) return false
    }
    var maxSeq = 0, ids = new Set()
    for (var o of s.orders) {
      if (!validOrder(o) || ids.has(o.id)) return false
      ids.add(o.id); if (o.seq > maxSeq) maxSeq = o.seq
    }
    if (s.nextOrderSeq <= maxSeq) return false
    for (var k of Object.keys(s.usedIdempotencyKeys)) {
      var v = s.usedIdempotencyKeys[k]
      if (!isKey(k) || typeof v !== 'string' || !ids.has(v)) return false
    }
    return true
  }
  /** Public pure validator. Returns { ok:true } or { ok:false, reason }. */
  function validateSave(raw) {
    if (!isObject(raw)) return { ok: false, reason: ERROR_CODES.INVALID_STATE }
    if (!has(raw, 'version')) return { ok: false, reason: ERROR_CODES.INVALID_STATE }
    if (raw.version !== VERSION) return { ok: false, reason: ERROR_CODES.UNSUPPORTED_VERSION }
    if (!validateState(raw)) return { ok: false, reason: ERROR_CODES.INVALID_STATE }
    return { ok: true }
  }
  function normaliseLoaded(s) {
    return {
      version: VERSION,
      balance: s.balance,
      stock: clone(s.stock),
      basket: clone(s.basket),
      backpack: clone(s.backpack),
      orders: clone(s.orders),
      usedIdempotencyKeys: clone(s.usedIdempotencyKeys),
      nextOrderSeq: s.nextOrderSeq,
      revision: s.revision
    }
  }

  // ---- storage adapters ----------------------------------------------------
  function memoryStorage(seed) {
    var m = new Map(seed && isObject(seed) ? Object.keys(seed).map(function (k) { return [k, String(seed[k])] }) : [])
    return {
      getItem: function (k) { return m.has(k) ? m.get(k) : null },
      setItem: function (k, v) { m.set(k, String(v)) },
      removeItem: function (k) { m.delete(k) },
      keys: function () { return Array.from(m.keys()) }
    }
  }
  function pickStorage(storage) {
    if (storage === null) return memoryStorage()
    if (storage && typeof storage.getItem === 'function' && typeof storage.setItem === 'function') return storage
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.getItem(STORAGE_KEY)
        return window.localStorage
      }
    } catch (e) { /* storage can be blocked; fall through to memory */ }
    return memoryStorage()
  }

  function lineFor(product, qty) {
    return {
      productId: product.id,
      shopId: product.shopId,
      name: product.name,
      unit: product.unit,
      price: product.price,
      qty: qty,
      lineTotal: product.price * qty
    }
  }
  function basketView(s) {
    var lines = Object.keys(s.basket).sort().map(function (id) { return lineFor(productIndex.get(id), s.basket[id]) })
    var count = 0, total = 0
    for (var l of lines) { count += l.qty; total += l.lineTotal }
    var blockers = []
    if (!lines.length) blockers.push({ code: ERROR_CODES.EMPTY_BASKET })
    for (var line of lines) {
      if (line.qty > s.stock[line.productId]) blockers.push({ code: ERROR_CODES.OUT_OF_STOCK, productId: line.productId, available: s.stock[line.productId], requested: line.qty })
    }
    if (total > s.balance) blockers.push({ code: ERROR_CODES.INSUFFICIENT_FUNDS, total: total, balance: s.balance, shortfall: total - s.balance })
    return { lines: lines, count: count, total: total, balance: s.balance, blockers: blockers }
  }
  function brief(s) {
    var v = basketView(s)
    var count = 0
    for (var k of Object.keys(s.backpack)) count += s.backpack[k]
    return { ok: true, balance: s.balance, basketCount: v.count, basketTotal: v.total, backpackCount: count, revision: s.revision }
  }

  // ---- instance factory ----------------------------------------------------
  function create(options) {
    options = options || {}
    var initialBalance = options.initialBalance === undefined ? DEFAULT_INITIAL_BALANCE : options.initialBalance
    if (!isInt(initialBalance) || initialBalance < 0) throw new RangeError('XHCommerce: initialBalance must be a non-negative integer')
    var storageKey = options.storageKey || STORAGE_KEY
    if (typeof storageKey !== 'string' || !storageKey) throw new TypeError('XHCommerce: storageKey must be a non-empty string')
    var storage = pickStorage(options.storage)
    var stockOverrides = options.initialStock

    var state, loadInfo, generation = 0, ticketSeq = 0
    var tickets = new Map(), listeners = new Set(), lastError = null

    function fresh() { return freshState(initialBalance, stockOverrides) }
    function recover(raw, reason) {
      try { storage.setItem(storageKey + '.corrupt', raw) } catch (e) {}
      var s = fresh()
      try { storage.setItem(storageKey, JSON.stringify(s)) } catch (e) {}
      return { state: s, info: { status: 'fallback', reason: reason, recovered: true } }
    }
    function load() {
      var raw
      try { raw = storage.getItem(storageKey) } catch (e) {
        return { state: fresh(), info: { status: 'fallback', reason: ERROR_CODES.STORAGE_ERROR, recovered: false } }
      }
      if (raw === null || raw === undefined || raw === '') return { state: fresh(), info: { status: 'fresh', reason: null, recovered: false } }
      var parsed
      try { parsed = JSON.parse(raw) } catch (e) { return recover(raw, ERROR_CODES.INVALID_JSON) }
      if (!isObject(parsed)) return recover(raw, ERROR_CODES.INVALID_STATE)
      if (!has(parsed, 'version')) return recover(raw, ERROR_CODES.INVALID_STATE)
      if (parsed.version !== VERSION) return recover(raw, ERROR_CODES.UNSUPPORTED_VERSION)
      if (!validateState(parsed)) return recover(raw, ERROR_CODES.INVALID_STATE)
      return { state: normaliseLoaded(parsed), info: { status: 'loaded', reason: null, recovered: false } }
    }
    var loaded = load()
    state = loaded.state
    loadInfo = loaded.info

    function emit() {
      for (var fn of Array.from(listeners)) { try { fn() } catch (e) { /* a listener must not break a committed transaction */ } }
    }
    function persist() {
      try { storage.setItem(storageKey, JSON.stringify(state)); lastError = null; return true }
      catch (e) { lastError = { code: ERROR_CODES.STORAGE_ERROR, message: String(e && e.message || e) }; return false }
    }
    // Commit next after a durable write. On storage failure the in-memory state
    // rolls back exactly, so callers never observe a half-charged transaction.
    function commit(next) {
      next.revision = state.revision + 1
      var prev = state
      state = next
      if (!persist()) { state = prev; return false }
      generation++
      emit()
      return true
    }

    // ---- read API ----------------------------------------------------------
    function getState() { return clone(state) }
    function getBalance() { return state.balance }
    function getBasket() { return basketView(state) }
    function getBackpack() {
      var lines = Object.keys(state.backpack).sort().map(function (id) {
        var p = productIndex.get(id), q = state.backpack[id]
        return { productId: id, shopId: p.shopId, name: p.name, unit: p.unit, qty: q }
      })
      var count = 0; for (var l of lines) count += l.qty
      return { lines: lines, count: count }
    }
    function getStock() { return clone(state.stock) }
    function getOrders() { return clone(state.orders) }
    function getLoadInfo() { return Object.assign({}, loadInfo) }
    function getLastError() { return lastError ? Object.assign({}, lastError) : null }
    function getTicketInfo(token) {
      var t = tickets.get(token)
      if (!t || t.generation !== generation) return { ok: false, reason: ERROR_CODES.UNKNOWN_TICKET }
      return { ok: true, token: token, total: t.total, lines: clone(t.lines), balance: state.balance, balanceAfter: state.balance - t.total }
    }
    function subscribe(fn) {
      if (typeof fn !== 'function') throw new TypeError('XHCommerce.subscribe expects a function')
      listeners.add(fn)
      return function unsubscribe() { listeners.delete(fn) }
    }

    // ---- basket mutations ---------------------------------------------------
    // 加购允许把超出库存的数量放进篮子（返回 exceedsStock 提示，便于在购物篮里
    // 调整）；库存以结账时校验为准，OUT_OF_STOCK 时整个事务不扣款。
    function addToBasket(productId, qty) {
      if (!productIndex.has(productId)) return { ok: false, reason: ERROR_CODES.INVALID_PRODUCT }
      var q = qty === undefined ? 1 : qty
      if (!isQty(q)) return { ok: false, reason: ERROR_CODES.INVALID_QUANTITY }
      var current = state.basket[productId] || 0
      if (current + q > MAX_QTY) return { ok: false, reason: ERROR_CODES.INVALID_QUANTITY }
      var next = clone(state)
      next.basket[productId] = current + q
      if (!commit(next)) return { ok: false, reason: ERROR_CODES.STORAGE_ERROR }
      return Object.assign(brief(state), { productId: productId, quantity: current + q, available: state.stock[productId], exceedsStock: current + q > state.stock[productId] })
    }
    function removeFromBasket(productId, qty) {
      if (!productIndex.has(productId)) return { ok: false, reason: ERROR_CODES.INVALID_PRODUCT }
      var q = qty === undefined ? 1 : qty
      if (!isQty(q)) return { ok: false, reason: ERROR_CODES.INVALID_QUANTITY }
      var current = state.basket[productId] || 0
      if (!current) return { ok: false, reason: ERROR_CODES.NOT_IN_BASKET }
      var next = clone(state)
      var after = current - q
      if (after > 0) next.basket[productId] = after; else delete next.basket[productId]
      if (!commit(next)) return { ok: false, reason: ERROR_CODES.STORAGE_ERROR }
      return Object.assign(brief(state), { productId: productId, quantity: Math.max(0, after), removed: Math.min(q, current) })
    }
    function setBasketQuantity(productId, qty) {
      if (!productIndex.has(productId)) return { ok: false, reason: ERROR_CODES.INVALID_PRODUCT }
      if (!isInt(qty) || qty < 0 || qty > MAX_QTY) return { ok: false, reason: ERROR_CODES.INVALID_QUANTITY }
      var current = state.basket[productId] || 0
      if (current === qty) return Object.assign(brief(state), { changed: false })
      var next = clone(state)
      if (qty === 0) delete next.basket[productId]; else next.basket[productId] = qty
      if (!commit(next)) return { ok: false, reason: ERROR_CODES.STORAGE_ERROR }
      return Object.assign(brief(state), { productId: productId, quantity: qty, changed: true })
    }
    function clearBasket() {
      if (!Object.keys(state.basket).length) return Object.assign(brief(state), { changed: false })
      var next = clone(state); next.basket = {}
      if (!commit(next)) return { ok: false, reason: ERROR_CODES.STORAGE_ERROR }
      return Object.assign(brief(state), { changed: true })
    }

    // ---- checkout ------------------------------------------------------------
    function prepareCheckout(key) {
      var v = basketView(state)
      if (!v.lines.length) return { ok: false, reason: ERROR_CODES.EMPTY_BASKET }
      for (var line of v.lines) {
        if (line.qty > state.stock[line.productId]) {
          return { ok: false, reason: ERROR_CODES.OUT_OF_STOCK, productId: line.productId, available: state.stock[line.productId], requested: line.qty }
        }
      }
      if (v.total > state.balance) {
        return { ok: false, reason: ERROR_CODES.INSUFFICIENT_FUNDS, total: v.total, balance: state.balance, shortfall: v.total - state.balance }
      }
      return { ok: true, lines: v.lines, total: v.total, totalItems: v.count }
    }
    function commitPrepared(key) {
      var prepared = prepareCheckout()
      if (!prepared.ok) return prepared
      var next = clone(state)
      next.balance = state.balance - prepared.total
      for (var line of prepared.lines) {
        next.stock[line.productId] = state.stock[line.productId] - line.qty
        next.backpack[line.productId] = (state.backpack[line.productId] || 0) + line.qty
      }
      next.basket = {}
      var seq = state.nextOrderSeq
      var order = {
        id: 'order-' + String(seq).padStart(6, '0'),
        seq: seq,
        virtual: true,
        currency: CURRENCY.code,
        priceNotice: PRICE_NOTICE,
        lines: prepared.lines.map(function (l) { return Object.assign({}, l) }),
        total: prepared.total,
        balanceBefore: state.balance,
        balanceAfter: next.balance,
        idempotencyKey: key || null
      }
      next.nextOrderSeq = seq + 1
      next.orders.push(order)
      if (key) next.usedIdempotencyKeys[key] = order.id
      if (!commit(next)) return { ok: false, reason: ERROR_CODES.STORAGE_ERROR }
      return { ok: true, duplicate: false, order: clone(order), balance: next.balance, revision: next.revision }
    }
    function checkout(opts) {
      var key = null
      if (opts && opts.idempotencyKey !== undefined && opts.idempotencyKey !== null) {
        if (!isKey(opts.idempotencyKey)) return { ok: false, reason: ERROR_CODES.INVALID_IDEMPOTENCY_KEY }
        key = opts.idempotencyKey
        if (has(state.usedIdempotencyKeys, key)) {
          var order = state.orders.find(function (o) { return o.id === state.usedIdempotencyKeys[key] })
          return { ok: true, duplicate: true, order: clone(order), balance: state.balance, revision: state.revision }
        }
      }
      return commitPrepared(key)
    }
    function beginCheckout() {
      var prepared = prepareCheckout()
      if (!prepared.ok) return prepared
      ticketSeq++
      var token = 'ticket-' + String(ticketSeq).padStart(4, '0')
      tickets.set(token, { generation: generation, lines: clone(prepared.lines), total: prepared.total })
      return { ok: true, token: token, total: prepared.total, totalItems: prepared.totalItems, lines: clone(prepared.lines), balance: state.balance, balanceAfter: state.balance - prepared.total }
    }
    function commitCheckout(token) {
      var t = tickets.get(token)
      if (!t) return { ok: false, reason: ERROR_CODES.UNKNOWN_TICKET }
      if (t.generation !== generation) { tickets.delete(token); return { ok: false, reason: ERROR_CODES.STALE_TICKET } }
      var res = commitPrepared(null)
      if (res.ok) tickets.delete(token)
      return Object.assign({ token: token }, res)
    }
    function cancelCheckout(token) {
      if (!tickets.has(token)) return { ok: false, reason: ERROR_CODES.UNKNOWN_TICKET }
      tickets.delete(token)
      return { ok: true, cancelled: true, token: token }
    }

    // ---- backpack / reset / misc --------------------------------------------
    function consumeFromBackpack(productId, qty) {
      if (!productIndex.has(productId)) return { ok: false, reason: ERROR_CODES.INVALID_PRODUCT }
      var q = qty === undefined ? 1 : qty
      if (!isQty(q)) return { ok: false, reason: ERROR_CODES.INVALID_QUANTITY }
      var available = state.backpack[productId] || 0
      if (q > available) return { ok: false, reason: ERROR_CODES.INSUFFICIENT_BACKPACK, productId: productId, available: available, requested: q }
      var next = clone(state)
      if (available - q === 0) delete next.backpack[productId]; else next.backpack[productId] = available - q
      if (!commit(next)) return { ok: false, reason: ERROR_CODES.STORAGE_ERROR }
      return Object.assign(brief(state), { productId: productId, remaining: available - q })
    }
    function reset() {
      var prev = state
      state = fresh()
      tickets.clear(); ticketSeq = 0; generation++
      if (!persist()) { state = prev; return { ok: false, reason: ERROR_CODES.STORAGE_ERROR } }
      emit()
      return { ok: true, state: clone(state) }
    }
    function save() {
      if (!persist()) return { ok: false, reason: ERROR_CODES.STORAGE_ERROR }
      return { ok: true }
    }
    function reload() {
      var result = load()
      state = result.state; loadInfo = result.info
      tickets.clear(); generation++
      return Object.assign({ ok: result.info.status !== 'fallback', state: clone(state) }, loadInfo)
    }

    return {
      version: VERSION,
      getState: getState, getBalance: getBalance, getBasket: getBasket, getBackpack: getBackpack,
      getStock: getStock, getOrders: getOrders, getLoadInfo: getLoadInfo, getLastError: getLastError,
      getTicketInfo: getTicketInfo, subscribe: subscribe,
      addToBasket: addToBasket, removeFromBasket: removeFromBasket, setBasketQuantity: setBasketQuantity,
      clearBasket: clearBasket, checkout: checkout, beginCheckout: beginCheckout,
      commitCheckout: commitCheckout, cancelCheckout: cancelCheckout,
      consumeFromBackpack: consumeFromBackpack, reset: reset, save: save, reload: reload
    }
  }

  // ---- namespace helpers / data getters -------------------------------------
  function getCatalog() { return clone(CATALOG) }
  function getProduct(productId) { var p = productIndex.get(productId); return p ? clone(p) : null }
  function getShop(shopId) {
    var s = shopIndex.get(shopId)
    if (!s) return null
    var out = clone(s)
    out.products = PRODUCTS.filter(function (p) { return p.shopId === shopId }).map(function (p) { return clone(p) })
    return out
  }

  return {
    VERSION: VERSION, STORAGE_KEY: STORAGE_KEY, MAX_QTY: MAX_QTY,
    DEFAULT_INITIAL_BALANCE: DEFAULT_INITIAL_BALANCE,
    CURRENCY: CURRENCY, PRICE_NOTICE: PRICE_NOTICE, NOTICE: NOTICE,
    ERROR_CODES: ERROR_CODES,
    SHOPS: SHOPS, PRODUCTS: PRODUCTS, CATALOG: CATALOG,
    create: create, validateSave: validateSave, memoryStorage: memoryStorage,
    getCatalog: getCatalog, getProduct: getProduct, getShop: getShop
  }
})
