import {createHash} from 'node:crypto'

// Only these fixed URLs are requested. This order also defines the hash input,
// regardless of which region responds first.
const cameras = [
  ...['F1cam', 'V1cam', 'V3cam'].map(id => ({
    id, url: 'https://hvo.wr.usgs.gov/cams/' + id + '/images/M.jpg'
  })),
  {
    id: 'Hong Kong',
    url: 'https://www.hko.gov.hk/wxinfo/aws/hko_mica/hko/latest_HKO.jpg'
  },
  {
    id: 'Helsinki, Finland',
    url: 'https://weathercam.digitraffic.fi/C0151301.jpg',
    headers: {'Digitraffic-User': 'wicklow-capital/camera-pool'}
  },
  {
    id: 'Ruapehu, New Zealand',
    url: 'https://images.geonet.org.nz/volcano/cameras/latest/m-ruapehunorth.jpg',
    // GeoNet serves its JPEG files as binary downloads.
    allowBinary: true
  }
]
const minute = 60_000
const maxAge = 20 * minute
const maxBytes = 2 * 1024 * 1024

async function snapshot(camera, request, now) {
  const response = await request(camera.url, {
    headers: camera.headers, redirect: 'error', signal: AbortSignal.timeout(6000)
  })
  const headers = response.headers
  const modified = Date.parse(headers.get('last-modified'))
  const date = Date.parse(headers.get('date'))
  const originAge = Number.isFinite(modified) ? Math.max(0, (date || now()) - modified) : 0
  const age = originAge + Math.max(0, Number(headers.get('age')) || 0) * 1000
  const type = headers.get('content-type')?.split(';')[0].trim().toLowerCase()
  const jpegType = type === 'image/jpeg' || (camera.allowBinary && type === 'application/octet-stream')
  if (response.status !== 200 || !jpegType ||
      Number(headers.get('content-length')) > maxBytes || age >= maxAge) {
    await response.body?.cancel()
    return null
  }

  // Enforce a cap even on chunked responses. Never decode or store the photos.
  const chunks = []
  let size = 0
  for await (const chunk of response.body) {
    size += chunk.length
    if (size > maxBytes) return null
    chunks.push(chunk)
  }
  const jpeg = Buffer.concat(chunks)
  if (size < 4 || jpeg.readUInt16BE(0) !== 0xffd8 || jpeg.readUInt16BE(size - 2) !== 0xffd9) return null
  return {id: camera.id, hash: createHash('sha256').update(jpeg).digest('hex'), expires: now() + maxAge - age}
}

export class CameraPool {
  #latest = new Map()
  #nextPoll = 0

  // One shared poll per server, independent of room count and hand rate.
  async refresh(request = fetch, now = Date.now) {
    if (now() < this.#nextPoll) return
    this.#nextPoll = now() + 2 * minute
    await Promise.allSettled(cameras.map(async camera => {
      const {id} = camera
      const frame = await snapshot(camera, request, now)
      // Retain the previous hash even after expiry so a frozen feed stays expired.
      if (frame && frame.hash !== this.#latest.get(id)?.hash) this.#latest.set(id, frame)
    }))
  }

  current(now = Date.now()) {
    return cameras.map(({id}) => this.#latest.get(id)).filter(frame => frame && frame.expires > now)
  }
}

export const cameraPool = new CameraPool()

export function watchCameras(sockets) {
  if (process.env.WICKLOW_CAMERAS === 'off') return
  // First connection warms the cache. Idle servers don't keep polling.
  sockets.on('connection', () => { void cameraPool.refresh() })
  const poll = setInterval(() => {
    if (sockets.clients.size) void cameraPool.refresh()
  }, 2 * minute)
  poll.unref()
  sockets.on('close', () => clearInterval(poll))
}
