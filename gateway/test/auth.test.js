import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

const gatewayRoot = fileURLToPath(new URL('..', import.meta.url))

function importAuthWithSecret(secret) {
  return spawnSync(
    process.execPath,
    ['--input-type=module', '-e', "import('./auth.js')"],
    {
      cwd: gatewayRoot,
      encoding: 'utf8',
      env: { ...process.env, JWT_SECRET: secret },
    },
  )
}

test('rejects missing and short JWT secrets', () => {
  for (const secret of ['', 'too-short']) {
    const result = importAuthWithSecret(secret)

    assert.equal(result.status, 1)
    assert.match(result.stderr, /JWT_SECRET wajib diisi dengan secret acak minimal 32 byte/)
  }
})

test('accepts a JWT secret with at least 32 bytes', () => {
  const result = importAuthWithSecret('a'.repeat(32))

  assert.equal(result.status, 0)
})
