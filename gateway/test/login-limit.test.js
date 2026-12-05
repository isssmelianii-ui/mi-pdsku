import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { test } from 'node:test'

async function listen(server) {
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  return server.address().port
}

async function close(server) {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()))
  })
}

test('limits login attempts according to LOGIN_LIMIT', async (t) => {
  let forwardedHeaders
  const productService = createServer((request, response) => {
    forwardedHeaders = request.headers
    response.writeHead(200, { 'Content-Type': 'application/json' })
    response.end(JSON.stringify({ message: 'public product list' }))
  })
  const productPort = await listen(productService)
  t.after(() => close(productService))

  const env = {
    JWT_SECRET: process.env.JWT_SECRET,
    LOGIN_LIMIT: process.env.LOGIN_LIMIT,
    PORT: process.env.PORT,
    PRODUCT_URL: process.env.PRODUCT_URL,
  }
  process.env.JWT_SECRET = 'a'.repeat(32)
  process.env.LOGIN_LIMIT = '5'
  process.env.PORT = '0'
  process.env.PRODUCT_URL = `http://127.0.0.1:${productPort}`

  const { server: gateway } = await import('../index.js')
  t.after(async () => {
    await close(gateway)
    for (const [key, value] of Object.entries(env)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  })
  await new Promise((resolve, reject) => {
    if (gateway.listening) return resolve()
    gateway.once('listening', resolve)
    gateway.once('error', reject)
  })
  const baseUrl = `http://127.0.0.1:${gateway.address().port}`

  const unauthenticatedResponse = await fetch(`${baseUrl}/auth/me`)
  assert.equal(unauthenticatedResponse.status, 401)

  const publicResponse = await fetch(`${baseUrl}/products`, {
    headers: {
      Authorization: 'Bearer invalid-token',
      'X-User-Id': '99',
      'X-User-Role': 'admin',
    },
  })
  assert.equal(publicResponse.status, 200)
  assert.equal(forwardedHeaders.authorization, undefined)
  assert.equal(forwardedHeaders['x-user-id'], undefined)
  assert.equal(forwardedHeaders['x-user-role'], undefined)

  const loginResponse = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'budi', password: 'rahasia123' }),
  })
  assert.equal(loginResponse.status, 200)
  const { data } = await loginResponse.json()
  const profileResponse = await fetch(`${baseUrl}/auth/me`, {
    headers: { Authorization: `Bearer ${data.token}` },
  })
  assert.equal(profileResponse.status, 200)
  assert.equal((await profileResponse.json()).data.id, 1)

  for (const account of [
    { username: 'siti', name: 'Siti Rahma' },
    { username: 'admin', name: 'Admin Toko' },
  ]) {
    const accountLoginResponse = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: account.username, password: 'rahasia123' }),
    })
    assert.equal(accountLoginResponse.status, 200)
    assert.equal((await accountLoginResponse.json()).data.user.name, account.name)
  }

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const failedLoginResponse = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'budi', password: 'wrong-password' }),
    })
    assert.equal(failedLoginResponse.status, 401)
  }

  const limitedResponse = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'budi', password: 'wrong-password' }),
  })
  assert.equal(limitedResponse.status, 429)
  assert.equal((await limitedResponse.json()).message, 'Terlalu banyak percobaan login, coba lagi sebentar lagi')
  assert.ok(limitedResponse.headers.get('ratelimit-policy'))
  assert.equal((await fetch(`${baseUrl}/admin`)).status, 404)
})
