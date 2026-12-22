import crypto from 'node:crypto'
import test from 'node:test'
import assert from 'node:assert/strict'
import {CameraPool, cameraPool} from './cameras.js'
import {shuffle} from './shuffle.js'
import {Game, practice} from './game.js'

const sources = ['F1cam', 'V1cam', 'V3cam', 'Hong Kong', 'Helsinki, Finland', 'Ruapehu, New Zealand']

const jpeg = value => new Response(Uint8Array.of(255,216,255,value,255,217), {
  headers: {'content-type':'image/jpeg'}
})

test('a stalled feed never blocks a shuffle, and repeated refreshes share one poll', async () => {
  const pool = new CameraPool()
  let release, requests = 0
  const waiting = new Promise(resolve => { release = resolve })
  const request = async () => { requests++; await waiting; return jpeg(1) }
  const pending = pool.refresh(request)
  await pool.refresh(request)
  assert.equal(requests, sources.length)
  const {deck, source} = shuffle(pool.current())
  assert.deepEqual(source, {cameras:[], fingerprint:null})
  assert.equal(deck.length, 52)
  assert.equal(new Set(deck).size, 52)
  release()
  await pending
  assert.equal(pool.current().length, sources.length)
})

test('only changed snapshots renew the cache, and one bad source cannot block another', async () => {
  const pool = new CameraPool()
  let time = 0
  const now = () => time
  const request = async url => {
    if (url.includes('V1cam')) throw new Error('offline')
    if (!url.includes('F1cam')) return new Response('not an image')
    return jpeg(1)
  }
  await pool.refresh(request, now)
  const first = shuffle(pool.current(time)).source
  assert.deepEqual(first.cameras, ['F1cam'])
  time = 19 * 60_000
  await pool.refresh(request, now)
  assert.deepEqual(shuffle(pool.current(time)).source, first)
  time = 21 * 60_000
  await pool.refresh(request, now)
  assert.deepEqual(pool.current(time), [])
  time += 120_000
  await pool.refresh(async url => url.includes('F1cam') ? jpeg(2) : request(url), now)
  const changed = shuffle(pool.current(time)).source
  assert.deepEqual(changed.cameras, ['F1cam'])
  assert.notEqual(changed.fingerprint, first.fingerprint)
})

test('stale, oversized and truncated JPEG responses are ignored', async () => {
  const pool = new CameraPool()
  await pool.refresh(async url => {
    if (!url.includes('usgs.gov')) return new Response('unavailable', {status:503})
    const response = jpeg(1)
    if (url.includes('F1cam')) response.headers.set('last-modified', new Date(0).toUTCString())
    if (url.includes('V1cam')) response.headers.set('content-length', '5000000')
    if (url.includes('V3cam')) return new Response('bad', {headers:response.headers})
    return response
  })
  assert.deepEqual(pool.current(), [])
})

test('international sources can mix without Hawaii, even when responses arrive out of order', async () => {
  const pool = new CameraPool()
  let finishHK
  const pending = pool.refresh(async (url, options) => {
    const host = new URL(url).hostname
    if (host === 'www.hko.gov.hk') return new Promise(resolve => { finishHK = resolve })
    if (host === 'weathercam.digitraffic.fi') {
      assert.ok(options.headers['Digitraffic-User'])
      return jpeg(5)
    }
    const response = jpeg(6)
    // Only GeoNet may send JPEG bytes under this MIME type.
    response.headers.set('content-type', 'application/octet-stream')
    return response
  })
  finishHK(jpeg(4))
  await pending
  const frames = pool.current()
  const {source} = shuffle(frames)
  assert.deepEqual(source.cameras, sources.slice(3))
  for (const frame of frames) {
    const reduced = frames.filter(f => f !== frame)
    assert.notEqual(shuffle(reduced).source.fingerprint, source.fingerprint)
  }
})

test('an early wakeup waits only for the outstanding millisecond, then polls once', async () => {
  const pool = new CameraPool()
  let time = 47_000, requests = 0
  const poll = () => pool.refresh(async () => { requests++; return jpeg(1) }, () => time)
  await poll()
  time += 119_999
  await poll()
  assert.equal(requests, sources.length)
  assert.equal(pool.pollDelay(time), 1)
  time++
  await poll()
  assert.equal(requests, 2 * sources.length)
  assert.equal(pool.pollDelay(time), 120_000)
})

test('without Date, Last-Modified already includes cache age', async () => {
  const received = Date.parse('Tue, 22 Dec 2026 10:15:00 GMT')
  const pool = new CameraPool()
  await pool.refresh(async () => {
    const response = jpeg(1)
    response.headers.set('last-modified', 'Tue, 22 Dec 2026 10:00:00 GMT')
    response.headers.set('age', '600')
    return response
  }, () => received)
  assert.equal(pool.current(received + 299_999).length, sources.length)
  assert.deepEqual(pool.current(received + 300_000), [])
})

test('Age still limits freshness without Last-Modified', async () => {
  const pool = new CameraPool()
  await pool.refresh(async () => {
    const response = jpeg(1)
    response.headers.set('age', '1200')
    return response
  })
  assert.deepEqual(pool.current(), [])
})

test('the waiting table serializes a null shuffle source before the first hand', () => {
  const g = new Game()
  assert.equal(JSON.parse(JSON.stringify(g.view(0))).shuffleSource, null)
})

test('cache age counts toward the 20-minute cutoff', async () => {
  const pool = new CameraPool()
  await pool.refresh(async () => {
    const response = jpeg(1)
    response.headers.set('date', 'Tue, 22 Dec 2026 10:05:00 GMT')
    response.headers.set('last-modified', 'Tue, 22 Dec 2026 10:00:00 GMT')
    response.headers.set('age', '900')
    return response
  })
  assert.deepEqual(pool.current(), [])
})

test('both games deal all 52 unique cards and expose only camera metadata for the shuffle', async () => {
  await cameraPool.refresh(async () => jpeg(2))
  for (const plo of [false, true]) {
    const game = practice('Hero', 2000, plo)
    const all = [...game.deck, ...game.active.flatMap(p => p.cards), ...game.board, ...game.second]
    assert.equal(all.length, 52)
    assert.equal(new Set(all).size, 52)
    assert.ok(all.every(c => /^[2-9TJQKA][shcd]$/.test(c)))
    const view = game.view(0)
    assert.deepEqual(Object.keys(view.shuffleSource).sort(), ['cameras','fingerprint'])
    assert.deepEqual(view.shuffleSource.cameras, sources)
    assert.match(view.shuffleSource.fingerprint, /^[a-f0-9]{16}$/)
    assert.deepEqual(view.shuffleSource, game.view(2).shuffleSource)
    assert.equal(view.deck, undefined)
    assert.deepEqual(view.players[2].cards, Array(plo ? 4 : 2).fill(null))
  }
})

test('Fisher–Yates can reject 64 bytes in a row and finish all 51 swaps', t => {
  const original = [...'23456789TJQKA'].flatMap(rank => [...'shcd'].map(suit => rank + suit))
  let consumed = 0, finalized = false
  const cipher = t.mock.method(crypto, 'createCipheriv', algorithm => {
    assert.equal(algorithm, 'aes-256-ctr')
    return {
      update(input) {
        assert.deepEqual(input, Buffer.alloc(input.length))
        // With 52 choices, 207 is accepted and 208..255 must be rejected.
        return Buffer.from(Array.from(input, () => {
          const position = consumed++
          if (position < 64) return position % 2 ? 255 : 208
          return position === 64 ? 207 : 0
        }))
      },
      final() { finalized = true }
    }
  })
  const {deck} = shuffle([])
  // 207 % 52 leaves the last card fixed. Every later draw swaps with slot 0.
  assert.deepEqual(deck, [...original.slice(1, 51), original[0], original[51]])
  assert.ok(consumed >= 64 + 51)
  assert.equal(cipher.mock.callCount(), 1)
  assert.equal(finalized, true)
})

test('real AES stream depends on camera data and fresh server randomness independently', t => {
  let secretByte = 1
  const rng = t.mock.method(crypto, 'randomBytes', n => Buffer.alloc(n, n === 32 ? secretByte : 0))
  const frames = [{id:'Hong Kong', hash:'ab'.repeat(32)}]
  const first = shuffle(frames)
  assert.deepEqual(shuffle(frames), first)
  const differentFrame = shuffle([{...frames[0], hash:'cd'.repeat(32)}])
  assert.notDeepEqual(differentFrame.deck, first.deck)
  secretByte++
  const next = shuffle(frames)
  assert.deepEqual(next.source, first.source)
  assert.notDeepEqual(next.deck, first.deck)
  const offline = shuffle([])
  secretByte++
  assert.notDeepEqual(shuffle([]).deck, offline.deck)
  assert.deepEqual(rng.mock.calls.map(call => call.arguments[0]), Array(6).fill([32,16]).flat())
})

test('server randomness failure stops the deal even with camera data', t => {
  t.mock.method(crypto, 'randomBytes', () => { throw new Error('no entropy') })
  assert.throws(() => shuffle([{id:'Hong Kong', hash:'ab'.repeat(32)}]), /no entropy/)
})
