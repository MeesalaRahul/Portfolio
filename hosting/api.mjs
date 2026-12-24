import { ledger } from './Expense-Tracker/worker.mjs'
import { tripdesk } from './Car-Rental/worker.mjs'

const encoder = new TextEncoder()
const hex = (buffer) =>
  Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, '0')).join('')
const random = (size) => hex(crypto.getRandomValues(new Uint8Array(size)))
const hash = async (input) => hex(await crypto.subtle.digest('SHA-256', encoder.encode(input)))
function fail(status, message) {
  throw Object.assign(new Error(message), { status })
}
function json(value, status = 200, cookie) {
  const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }
  if (cookie) headers['Set-Cookie'] = cookie
  return Response.json(value, { status, headers })
}

// The server secret is configured outside source control. Account salts are unique.
async function passwordDigest(secret, password, salt) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ])
  const slow = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: encoder.encode(salt), iterations: 100000 },
    key,
    256,
  )
  const hmac = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  )
  return {
    make: async () => hex(await crypto.subtle.sign('HMAC', hmac, slow)),
    matches: (digest) =>
      crypto.subtle.verify(
        'HMAC',
        hmac,
        Uint8Array.from(digest.match(/../g), (v) => parseInt(v, 16)),
        slow,
      ),
  }
}

async function dispatch(request, env, app, route) {
  const { DB, ACCOUNT_PEPPER } = env
  const query = (sql, ...values) =>
    values.length ? DB.prepare(sql).bind(...values) : DB.prepare(sql)
  const action = request.method + ' ' + route
  if (!DB || !ACCOUNT_PEPPER) fail(503, 'Account service is unavailable.')
  if (action === 'GET health') {
    await query('SELECT id FROM ' + (app === 'cars' ? 'rentals' : 'entries') + ' LIMIT 1').first()
    return json({ ready: true, app })
  }
  let body = {}
  if (request.method !== 'GET') {
    const origin = request.headers.get('origin')
    if (
      (origin && origin !== new URL(request.url).origin) ||
      request.headers.get('sec-fetch-site') === 'cross-site' ||
      request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json'
    )
      fail(403, 'Use the application to submit changes.')
    if (Number(request.headers.get('content-length') || 0) > 12288) fail(413, 'Request too large.')
    const text = await request.text()
    if (text.length > 12288) fail(413, 'Request too large.')
    try {
      body = JSON.parse(text)
    } catch {
      fail(400, 'Expected JSON.')
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400, 'Expected a form.')
  }
  const cookie = '__Host-rahul_' + app
  const sendCookie = (value, age) =>
    cookie + '=' + value + '; Path=/; Max-Age=' + age + '; HttpOnly; Secure; SameSite=Lax'
  const raw = (request.headers.get('cookie') || '')
    .split(';')
    .map((s) => s.trim())
    .find((s) => s.startsWith(cookie + '='))
    ?.slice(cookie.length + 1)
  const token = raw && /^[0-9a-f]{64}$/.test(raw) ? await hash(raw) : ''
  const now = Date.now()
  const user = token
    ? await query(
        'SELECT m.id,m.email,m.name,m.phone FROM members m JOIN sessions s ON m.id=s.member WHERE m.app=? AND s.token=? AND s.expires>?',
        app,
        token,
        now,
      ).first()
    : null
  if (action === 'POST logout') {
    if (token) await query('DELETE FROM sessions WHERE token=?', token).run()
    return json({ ok: true }, 200, sendCookie('', 0))
  }
  async function limit(label, maximum) {
    const key = await hash(app + ':' + label)
    const result = await query(
      'INSERT INTO limits(key,count,expires) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET ' +
        'count=CASE WHEN limits.expires<=? THEN 1 ELSE limits.count+1 END, ' +
        'expires=CASE WHEN limits.expires<=? THEN excluded.expires ELSE limits.expires END RETURNING count',
      key,
      now + 60000,
      now,
      now,
    ).first()
    if (result.count > maximum) fail(429, 'Too many attempts. Wait one minute.')
  }
  if (request.method !== 'GET') {
    const client = request.headers.get('cf-connecting-ip') || 'unknown'
    await limit('client:' + client, user ? 100 : 40)
  }
  async function authenticate(identifier, profile) {
    const { password } = body
    if (typeof password !== 'string' || password.length < 10 || password.length > 128)
      fail(422, 'Use a password with 10 to 128 characters.')
    await limit('account:' + identifier, 10)
    const existing = await query(
      'SELECT * FROM members WHERE app=? AND (email=? OR phone=?)',
      app,
      identifier,
      profile?.phone ?? identifier,
    ).first()
    if (profile && existing) fail(409, 'Account already registered. Sign in instead.')
    const salt = existing?.salt ?? random(16)
    const digest = await passwordDigest(ACCOUNT_PEPPER, password, salt)
    if (profile) return { ...profile, id: crypto.randomUUID(), salt, digest: await digest.make() }
    if (!existing || !(await digest.matches(existing.digest))) fail(401, 'Invalid sign-in details.')
    return { id: existing.id, email: existing.email }
  }
  async function create(account) {
    const result = await query(
      'INSERT OR IGNORE INTO members(id,app,email,name,phone,salt,digest) VALUES(?,?,?,?,?,?,?)',
      account.id,
      app,
      account.email,
      account.name ?? null,
      account.phone ?? null,
      account.salt,
      account.digest,
    ).run()
    if (!result.meta.changes) fail(409, 'Account already registered. Sign in instead.')
  }
  async function login(account) {
    const key = random(32)
    const age = app === 'cars' ? 604800 : 86400
    await DB.batch([
      query('DELETE FROM sessions WHERE expires<=? OR token=?', now, token),
      query('DELETE FROM challenges WHERE expires<=?', now),
      query('DELETE FROM limits WHERE expires<=?', now),
      query(
        'INSERT INTO sessions(token,member,expires) VALUES(?,?,?)',
        await hash(key),
        account.id,
        now + age * 1000,
      ),
    ])
    return json({ email: account.email, ok: true }, 200, sendCookie(key, age))
  }
  const run = app === 'expenses' ? ledger : tripdesk
  return run({
    action,
    request,
    body,
    query,
    fail,
    json,
    user,
    create,
    authenticate,
    login,
    hash,
    limit,
  })
}

export async function api(request, env, app, route) {
  try {
    return await dispatch(request, env, app, route)
  } catch (err) {
    if (err.status >= 400 && err.status < 500) return json({ error: err.message }, err.status)
    console.error('Request failed', app, request.method, err.name)
    return json({ error: 'The service is unavailable. Please try again.' }, 503)
  }
}
