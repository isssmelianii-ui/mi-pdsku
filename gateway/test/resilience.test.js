import test from 'node:test'
import assert from 'node:assert/strict'
import { backoffDelay, retry, createBreaker } from '../resilience.js'
import { CircuitOpenError } from '../failures.js'

test('backoffDelay menghormati batas 0 hingga ceiling (baseMs * 2^attempt, capMs)', () => {
  assert.equal(backoffDelay(0, { baseMs: 100, capMs: 1000 }, () => 0), 0)
  assert.equal(backoffDelay(0, { baseMs: 100, capMs: 1000 }, () => 0.999), 99)
  assert.equal(backoffDelay(5, { baseMs: 100, capMs: 350 }, () => 0.999), 349)
})

test('retry berhenti saat budgetMs habis dan menghormati retryAfterMs', async () => {
  let nowMs = 1_000
  const waits = []
  let attempts = 0

  await assert.rejects(
    () =>
      retry(
        async () => {
          attempts += 1
          const err = new Error('rate limited')
          err.retryAfterMs = 250
          throw err
        },
        {
          retries: 4,
          baseMs: 50,
          capMs: 500,
          budgetMs: 300,
          random: () => 0.2, // backoffDelay -> 10ms, kalah dari retryAfterMs (250ms)
          now: () => nowMs,
          wait: async (ms) => {
            waits.push(ms)
            nowMs += ms
          },
        },
      ),
  )

  // Percobaan 0 gagal -> tunggu 250ms (nowMs = 1250, sisa budget = 50ms).
  // Percobaan 1 gagal -> butuh tunggu 250ms, tapi sisa budget (50ms) tidak cukup -> berhenti.
  assert.equal(attempts, 2)
  assert.deepEqual(waits, [250])
})

test('createBreaker transisi closed -> open -> half-open -> closed dan mengabaikan non-failure', async () => {
  let nowMs = 10_000
  const breaker = createBreaker({
    name: 'product-service',
    failureThreshold: 2,
    resetMs: 5_000,
    isFailure: (err) => err.status !== 404,
    now: () => nowMs,
  })

  // Error 404 bukan kegagalan service -> tetap closed
  for (let i = 0; i < 3; i += 1) {
    await assert.rejects(() =>
      breaker.execute(async () => {
        const err = new Error('not found')
        err.status = 404
        throw err
      }),
    )
  }
  assert.equal(breaker.snapshot().state, 'closed')
  assert.equal(breaker.snapshot().failures, 0)

  // 2 kegagalan berturut-turut -> open
  for (let i = 0; i < 2; i += 1) {
    await assert.rejects(() =>
      breaker.execute(async () => {
        throw new Error('upstream down')
      }),
    )
  }
  assert.equal(breaker.snapshot().state, 'open')

  // Saat open sebelum resetMs habis -> ditolak dengan CircuitOpenError
  await assert.rejects(
    () => breaker.execute(async () => 'should not run'),
    (err) => err instanceof CircuitOpenError,
  )

  // Lewati resetMs -> half-open, lalu request sukses mengembalikan ke closed
  nowMs += 5_000
  const res = await breaker.execute(async () => 'recovered')
  assert.equal(res, 'recovered')
  assert.equal(breaker.snapshot().state, 'closed')
  assert.equal(breaker.snapshot().failures, 0)
})