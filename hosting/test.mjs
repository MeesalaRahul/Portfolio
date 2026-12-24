import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync, readdirSync } from 'node:fs'
import worker from './dist/server/index.js'
import { day, shift, fleet } from './Car-Rental/fleet.mjs'

// Run the packaged Worker against a disposable SQLite database, using D1's statement API.
function setup() {
  const db = new DatabaseSync(':memory:')
  for (const m of readdirSync('drizzle')
    .filter((f) => f.endsWith('.sql'))
    .sort())
    db.exec(readFileSync('drizzle/' + m, 'utf8'))
  const DB = {
    prepare(sql) {
      const stmt = db.prepare(sql)
      const bind = (...args) => ({
        first: () => stmt.get(...args) ?? null,
        all: () => ({ results: stmt.all(...args) }),
        run: () => ({ meta: stmt.run(...args) }),
        bind,
      })
      return bind()
    },
    batch: (items) => items.map((item) => item.run()),
  }
  return { DB, ACCOUNT_PEPPER: crypto.randomUUID() }
}

const base = process.env.PORTFOLIO_TEST_URL
const site = base || 'https://local.test'
const env = base ? null : setup()
const send = async (req) => (base ? fetch(req) : worker.fetch(req, env))
function session(app) {
  let cookie = ''
  return async (action, data, status = 200) => {
    const [method, endpoint] = action.split(' ')
    const req = new Request(site + '/' + app + '/api/' + endpoint, {
      method,
      headers: { cookie, origin: site, 'Content-Type': 'application/json' },
      body: data === undefined ? undefined : JSON.stringify(data),
    })
    const res = await send(req)
    const text = await res.text()
    if (status === 'race') return { status: res.status, data: JSON.parse(text) }
    assert.equal(
      res.status,
      status,
      app +
        ' ' +
        action +
        ' expected ' +
        status +
        ' received ' +
        res.status +
        (res.status >= 400 ? ' ' + text.slice(0, 100) : ''),
    )
    const set = res.headers.getSetCookie().find(value=>value.startsWith('__Host-rahul_'+app+'='))
    if (set) {
      assert.match(set, /HttpOnly/i)
      const found = set.match(/__Host-rahul_(?:cars|expenses)=[a-f0-9]*/)
      assert.ok(found)
      cookie = found[0]
    }
    return JSON.parse(text)
  }
}
function person() {
  return {
    name: 'Portfolio Test',
    email: 'demo-' + crypto.randomUUID() + '@example.test',
    phone:
      '9' +
      String(crypto.getRandomValues(new Uint32Array(1))[0])
        .padStart(10, '0')
        .slice(-9),
    password: crypto.randomUUID(),
  }
}
test('public portfolio, resume, four projects and two working DB connections', async () => {
  for (const url of [
    '/',
    '/assets/Rahul_Meesala_Resume.pdf',
    '/cars/',
    '/expenses/',
    '/films/',
    '/films/catalog.js',
    '/cohorts/',
  ]) {
    const res = await send(new Request(site + url))
    assert.equal(res.status, 200, url)
    const bytes = await res.arrayBuffer()
    assert.ok(bytes.byteLength > 200, url)
    if (['/cars/', '/expenses/'].includes(url))
      assert.match(new TextDecoder().decode(bytes), /data-mode="server"/)
  }
  for (const app of ['expenses', 'cars'])
    assert.equal((await session(app)('GET health')).ready, true)
})
test('Ledger persists across independent sessions, isolates accounts, rejects cross-user edits and logs out', async () => {
  const a = session('expenses'),
    b = session('expenses'),
    again = session('expenses')
  const u = person(),
    v = person()
  await a('GET entries', undefined, 401)
  await a('POST register', u)
  assert.equal((await a('GET entries')).rows.length, 0)
  const r = { title: 'Test expense', kind: 'expense', paise: 5050, date: day(), category: 'Food' }
  const entry = await a('POST entries', r, 201)
  const income = await a(
    'POST entries',
    { ...r, title: 'Test income', kind: 'income', category: 'Salary' },
    201,
  )
  await b('POST register', v)
  assert.equal((await b('GET entries')).rows.length, 0)
  await b('DELETE entries/' + entry.id, {}, 404)
  await b('PUT entries/' + entry.id, r, 404)
  await again('POST login', { ...u, password: 'incorrect passphrase' }, 401)
  await again('POST login', u)
  assert.equal((await again('GET entries')).rows.length, 2)
  await again('PUT entries/' + entry.id, { ...r, paise: 4321 })
  assert.equal((await a('GET entries')).rows.find((i) => i.id === entry.id).paise, 4321)
  await again('DELETE entries/' + entry.id, {})
  await again('DELETE entries/' + income.id, {})
  assert.equal((await a('GET entries')).rows.length, 0)
  await a('POST logout', {})
  await a('GET entries', undefined, 401)
  await again('POST logout', {})
  await b('POST logout', {})
})
test('Tripdesk shares availability, prevents conflicting reservations and protects cancellation', async () => {
  const a = session('cars'),
    b = session('cars'),
    again = session('cars')
  const u = person(),
    v = person()
  async function sign(call, account, mode) {
    const challenge = await call('POST auth', { ...account, mode, login: account.phone })
    const data = { id: challenge.id, code: challenge.preview }
    await call('POST verify', data)
    if (mode === 'register') await call('POST verify', data, 410)
  }
  await sign(a, u, 'register')
  await sign(b, v, 'register')
  const trip = {
    depot: fleet[0].depot,
    vehicle: fleet[0].id,
    from: shift(day(), 324),
    to: shift(day(), 326),
    method: 'Card',
    total: 1,
  }
  const book = await a('POST bookings', trip, 201)
  try {
    assert.equal(book.total, 2 * fleet[0].rate)
    assert.equal((await b('GET state')).trips.length, 0)
    assert.ok(
      (await b('GET state')).occupied.some(
        (t) => t.from === trip.from && t.vehicle === trip.vehicle,
      ),
    )
    await b('POST bookings', trip, 409)
    await a('POST bookings', { ...trip, vehicle: fleet[1].id }, 409)
    await b('DELETE bookings/' + book.id, {}, 404)
    await sign(again, u, 'login')
    assert.equal((await again('GET state')).trips[0].id, book.id)
  } finally {
    await a('DELETE bookings/' + book.id, {})
  }
  assert.equal((await again('GET state')).trips[0].status, 'cancelled')
  const results = await Promise.all([a, b].map(call => call('POST bookings', trip, 'race')))
  try {
    assert.deepEqual(results.map(r => r.status).sort(), [201, 409])
  } finally {
    for (const [index, result] of results.entries())
      if (result.status === 201) await [a,b][index]('DELETE bookings/' + result.data.id, {})
  }
  for (const call of [a, b, again]) await call('POST logout', {})
})
test('reject cross-site writes', async () => {
  const req = new Request(site + '/expenses/api/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://other.example' },
    body: '{}',
  })
  assert.equal((await send(req)).status, 403)
})
