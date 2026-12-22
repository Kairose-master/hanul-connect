import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MobileSyncServer } from '../src/pairing/server.ts'
import { decryptAesGcmCombined, encryptAesGcmCombined, generateAes256KeyBase64Url } from '../src/pairing/crypto.ts'

test('encrypted payloads open only with the right key', () => {
  const key = generateAes256KeyBase64Url()
  const sealed = encryptAesGcmCombined('한울', key)
  assert.equal(decryptAesGcmCombined(sealed, key), '한울')
  assert.throws(() => decryptAesGcmCombined(sealed, generateAes256KeyBase64Url()))
})

test('a pairing code works once and unpaired devices are refused', async () => {
  const server = new MobileSyncServer({ defaultPort: 0, hostName: 'test' })
  await server.start()
  try {
    const state = server.getState()
    assert.ok(state.pairUri?.startsWith('botark://pair?'))
    const token = new URL(state.pairUri!).searchParams.get('token')
    const base = `http://127.0.0.1:${state.port}`
    const pair = (): Promise<Response> => fetch(`${base}/api/mobile/v1/pair`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pairToken: token, deviceName: 'phone' })
    })
    assert.equal((await fetch(`${base}/api/mobile/v1/snapshot`)).status, 401)
    assert.equal((await pair()).status, 200)
    assert.notEqual((await pair()).status, 200)
  } finally {
    await server.stop()
  }
})
