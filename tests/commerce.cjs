'use strict'
// Independent, no-browser tests for src/commerce.js. Run: node tests/commerce.cjs
// Every test below is numbered (T01...) so failures are easy to route to the owner.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const XH = require('../src/commerce.js')

let passed = 0, failed = 0
const names = []
function test (name, fn) {
  try { fn(); passed++; names.push(name); console.log('PASS ' + name) }
  catch (err) { failed++; console.error('FAIL ' + name + '\n' + (err && err.stack || err)) }
}
function fresh (opts) { return XH.create(Object.assign({ storage: XH.memoryStorage() }, opts || {})) }
function snap (s) { return JSON.stringify(s.getState()) }
function stateOf (s) { return JSON.parse(JSON.stringify(s.getState())) }
function jsonClone (v) { return JSON.parse(JSON.stringify(v)) }

// ---- T01 module shape / DOM-free browser load ------------------------------
test('T01 CommonJS and window.XHCommerce load without DOM', () => {
  assert.equal(typeof XH.create, 'function')
  assert.equal(XH.VERSION, 1)
  assert.equal(typeof XH.validateSave, 'function')
  assert.equal(typeof XH.memoryStorage, 'function')
  const code = fs.readFileSync(path.join(__dirname, '..', 'src', 'commerce.js'), 'utf8')
  const sandbox = { window: {} }
  vm.runInNewContext(code, sandbox)
  assert.equal(typeof sandbox.window.XHCommerce.create, 'function')
  assert.equal(sandbox.window.XHCommerce.PRODUCTS.length, XH.PRODUCTS.length)
  assert.equal(typeof sandbox.window.XHCommerce.SHOPS[0].productIds[0], 'string')
})

// ---- T02 pure, deterministic, fictional catalog ----------------------------
test('T02 catalog has deterministic IDs, required goods and fictional price notices', () => {
  const ids = XH.PRODUCTS.map(p => p.id)
  assert.equal(new Set(ids).size, ids.length)
  const names = XH.PRODUCTS.map(p => p.name)
  for (const required of ['白牛奶葡萄', '苹果', '梨', '香酥鸡', '香酥鸭']) assert.ok(names.includes(required), required)
  assert.deepEqual(XH.SHOPS.map(s => s.id), ['fruit-stall', 'guaihewei', 'supermarket'])
  assert.equal(XH.getShop('fruit-stall').products.length, 3)
  assert.deepEqual(XH.getShop('fruit-stall').products.map(p => p.name).sort(), ['梨', '白牛奶葡萄', '苹果'].sort())
  assert.ok(XH.getShop('guaihewei').products.some(p => p.name === '香酥鸡'))
  assert.ok(XH.getShop('guaihewei').products.some(p => p.name === '香酥鸭'))
  assert.ok(XH.getShop('supermarket').products.length >= 4)
  for (const p of XH.PRODUCTS) {
    assert.ok(Number.isSafeInteger(p.price) && p.price > 0, p.id + ' price')
    assert.ok(Number.isSafeInteger(p.stock) && p.stock > 0, p.id + ' stock')
    assert.ok(XH.SHOPS.some(s => s.id === p.shopId), p.id + ' shopId')
    assert.equal(p.priceNotice, undefined) // notice is carried by the shop/catalog, not duplicated per row
  }
  assert.ok(XH.PRICE_NOTICE.includes('虚构') && /真实价格|非真实/.test(XH.PRICE_NOTICE))
  assert.ok(XH.NOTICE.includes('不涉及真实付款') && XH.NOTICE.includes('不收集'))
  for (const s of XH.SHOPS) assert.equal(s.priceNotice, XH.PRICE_NOTICE)
  const first = XH.getCatalog(), second = XH.getCatalog()
  assert.deepEqual(first, second)
  assert.deepEqual(jsonClone(XH.CATALOG), first)
  assert.ok(Object.isFrozen(XH.CATALOG) && Object.isFrozen(XH.PRODUCTS[0]))
  assert.equal(XH.getProduct('no-such-product'), null)
})

// ---- T03 initial local virtual balance / stock -----------------------------
test('T03 fresh state has balance 100, empty basket/backpack and catalog stock', () => {
  const s = fresh()
  const st = stateOf(s)
  assert.equal(st.version, 1)
  assert.equal(st.balance, XH.DEFAULT_INITIAL_BALANCE)
  assert.equal(st.balance, 100)
  assert.deepEqual(st.basket, {})
  assert.deepEqual(st.backpack, {})
  assert.deepEqual(st.orders, [])
  assert.equal(st.nextOrderSeq, 1)
  assert.equal(st.revision, 0)
  for (const p of XH.PRODUCTS) assert.equal(st.stock[p.id], p.stock)
  assert.equal(s.getLoadInfo().status, 'fresh')
  assert.equal(s.getBasket().count, 0)
  assert.equal(s.getBackpack().count, 0)
  assert.equal(s.getLoadInfo().recovered, false)
})

// ---- T04 basket add / remove / set / clear ---------------------------------
test('T04 basket add/remove/set/clear never touches balance or stock', () => {
  const s = fresh()
  let r = s.addToBasket('fruit-apple', 2)
  assert.equal(r.ok, true); assert.equal(r.basketCount, 2); assert.equal(r.basketTotal, 10); assert.equal(r.balance, 100)
  r = s.addToBasket('fruit-white-grape')
  assert.equal(r.ok, true); assert.equal(r.basketCount, 3); assert.equal(r.basketTotal, 18)
  let b = s.getBasket()
  assert.equal(b.lines.length, 2); assert.equal(b.total, 18); assert.equal(b.count, 3); assert.equal(b.balance, 100)
  assert.deepEqual(b.blockers, [])
  assert.equal(s.getBalance(), 100)
  assert.equal(s.getStock()['fruit-apple'], 24)
  assert.equal(s.getStock()['fruit-white-grape'], 12)
  r = s.removeFromBasket('fruit-apple', 1)
  assert.equal(r.ok, true); assert.equal(r.quantity, 1)
  assert.equal(s.getBasket().lines.find(l => l.productId === 'fruit-apple').qty, 1)
  r = s.setBasketQuantity('fruit-apple', 0)
  assert.equal(r.ok, true); assert.equal(r.changed, true)
  assert.ok(!s.getBasket().lines.some(l => l.productId === 'fruit-apple'))
  s.addToBasket('fruit-pear', 2)
  r = s.clearBasket()
  assert.equal(r.ok, true); assert.equal(r.changed, true)
  assert.equal(s.getBasket().lines.length, 0); assert.equal(s.getBalance(), 100)
  assert.equal(s.getStock()['fruit-pear'], 24)
  assert.equal(s.clearBasket().changed, false)
})

// ---- T05 invalid quantity / product inputs leave state untouched -----------
test('T05 invalid product, quantity and idempotency inputs are rejected without mutation', () => {
  const s = fresh()
  const before = snap(s)
  const rejects = [
    [() => s.addToBasket('no-such'), 'INVALID_PRODUCT'],
    [() => s.addToBasket(), 'INVALID_PRODUCT'],
    [() => s.addToBasket('fruit-apple', 0), 'INVALID_QUANTITY'],
    [() => s.addToBasket('fruit-apple', -1), 'INVALID_QUANTITY'],
    [() => s.addToBasket('fruit-apple', 1.5), 'INVALID_QUANTITY'],
    [() => s.addToBasket('fruit-apple', '2'), 'INVALID_QUANTITY'],
    [() => s.addToBasket('fruit-apple', NaN), 'INVALID_QUANTITY'],
    [() => s.addToBasket('fruit-apple', Infinity), 'INVALID_QUANTITY'],
    [() => s.addToBasket('fruit-apple', 1000), 'INVALID_QUANTITY'],
    [() => s.removeFromBasket('fruit-apple'), 'NOT_IN_BASKET'],
    [() => s.removeFromBasket('no-such', 1), 'INVALID_PRODUCT'],
    [() => s.setBasketQuantity('fruit-apple', -1), 'INVALID_QUANTITY'],
    [() => s.setBasketQuantity('no-such', 1), 'INVALID_PRODUCT'],
    [() => s.consumeFromBackpack('no-such'), 'INVALID_PRODUCT'],
    [() => s.checkout({ idempotencyKey: '' }), 'INVALID_IDEMPOTENCY_KEY'],
    [() => s.checkout({ idempotencyKey: 'has space' }), 'INVALID_IDEMPOTENCY_KEY'],
    [() => s.checkout({ idempotencyKey: '__proto__' }), 'INVALID_IDEMPOTENCY_KEY'],
    [() => s.checkout({ idempotencyKey: 'x'.repeat(129) }), 'INVALID_IDEMPOTENCY_KEY'],
    [() => s.checkout({ idempotencyKey: 42 }), 'INVALID_IDEMPOTENCY_KEY']
  ]
  for (const [fn, reason] of rejects) { const r = fn(); assert.equal(r.ok, false); assert.equal(r.reason, reason) }
  assert.equal(snap(s), before)
})

// ---- T06 stock shortage: checkout is atomic, then a smaller basket works ---
test('T06 stock shortage refuses checkout with no charge; reduced basket succeeds', () => {
  const s = fresh({ initialStock: { 'fruit-apple': 1 } })
  assert.equal(s.getStock()['fruit-apple'], 1)
  let r = s.addToBasket('fruit-apple', 2) // reviewable basket; stock is authoritative at checkout
  assert.equal(r.ok, true); assert.equal(r.exceedsStock, true); assert.equal(r.quantity, 2)
  const before = snap(s)
  r = s.checkout()
  assert.equal(r.ok, false); assert.equal(r.reason, 'OUT_OF_STOCK')
  assert.equal(r.productId, 'fruit-apple'); assert.equal(r.available, 1); assert.equal(r.requested, 2)
  assert.equal(snap(s), before)
  assert.equal(s.getBalance(), 100)
  s.setBasketQuantity('fruit-apple', 1)
  r = s.checkout()
  assert.equal(r.ok, true)
  assert.equal(s.getBalance(), 95); assert.equal(s.getStock()['fruit-apple'], 0)
  assert.equal(s.getBackpack().lines[0].qty, 1); assert.equal(s.getOrders().length, 1)
})

// ---- T07 balance shortage (including exact-balance boundary) ----------------
test('T07 insufficient balance refuses atomically; exact balance reaches zero', () => {
  const s = fresh({ initialBalance: 3 })
  s.addToBasket('fruit-apple', 1)
  const before = snap(s)
  const r = s.checkout()
  assert.equal(r.ok, false); assert.equal(r.reason, 'INSUFFICIENT_FUNDS')
  assert.equal(r.total, 5); assert.equal(r.balance, 3); assert.equal(r.shortfall, 2)
  assert.equal(snap(s), before)
  assert.equal(s.getBalance(), 3)
  const s2 = fresh({ initialBalance: 10 })
  s2.addToBasket('fruit-apple', 2) // 5 * 2 == 10
  assert.equal(s2.checkout().ok, true)
  assert.equal(s2.getBalance(), 0)
  assert.equal(s2.getOrders()[0].balanceAfter, 0)
  s2.addToBasket('fruit-apple', 1)
  const fail = s2.checkout()
  assert.equal(fail.ok, false); assert.equal(fail.reason, 'INSUFFICIENT_FUNDS')
  assert.equal(s2.getBalance(), 0)
  assert.equal(s2.getBackpack().lines[0].qty, 2)
})

// ---- T08 atomic checkout + deterministic order + versioned save -------------
test('T08 successful checkout is one atomic transaction with deterministic id and saved version', () => {
  const storage = XH.memoryStorage()
  const s = XH.create({ storage })
  s.addToBasket('fruit-apple', 2); s.addToBasket('fruit-white-grape', 1)
  const before = s.getState()
  const res = s.checkout({ idempotencyKey: 'txn-001' })
  assert.equal(res.ok, true); assert.equal(res.duplicate, false)
  const o = res.order
  assert.equal(o.id, 'order-000001'); assert.equal(o.seq, 1); assert.equal(o.total, 18)
  assert.equal(o.balanceBefore, 100); assert.equal(o.balanceAfter, 82)
  assert.equal(o.virtual, true); assert.equal(o.currency, 'XHG'); assert.ok(o.priceNotice.includes('虚构'))
  assert.equal(o.lines.length, 2)
  assert.equal(o.lines.find(l => l.productId === 'fruit-apple').qty, 2)
  assert.equal(o.lines.find(l => l.productId === 'fruit-apple').lineTotal, 10)
  assert.equal(o.lines.find(l => l.productId === 'fruit-white-grape').lineTotal, 8)
  const st = s.getState()
  assert.equal(st.balance, 82); assert.deepEqual(st.basket, {})
  assert.equal(st.backpack['fruit-apple'], 2); assert.equal(st.backpack['fruit-white-grape'], 1)
  assert.equal(st.stock['fruit-apple'], 22); assert.equal(st.stock['fruit-white-grape'], 11)
  assert.equal(st.orders.length, 1); assert.equal(st.nextOrderSeq, 2)
  assert.ok(st.revision > before.revision)
  const saved = JSON.parse(storage.getItem(XH.STORAGE_KEY))
  assert.equal(saved.version, 1); assert.equal(saved.balance, 82); assert.equal(saved.orders[0].id, 'order-000001')
  assert.deepEqual(saved, stateOf(s))
})

// ---- T09 idempotent retry never double charges ------------------------------
test('T09 retrying the same idempotency key returns the original order without new charge', () => {
  const s = fresh()
  s.addToBasket('fruit-apple', 2)
  const first = s.checkout({ idempotencyKey: 'dup-key-1' })
  assert.equal(first.ok, true)
  const afterFirst = snap(s)
  const second = s.checkout({ idempotencyKey: 'dup-key-1' })
  assert.equal(second.ok, true); assert.equal(second.duplicate, true)
  assert.equal(second.order.id, first.order.id); assert.equal(second.order.total, 10)
  assert.equal(snap(s), afterFirst)
  const empty = s.checkout()
  assert.equal(empty.ok, false); assert.equal(empty.reason, 'EMPTY_BASKET')
  const emptyNewKey = s.checkout({ idempotencyKey: 'another-key' })
  assert.equal(emptyNewKey.ok, false); assert.equal(emptyNewKey.reason, 'EMPTY_BASKET')
  assert.equal(snap(s), afterFirst)
  assert.equal(s.getOrders().length, 1)
})

// ---- T10 begin/cancel/commit tickets ----------------------------------------
test('T10 checkout tickets can be cancelled; stale tickets fail and successful commit charges once', () => {
  const s = fresh()
  s.addToBasket('fruit-pear', 2)
  const before = snap(s)
  const q = s.beginCheckout()
  assert.equal(q.ok, true); assert.equal(q.total, 10); assert.equal(typeof q.token, 'string')
  assert.equal(snap(s), before)
  assert.equal(s.getTicketInfo(q.token).ok, true)
  const c = s.cancelCheckout(q.token)
  assert.equal(c.ok, true); assert.equal(c.cancelled, true); assert.equal(snap(s), before)
  const afterCancel = s.commitCheckout(q.token)
  assert.equal(afterCancel.ok, false); assert.equal(afterCancel.reason, 'UNKNOWN_TICKET')
  assert.equal(snap(s), before)
  const q2 = s.beginCheckout()
  s.addToBasket('fruit-apple', 1) // basket changes => ticket generation becomes stale
  const afterAdd = snap(s)
  const stale = s.commitCheckout(q2.token)
  assert.equal(stale.ok, false); assert.equal(stale.reason, 'STALE_TICKET')
  assert.equal(snap(s), afterAdd)
  const q3 = s.beginCheckout(); assert.equal(q3.ok, true)
  const success = s.commitCheckout(q3.token)
  assert.equal(success.ok, true); assert.equal(success.order.total, q3.total)
  const afterSuccess = snap(s)
  assert.equal(s.getBalance(), 100 - q3.total)
  const again = s.commitCheckout(q3.token)
  assert.equal(again.ok, false); assert.equal(again.reason, 'UNKNOWN_TICKET')
  assert.equal(snap(s), afterSuccess)
  const emptyBegin = s.beginCheckout()
  assert.equal(emptyBegin.ok, false); assert.equal(emptyBegin.reason, 'EMPTY_BASKET')
})

// ---- T11 refresh / shared storage recovery ----------------------------------
test('T11 valid save reloads after refresh (balance, basket, backpack, stock, orders, sequence)', () => {
  const storage = XH.memoryStorage()
  const a = XH.create({ storage })
  a.addToBasket('fruit-apple', 2)
  assert.equal(a.checkout({ idempotencyKey: 'refresh-1' }).ok, true)
  a.addToBasket('fruit-pear', 1) // leave a basket behind too
  const b = XH.create({ storage })
  assert.equal(b.getLoadInfo().status, 'loaded')
  assert.deepEqual(stateOf(b), stateOf(a))
  assert.equal(b.getBalance(), 90)
  assert.equal(b.getBackpack().lines[0].qty, 2)
  assert.equal(b.getBasket().lines[0].productId, 'fruit-pear')
  const second = b.checkout({ idempotencyKey: 'refresh-2' })
  assert.equal(second.ok, true); assert.equal(second.order.id, 'order-000002')
  assert.equal(b.getBalance(), 85)
  const c = XH.create({ storage })
  assert.equal(c.getBalance(), 85); assert.equal(c.getOrders().length, 2); assert.equal(c.getState().nextOrderSeq, 3)
  assert.equal(c.getStock()['fruit-apple'], 22); assert.equal(c.getStock()['fruit-pear'], 23)
  const dup = c.checkout({ idempotencyKey: 'refresh-1' })
  assert.equal(dup.ok, true); assert.equal(dup.duplicate, true); assert.equal(dup.order.id, 'order-000001')
  assert.equal(c.getBalance(), 85)
})

// ---- T12 corrupt / versioned save fallback ----------------------------------
test('T12 corrupt, mis-versioned or invalid saves fall back to fresh state and keep a backup', () => {
  const baseStorage = XH.memoryStorage()
  const base = XH.create({ storage: baseStorage })
  base.addToBasket('fruit-apple', 1); base.checkout()
  const good = base.getState()
  const cases = [
    ['{not-json', 'INVALID_JSON'],
    [JSON.stringify(Object.assign({}, good, { balance: -1 })), 'INVALID_STATE'],
    [JSON.stringify(Object.assign({}, good, { version: 99 })), 'UNSUPPORTED_VERSION'],
    [JSON.stringify(Object.assign({}, good, { basket: { 'no-such': 1 } })), 'INVALID_STATE'],
    [JSON.stringify({ hello: 'world' }), 'INVALID_STATE'],
    ['null', 'INVALID_STATE'],
    [JSON.stringify(Object.assign({}, good, { stock: { 'fruit-apple': -5 } })), 'INVALID_STATE']
  ]
  for (const [raw, reason] of cases) {
    const storage = XH.memoryStorage()
    storage.setItem(XH.STORAGE_KEY, raw)
    const s = XH.create({ storage })
    const info = s.getLoadInfo()
    assert.equal(info.status, 'fallback', reason)
    assert.equal(info.reason, reason, raw.slice(0, 40))
    assert.equal(info.recovered, true)
    assert.equal(s.getBalance(), 100)
    assert.equal(s.getOrders().length, 0)
    assert.equal(s.getBackpack().count, 0)
    assert.equal(storage.getItem(XH.STORAGE_KEY + '.corrupt'), raw)
    const repaired = JSON.parse(storage.getItem(XH.STORAGE_KEY))
    assert.equal(repaired.version, 1); assert.equal(repaired.balance, 100)
    assert.equal(XH.validateSave(repaired).ok, true)
  }
})

// ---- T13 public validateSave helper -----------------------------------------
test('T13 validateSave accepts valid v1 and classifies malformed / unknown versions', () => {
  const s = fresh()
  s.addToBasket('fruit-apple', 1); s.checkout()
  const good = s.getState()
  assert.equal(XH.validateSave(good).ok, true)
  assert.equal(XH.validateSave(Object.assign({}, good, { version: 2 })).reason, 'UNSUPPORTED_VERSION')
  assert.equal(XH.validateSave(null).reason, 'INVALID_STATE')
  assert.equal(XH.validateSave('x').reason, 'INVALID_STATE')
  assert.equal(XH.validateSave({ version: 1 }).reason, 'INVALID_STATE')
  const badBasket = JSON.parse(JSON.stringify(good)); badBasket.basket = { 'fruit-apple': 0 }
  assert.equal(XH.validateSave(badBasket).reason, 'INVALID_STATE')
  const badSeq = JSON.parse(JSON.stringify(good)); badSeq.nextOrderSeq = 1 // max order seq is 1
  assert.equal(XH.validateSave(badSeq).reason, 'INVALID_STATE')
})

// ---- T14 storage write failure rolls a checkout back -------------------------
test('T14 storage failure rolls back the whole transaction (no half charge, retry works)', () => {
  const inner = XH.memoryStorage()
  let fail = false
  const storage = {
    getItem: k => inner.getItem(k),
    setItem: (k, v) => { if (fail) throw new Error('quota'); inner.setItem(k, v) }
  }
  const s = XH.create({ storage })
  s.addToBasket('fruit-apple', 2)
  const before = snap(s)
  fail = true
  const res = s.checkout({ idempotencyKey: 'fail-1' })
  assert.equal(res.ok, false); assert.equal(res.reason, 'STORAGE_ERROR')
  assert.equal(snap(s), before)
  assert.equal(s.getBalance(), 100); assert.equal(s.getOrders().length, 0)
  assert.equal(s.getBasket().lines[0].qty, 2)
  assert.equal(s.getLastError().code, 'STORAGE_ERROR')
  const addFail = s.addToBasket('fruit-pear', 1) // every mutation is guarded, not only checkout
  assert.equal(addFail.ok, false); assert.equal(addFail.reason, 'STORAGE_ERROR'); assert.equal(snap(s), before)
  fail = false
  const retry = s.checkout({ idempotencyKey: 'fail-1' })
  assert.equal(retry.ok, true); assert.equal(retry.order.total, 10)
  assert.equal(s.getLastError(), null)
})

// ---- T15 storage read failure fallback --------------------------------------
test('T15 throwing storage read falls back to a usable memory-backed state', () => {
  const writes = new Map()
  const storage = { getItem () { throw new Error('blocked') }, setItem (k, v) { writes.set(k, v) } }
  const s = XH.create({ storage })
  assert.equal(s.getLoadInfo().status, 'fallback')
  assert.equal(s.getLoadInfo().reason, 'STORAGE_ERROR')
  assert.equal(s.getBalance(), 100)
  const add = s.addToBasket('fruit-apple', 1)
  assert.equal(add.ok, true)
  assert.ok(writes.has(XH.STORAGE_KEY))
})

// ---- T16 backpack consume guards --------------------------------------------
test('T16 backpack lines aggregate, consume cannot go negative and stays money-neutral', () => {
  const s = fresh()
  s.addToBasket('fruit-apple', 2); s.checkout()
  const balance = s.getBalance()
  let r = s.consumeFromBackpack('fruit-apple')
  assert.equal(r.ok, true); assert.equal(r.remaining, 1); assert.equal(s.getBalance(), balance)
  const before = snap(s)
  r = s.consumeFromBackpack('fruit-apple', 5)
  assert.equal(r.ok, false); assert.equal(r.reason, 'INSUFFICIENT_BACKPACK')
  assert.equal(r.available, 1); assert.equal(r.requested, 5); assert.equal(snap(s), before)
  assert.equal(s.consumeFromBackpack('fruit-apple', 1).ok, true)
  assert.equal(s.getBackpack().lines.length, 0)
  assert.equal(s.consumeFromBackpack('fruit-apple', 1).reason, 'INSUFFICIENT_BACKPACK')
  assert.equal(s.consumeFromBackpack('no-such', 1).reason, 'INVALID_PRODUCT')
  assert.equal(s.consumeFromBackpack('fruit-apple', 0).reason, 'INVALID_QUANTITY')
})

// ---- T17 subscribe notifications --------------------------------------------
test('T17 subscribe fires only after committed changes and unsubscribe stops events', () => {
  const s = fresh()
  let n = 0
  const off = s.subscribe(() => { n++ })
  s.addToBasket('fruit-apple', 1) // +1
  s.removeFromBasket('fruit-apple', 99) // +1 (becomes empty)
  s.clearBasket() // no change => no event
  s.addToBasket('no-such', 1) // rejected => no event
  s.addToBasket('fruit-apple', 1) // +1
  s.checkout() // +1
  s.checkout() // EMPTY_BASKET => no event
  assert.equal(n, 4)
  assert.throws(() => s.subscribe('nope'), TypeError)
  off()
  s.addToBasket('fruit-pear', 1)
  assert.equal(n, 4)
})

// ---- T18 reset ---------------------------------------------------------------
test('T18 reset clears basket/backpack/orders/stock and persists a fresh v1 save', () => {
  const storage = XH.memoryStorage()
  const s = XH.create({ storage })
  s.addToBasket('fruit-apple', 1); s.checkout(); s.addToBasket('fruit-pear', 1)
  const r = s.reset()
  assert.equal(r.ok, true)
  const st = s.getState()
  assert.equal(st.balance, 100); assert.deepEqual(st.basket, {}); assert.deepEqual(st.backpack, {})
  assert.equal(st.orders.length, 0); assert.equal(st.nextOrderSeq, 1); assert.equal(st.revision, 0)
  for (const p of XH.PRODUCTS) assert.equal(st.stock[p.id], p.stock)
  const saved = JSON.parse(storage.getItem(XH.STORAGE_KEY))
  assert.equal(saved.version, 1); assert.equal(saved.balance, 100); assert.equal(saved.revision, 0)
})

// ---- T19 defensive copies & no shared mutable references --------------------
test('T19 returned state/catalog/order objects are defensive copies', () => {
  const s = fresh()
  s.addToBasket('fruit-apple', 1)
  const view = s.getState(); view.balance = 999999; view.basket['fruit-apple'] = 500
  assert.equal(s.getBalance(), 100); assert.equal(s.getBasket().lines[0].qty, 1)
  const catalog = XH.getCatalog(); catalog.products[0].price = 9999
  assert.equal(XH.PRODUCTS[0].price, 8)
  const p = XH.getProduct('fruit-apple'); p.price = 9999
  assert.equal(XH.getProduct('fruit-apple').price, 5)
  const res = s.checkout(); assert.equal(res.ok, true)
  res.order.total = 999999
  assert.equal(s.getOrders()[0].total, 5)
  assert.equal(s.getOrders()[0].id, 'order-000001')
})

// ---- T20 config validation + quantity ceiling --------------------------------
test('T20 invalid initial config is rejected; basket quantity has a hard ceiling without negatives', () => {
  assert.throws(() => XH.create({ initialBalance: -1 }), RangeError)
  assert.throws(() => XH.create({ initialBalance: 1.5 }), RangeError)
  assert.throws(() => XH.create({ initialStock: { 'fruit-apple': -1 } }), RangeError)
  assert.throws(() => XH.create({ initialStock: { 'no-such': 1 } }), TypeError)
  const s = fresh()
  assert.equal(s.addToBasket('fruit-apple', 999).ok, true)
  assert.equal(s.getBasket().lines[0].qty, 999)
  const over = s.addToBasket('fruit-apple', 1)
  assert.equal(over.ok, false); assert.equal(over.reason, 'INVALID_QUANTITY')
  assert.equal(s.setBasketQuantity('fruit-apple', 1000).reason, 'INVALID_QUANTITY')
  assert.equal(s.getBasket().lines[0].qty, 999)
})

// ---- T21 seeded random walk invariants -------------------------------------
test('T21 seeded random walk: every committed state validates, no negatives and money is conserved', () => {
  let seed = 0x5eed1234
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296 }
  const s = fresh({ initialBalance: 150 })
  const initial = s.getStock()
  let spent = 0
  for (let i = 0; i < 250; i++) {
    const product = XH.PRODUCTS[Math.floor(rnd() * XH.PRODUCTS.length)].id
    const qty = 1 + Math.floor(rnd() * 3)
    const op = Math.floor(rnd() * 6)
    if (op === 0) s.addToBasket(product, qty)
    else if (op === 1) s.removeFromBasket(product, qty)
    else if (op === 2) s.setBasketQuantity(product, qty)
    else if (op === 3) s.clearBasket()
    else if (op === 4) {
      const q = s.beginCheckout()
      if (q.ok) { if (rnd() < 0.4) s.cancelCheckout(q.token); else { const r = s.commitCheckout(q.token); if (r.ok) spent += r.order.total } }
    } else {
      const r = s.checkout({ idempotencyKey: 'walk-' + i })
      if (r.ok && !r.duplicate) spent += r.order.total
    }
    const st = stateOf(s)
    const check = XH.validateSave(st)
    assert.equal(check.ok, true, check.reason + ' at step ' + i)
    assert.ok(st.balance >= 0)
    for (const p of XH.PRODUCTS) {
      assert.ok(st.stock[p.id] >= 0)
      assert.ok((st.backpack[p.id] || 0) >= 0)
      assert.ok((st.basket[p.id] || 0) >= 0)
      assert.equal((st.stock[p.id] || 0) + (st.backpack[p.id] || 0), initial[p.id], 'stock+backpack conserved at step ' + i)
    }
    const orderSum = st.orders.reduce((n, o) => n + o.total, 0)
    assert.equal(st.balance, 150 - orderSum)
    assert.equal(spent, orderSum)
  }
})

console.log('\ncommerce tests: ' + passed + ' passed, ' + failed + ' failed, ' + (passed + failed) + ' total')
if (failed) process.exitCode = 1
