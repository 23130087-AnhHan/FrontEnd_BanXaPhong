import { createServer } from 'node:http'
import type { IncomingMessage } from 'node:http'
import { config } from './config.ts'
import { json } from './app.ts'

const resources = new Set([
  'users', 'addresses', 'categories', 'brands', 'products', 'productImages', 'productVariants',
  'cartItems', 'wishlists', 'reviews', 'vouchers', 'orders', 'orderItems', 'trackingEvents',
  'returnRequests', 'returnItems', 'contactMessages', 'userVouchers',
])
const paymentRoutes: Record<string, string> = {
  '/api/payments/health': 'GET',
  '/api/payments/vnpay/ipn': 'GET',
  '/api/payments/vnpay/status': 'GET',
  '/api/payments/vnpay/checkout': 'GET',
  '/api/payments/vnpay/start': 'POST',
  '/api/payments/vnpay/create': 'POST',
  '/api/payments/vnpay/verify-return': 'POST',
  '/api/payments/vnpay/finalize': 'POST',
}

async function readJsonBody(request: IncomingMessage) {
  if (!['POST', 'PUT', 'PATCH'].includes(request.method || '')) return undefined
  if (!request.headers['content-type']?.startsWith('application/json')) throw new Error('Yêu cầu phải có định dạng JSON.')
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    size += buffer.length
    if (size > 262144) throw new Error('Dữ liệu gửi lên quá lớn.')
    chunks.push(buffer)
  }
  const body = Buffer.concat(chunks).toString('utf8')
  JSON.parse(body)
  return body
}

export function createGatewayServer(targets = {
  data: config.apiUrl,
  payment: 'http://127.0.0.1:' + config.port,
  ipn: 'http://127.0.0.1:' + config.ipnPort,
}) {
  const origins = new Set([new URL(config.frontendUrl).origin, 'http://localhost:5173'])
  return createServer(async (request, response) => {
    const origin = request.headers.origin
    if (origin && !origins.has(origin)) return json(response, { message: 'Nguồn yêu cầu không được phép.' }, 403)
    if (origin) {
      response.setHeader('Access-Control-Allow-Origin', origin)
      response.setHeader('Vary', 'Origin')
    }
    if (request.method === 'OPTIONS') {
      response.writeHead(204, {
        'Access-Control-Allow-Methods': 'GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, ngrok-skip-browser-warning',
      })
      return response.end()
    }

    try {
      const url = new URL(request.url || '/', 'http://localhost')
      if (request.method === 'GET' && url.pathname === '/api/health') {
        const [data, payment] = await Promise.all([
          fetch(targets.data + '/products', { method: 'HEAD', signal: AbortSignal.timeout(3000) }).then((result) => result.ok).catch(() => false),
          fetch(targets.payment + '/api/payments/health', { signal: AbortSignal.timeout(3000) })
            .then(async (result) => result.ok && (await result.json()).ready === true).catch(() => false),
        ])
        return json(response, { data, payment }, data && payment ? 200 : 503)
      }

      let target: string
      const parts = url.pathname.split('/').slice(3)
      if (url.pathname.startsWith('/api/data/') && resources.has(parts[0]) && parts.length <= 2 && parts.every((part) => /^[\w-]+$/.test(part))) {
        if (!['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method || '')) {
          return json(response, { message: 'Phương thức không được hỗ trợ.' }, 405)
        }
        target = targets.data + '/' + parts.join('/') + url.search
      } else if (paymentRoutes[url.pathname]) {
        if (request.method !== paymentRoutes[url.pathname]) return json(response, { message: 'Phương thức không được hỗ trợ.' }, 405)
        target = (url.pathname.endsWith('/ipn') ? targets.ipn : targets.payment) + url.pathname + url.search
      } else {
        return json(response, { message: 'Không tìm thấy API.' }, 404)
      }

      const body = await readJsonBody(request)
      const headers = new Headers({ Accept: 'application/json' })
      if (body !== undefined) headers.set('Content-Type', 'application/json')
      if (origin) headers.set('Origin', origin)
      const result = await fetch(target, { method: request.method, headers, body, redirect: 'manual', signal: AbortSignal.timeout(15000) })
      const data = Buffer.from(await result.arrayBuffer())
      response.writeHead(result.status, {
        'Content-Type': result.headers.get('content-type') || 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      })
      response.end(data)
    } catch (error) {
      if (error instanceof SyntaxError) return json(response, { message: 'Dữ liệu JSON không hợp lệ.' }, 400)
      if (error instanceof TypeError || (error instanceof DOMException && ['TimeoutError', 'AbortError'].includes(error.name))) {
        return json(response, { message: 'Chưa kết nối được dịch vụ trên máy chủ. Vui lòng thử lại sau.' }, 503)
      }
      json(response, { message: error instanceof Error ? error.message : 'Chưa xử lý được yêu cầu.' }, 400)
    }
  })
}
