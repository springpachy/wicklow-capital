import crypto from 'node:crypto'
import {cameraPool} from './cameras.js'

const zeros = Buffer.alloc(32)

function shuffleCards(deck, cameraDigest) {
  // The camera input is public. Key the mixer with a new private secret per deal.
  const key = crypto.createHmac('sha256', crypto.randomBytes(32))
    .update('wicklow/shuffle/v2\n')
    .update(cameraDigest)
    .digest()
  const stream = crypto.createCipheriv('aes-256-ctr', key, crypto.randomBytes(16))
  key.fill(0)

  // Encrypting zeros yields keystream bytes. Each update continues the same counter.
  let bytes = Buffer.alloc(0)
  let cursor = 0
  try {
    for (let i = deck.length - 1; i > 0; i--) {
      const n = i + 1
      const limit = 256 - (256 % n)
      // Each accepted index has exactly limit / n possible input bytes.
      let draw
      do {
        if (cursor === bytes.length) {
          bytes = stream.update(zeros)
          if (bytes.length !== zeros.length) throw new Error('Incomplete shuffle stream')
          cursor = 0
        }
        draw = bytes[cursor++]
      } while (draw >= limit)
      const j = draw % n
      ;[deck[i], deck[j]] = [deck[j], deck[i]]
    }
  } finally {
    stream.final()
  }
}

export function shuffle(frames = cameraPool.current()) {
  const deck = [...'23456789TJQKA'].flatMap(r => [...'shcd'].map(s => r + s))
  const cameraDigest = crypto.createHash('sha512')
    .update('wicklow/cameras/v1\n')
    .update(JSON.stringify(frames.map(({id, hash}) => [id, hash])))
    .digest()

  shuffleCards(deck, cameraDigest)
  return {
    deck,
    source: {
      cameras: frames.map(frame => frame.id),
      fingerprint: frames.length ? cameraDigest.toString('hex', 0, 8) : null
    }
  }
}
