import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import net from 'node:net'
import { spawn } from 'node:child_process'
import { startStubs } from '../tools/stubs.js'

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = http.createServer()
    srv.on('error', reject)
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address()
      const port = typeof addr === 'object' && addr ? addr.port : null
      srv.close((err) => {
        if (err) reject(err)
        else if (!port) reject(new Error('Gagal mendapatkan port bebas'))
        else resolve(port)
      })
    })
  })
}

function tryConnect(port, host) {
  return new Promise((resolve) => {
    const sock = net.connect({ port, host })
    let settled = false
    const finish = (ok) => {
      if (settled) return
      settled = true
      sock.destroy()
      resolve(ok)
    }
    sock.once('connect', () => finish(true))
    sock.once('error', () => finish(false))
    sock.setTimeout(250, () => finish(false))
  })
}

function waitForPort(port, timeoutMs = 10000) {
  const start = Date.now()
  return new Promise((resolve, reject) => {
    const check = async () => {
      if (await tryConnect(port, '127.0.0.1')) return resolve()
      if (await tryConnect(port, 'localhost')) return resolve()
      if (await tryConnect(port, '::1')) return resolve()

      if (Date.now() - start >= timeoutMs) {
        reject(new Error(`Port ${port} tidak terbuka dalam ${timeoutMs}ms`))
      } else {
        setTimeout(check, 50)
      }
    }
    check()
  })
}

async function waitForGateway(baseUrl, getExitError, timeoutMs = 10000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    const exitErr = getExitError()
    if (exitErr) throw new Error(`Proses gateway berhenti: ${exitErr}`)
    try {
      const res = await fetch(`${baseUrl}/auth/me`)
      if (res.status === 401 || res.status === 200) return
    } catch {
      // belum siap, tunggu sebentar
    }
    await new Promise((r) => setTimeout(r, 100))
  }
  throw new Error('Gateway tidak merespons tepat waktu')
}

async function loginAs(gatewayUrl, username, password) {
  const res = await fetch(`${gatewayUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  })
  const text = await res.text()
  assert.equal(res.status, 200, `Login ${username} gagal (${res.status}): ${text}`)
  const { data } = JSON.parse(text)
  return { Authorization: `Bearer ${data.token}` }
}

async function startTestStack(t, extraEnv = {}) {
  const productPort = await getFreePort()
  const reviewPort = await getFreePort()
  const orderPort = await getFreePort()
  const gatewayPort = await getFreePort()

  const stubs = startStubs({ productPort, reviewPort, orderPort })
  t.after(() => stubs.stop())

  await Promise.all([
    waitForPort(productPort),
    waitForPort(reviewPort),
  ])

  const gatewayUrl = `http://127.0.0.1:${gatewayPort}`
  let stderrBuf = ''
  let exitError = null

  const child = spawn(process.execPath, ['index.js'], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      PORT: String(gatewayPort),
      JWT_SECRET:
        process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 32
          ? process.env.JWT_SECRET
          : 'rahasia-super-aman-untuk-uji-integrasi-32-karakter',
      PRODUCT_URL: `http://127.0.0.1:${productPort}`,
      REVIEW_URL: `http://127.0.0.1:${reviewPort}`,
      ORDER_URL: `http://127.0.0.1:${orderPort}`,
      STALE_MAX_MS: '60000',
      UPSTREAM_TIMEOUT_MS: '400',
      UPSTREAM_RETRIES: '1',
      RETRY_BASE_MS: '20',
      RETRY_CAP_MS: '50',
      REQUEST_BUDGET_MS: '1000',
      BREAKER_THRESHOLD: '2',
      BREAKER_RESET_MS: '400',
      ...extraEnv,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  child.stderr.on('data', (chunk) => {
    stderrBuf += chunk.toString()
  })

  child.on('exit', (code) => {
    if (code !== 0 && code !== null) {
      exitError = `exit code ${code} - ${stderrBuf.trim()}`
    }
  })

  t.after(() => {
    child.kill()
  })

  await waitForGateway(gatewayUrl, () => exitError)
  return { gatewayUrl, stubs }
}

test('skenario /catalog normal dan stale fallback saat stub mati', async (t) => {
  const { gatewayUrl, stubs } = await startTestStack(t)
  const budiHeaders = await loginAs(gatewayUrl, 'budi', 'rahasia123')

  // 1. Katalog normal: stale false, degraded kosong
  const okRes = await fetch(`${gatewayUrl}/catalog`, { headers: budiHeaders })
  const okText = await okRes.text()
  assert.equal(okRes.status, 200, `Expected 200, got ${okRes.status}: ${okText}`)
  assert.equal(okRes.headers.get('x-cache'), null)
  const okBody = JSON.parse(okText)
  assert.equal(okBody.meta.stale, false)
  assert.deepEqual(okBody.meta.degraded, [])
  assert.ok(okBody.data.length > 0)

  // 2. Matikan stub -> /catalog tetap 200 dengan X-Cache: stale & degraded review-service
  await stubs.stop()
  const staleRes = await fetch(`${gatewayUrl}/catalog`, { headers: budiHeaders })
  const staleText = await staleRes.text()
  assert.equal(staleRes.status, 200, `Expected 200 stale, got ${staleRes.status}: ${staleText}`)
  assert.equal(staleRes.headers.get('x-cache'), 'stale')
  const staleBody = JSON.parse(staleText)
  assert.equal(staleBody.meta.stale, true)
  assert.ok(staleBody.meta.degraded.includes('review-service'))
})

test('skenario RBAC 403 dan transisi circuit breaker ke open lalu pemulihan', async (t) => {
  const { gatewayUrl, stubs } = await startTestStack(t, {
    STALE_MAX_MS: '0',
    BREAKER_THRESHOLD: '2',
    BREAKER_RESET_MS: '250',
  })

  const budiHeaders = await loginAs(gatewayUrl, 'budi', 'rahasia123')
  const adminHeaders = await loginAs(gatewayUrl, 'admin', 'rahasia123')

  // Budi tidak boleh mengakses order milik user 2
  const forbiddenOrder = await fetch(`${gatewayUrl}/orders/user/2`, { headers: budiHeaders })
  assert.equal(forbiddenOrder.status, 403)

  // Budi tidak boleh mengakses /health/circuits (khusus admin)
  const forbiddenHealth = await fetch(`${gatewayUrl}/health/circuits`, { headers: budiHeaders })
  assert.equal(forbiddenHealth.status, 403)

  // Matikan stub lalu panggil /catalog dua kali agar breaker terbuka (threshold = 2)
  await stubs.stop()
  await fetch(`${gatewayUrl}/catalog`, { headers: budiHeaders })
  await fetch(`${gatewayUrl}/catalog`, { headers: budiHeaders })

  const circuitsOpenRes = await fetch(`${gatewayUrl}/health/circuits`, { headers: adminHeaders })
  assert.equal(circuitsOpenRes.status, 200)
  const circuitsOpen = await circuitsOpenRes.json()
  const productBreakerOpen = circuitsOpen.data.find((b) => b.name === 'product-service')
  assert.equal(productBreakerOpen?.state, 'open')

  // Tunggu melewati BREAKER_RESET_MS agar jendela open berakhir
  await new Promise((r) => setTimeout(r, 300))

  const circuitsAfterResetRes = await fetch(`${gatewayUrl}/health/circuits`, { headers: adminHeaders })
  assert.equal(circuitsAfterResetRes.status, 200)
  const circuitsAfterReset = await circuitsAfterResetRes.json()
  const productBreakerAfterReset = circuitsAfterReset.data.find((b) => b.name === 'product-service')
  assert.ok(productBreakerAfterReset)
  assert.equal(productBreakerAfterReset.retryAfterMs, 0)
})