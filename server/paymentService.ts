import { randomUUID } from 'node:crypto'
import { config, requireVnpayConfig } from './config.ts'
import { signedParams, verifyCallback, vnpayDate, isRetryable } from './vnpay.ts'
import { createCheckoutOrder, cleanupOrderCart, findCheckout } from '../shared/orderService.ts'
import { filterBy, CHECKOUT_SHIPPING_FEE } from '../shared/checkout.ts'
import type { CheckoutInput, CheckoutContext, OrderItem, OrderRecord, PaymentAttempt } from '../shared/checkout.ts'
import { resolveVouchers } from '../shared/voucherService.ts'

export class PaymentUnavailableError extends Error {}

export async function dbRequest<T>(path: string, options?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(config.apiUrl + path, { ...options, signal: AbortSignal.timeout(10000) })
  } catch {
    throw new PaymentUnavailableError('Chưa kết nối được dữ liệu đơn hàng. Vui lòng thử lại.')
  }
  if (!response.ok) {
    const message = 'Chưa đọc hoặc lưu được dữ liệu đơn hàng. Vui lòng thử lại.'
    throw response.status >= 500 ? new PaymentUnavailableError(message) : new Error(message)
  }
  try {
    return response.status === 204 ? undefined as T : await response.json()
  } catch {
    throw new PaymentUnavailableError('Chưa đọc được kết quả lưu đơn hàng. Vui lòng thử lại.')
  }
}

export function orderContext(userId: string): CheckoutContext {
  return { userId, request: dbRequest, checkUser: () => {} }
}

async function ownedOrder(orderId: string, userId: string) {
  if (!orderId || !userId) throw new Error('Vui lòng đăng nhập và chọn đơn hàng.')
  const order = await dbRequest<OrderRecord>('/orders/' + encodeURIComponent(orderId))
  if (order.userId !== userId || order.paymentMethod !== 'vnpay' || order.checkoutStatus !== 'complete') throw new Error('Không tìm thấy đơn VNPay của tài khoản này.')
  return order
}

export async function patchOrder(orderId: string, data: Partial<OrderRecord>) {
  return dbRequest<OrderRecord>('/orders/' + encodeURIComponent(orderId), { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
}

function matchAttempt(order: OrderRecord, params: Record<string, string>) {
  const attempt = order.vnpayAttempts?.find((attempt) => attempt.txnRef === params.vnp_TxnRef)
  if (!attempt || Number(params.vnp_Amount) !== attempt.amount * 100 || attempt.amount !== order.totalAmount) throw new Error('Mã giao dịch hoặc số tiền VNPay không khớp đơn hàng.')
  return attempt
}

async function applyVerifiedResult(order: OrderRecord, params: Record<string, string>) {
  matchAttempt(order, params)
  if (order.paymentStatus !== 'paid') {
    const paid = params.vnp_ResponseCode === '00' && params.vnp_TransactionStatus === '00'
    const failed = isRetryable(params)
    if (!paid && !failed) return order
    const attempts = (order.vnpayAttempts || []).map((attempt): PaymentAttempt => attempt.txnRef === params.vnp_TxnRef ? {
      ...attempt, status: paid ? 'paid' : 'failed', responseCode: params.vnp_ResponseCode, transactionNo: params.vnp_TransactionNo,
    } : attempt)
    const current = order.vnpayAttempts?.at(-1)?.txnRef === params.vnp_TxnRef
    order = await patchOrder(order.id, {
      vnpayAttempts: attempts,
      updatedAt: new Date().toISOString(),
      ...(paid ? { paymentStatus: 'paid', paymentTransactionNo: params.vnp_TransactionNo, paymentPaidAt: new Date().toISOString(), cartCleanupPending: true }
        : current ? { paymentStatus: 'failed' } : {}),
    })
  }
  if (order.paymentStatus === 'paid' && order.cartCleanupPending) {
    try { await finalizePayment(order.id, order.userId) } catch {}
  }
  return ownedOrder(order.id, order.userId)
}

export async function paymentStatus(orderId: string, userId: string) {
  const order = await ownedOrder(orderId, userId)
  const attempt = order.vnpayAttempts?.at(-1)
  return {
    orderId: order.id, checkoutId: order.checkoutId, paymentStatus: order.paymentStatus, cartCleanupPending: Boolean(order.cartCleanupPending),
    canRetry: order.status === 'pending' && order.paymentStatus !== 'paid' && attempt?.status === 'failed',
    canResume: order.status === 'pending' && order.paymentStatus !== 'paid' && attempt?.status === 'pending' && Date.parse(attempt.expiresAt) > Date.now(),
  }
}

export async function checkoutStatus(checkoutId: string, userId: string) {
  const order = await findCheckout(checkoutId, 'vnpay', orderContext(userId))
  if (!order || order.checkoutStatus !== 'complete') throw new Error('Chưa tìm thấy đơn VNPay đã tạo. Vui lòng quay lại trang thanh toán.')
  return paymentStatus(order.id, userId)
}

export async function verifyReturn(query: string, userId: string) {
  const params = verifyCallback(query)
  const orders = await dbRequest<OrderRecord[]>('/orders' + filterBy('userId', userId))
  const matches = orders.filter((order) => order.vnpayAttempts?.some((attempt) => attempt.txnRef === params.vnp_TxnRef))
  if (matches.length !== 1) throw new Error('Không tìm thấy giao dịch của tài khoản này.')
  const order = await applyVerifiedResult(await ownedOrder(matches[0].id, userId), params)
  const paid = params.vnp_ResponseCode === '00' && params.vnp_TransactionStatus === '00'
  const failed = isRetryable(params)
  return {
    ...await paymentStatus(order.id, userId),
    canResume: false,
    gatewayResult: paid ? 'success' : failed ? params.vnp_ResponseCode === '24' ? 'cancelled' : 'failed' : 'pending',
    canRetry: order.paymentStatus !== 'paid' && order.status !== 'cancelled' && order.vnpayAttempts?.at(-1)?.txnRef === params.vnp_TxnRef && isRetryable(params),
  }
}

export async function createPayment(orderId: string, userId: string, ipAddress: string, returnQuery?: string) {
  requireVnpayConfig()
  const order = await ownedOrder(orderId, userId)
  if (order.paymentStatus === 'paid') return { orderId: order.id, paid: true }
  if (order.status !== 'pending') throw new Error('Đơn hàng này không còn chờ thanh toán.')
  const items = await dbRequest<OrderItem[]>('/orderItems' + filterBy('orderId', order.id))
  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
  const vouchers = order.vouchers ?? []
  if (!Array.isArray(vouchers) || vouchers.length > 2 ||
      vouchers.some((voucher) => !['order', 'shipping'].includes(voucher.scope) || !voucher.claimId || !voucher.voucherId || !voucher.code || !Number.isSafeInteger(voucher.amount) || voucher.amount < 0) ||
      new Set(vouchers.map((voucher) => voucher.scope)).size !== vouchers.length) {
    throw new Error('Mã ưu đãi trong đơn hàng không hợp lệ.')
  }
  const discount = vouchers.find((voucher) => voucher.scope === 'order')?.amount ?? 0
  const shippingDiscount = vouchers.find((voucher) => voucher.scope === 'shipping')?.amount ?? 0
  const invalidItems = !items.length || items.some((item) => !Number.isInteger(item.quantity) || item.quantity < 1 || !Number.isSafeInteger(item.unitPrice) || item.unitPrice < 0)
  const invalidDiscount = order.discount !== discount || (order.shippingDiscount ?? 0) !== shippingDiscount || discount > subtotal || shippingDiscount > order.shippingFee
  const invalidTotal = subtotal !== order.subtotal || order.shippingFee !== CHECKOUT_SHIPPING_FEE || subtotal - discount + order.shippingFee - shippingDiscount !== order.totalAmount
  if (invalidItems || invalidDiscount || invalidTotal || !Number.isSafeInteger(order.totalAmount * 100) || order.totalAmount <= 0 || order.totalAmount * 100 > 999999999999) {
    throw new Error('Số tiền hoặc sản phẩm trong đơn hàng không hợp lệ.')
  }
  const attempts = order.vnpayAttempts || []
  const previous = attempts.at(-1)
  if (returnQuery) {
    const params = verifyCallback(returnQuery)
    matchAttempt(order, params)
    if (previous?.txnRef !== params.vnp_TxnRef || !isRetryable(params)) throw new Error('Giao dịch đang chờ xác nhận. Vui lòng kiểm tra kết quả trước khi thanh toán lại.')
  } else if (previous?.status === 'pending') {
    if (previous.amount !== order.totalAmount) throw new Error('Số tiền của giao dịch đang chờ không khớp đơn hàng.')
    if (Date.parse(previous.expiresAt) > Date.now()) return { orderId: order.id, paymentUrl: previous.paymentUrl }
    throw new Error('Giao dịch đã hết hạn và đang chờ đối soát. Vui lòng kiểm tra lại kết quả thanh toán.')
  }
  const checked = await resolveVouchers(vouchers.map((voucher) => voucher.claimId), subtotal, order.shippingFee, orderContext(userId), order.id)
  if (checked.some((voucher) => !vouchers.some((saved) => saved.claimId === voucher.claimId && saved.voucherId === voucher.voucherId && saved.scope === voucher.scope && saved.code === voucher.code && saved.amount === voucher.amount))) {
    throw new Error('Điều kiện mã ưu đãi đã thay đổi. Vui lòng tạo lại đơn hàng.')
  }
  const now = new Date()
  const expiresAt = new Date(now.getTime() + 15 * 60 * 1000)
  const txnRef = 'SPN' + randomUUID().replaceAll('-', '')
  const params = {
    vnp_Version: '2.1.0', vnp_Command: 'pay', vnp_TmnCode: config.tmnCode, vnp_Amount: String(order.totalAmount * 100),
    vnp_CreateDate: vnpayDate(now), vnp_ExpireDate: vnpayDate(expiresAt), vnp_CurrCode: 'VND',
    vnp_IpAddr: ipAddress.replace(/^::ffff:/, ''), vnp_Locale: 'vn', vnp_OrderInfo: 'Thanh toan don hang ' + order.id,
    vnp_OrderType: 'other', vnp_ReturnUrl: config.returnUrl, vnp_TxnRef: txnRef,
  }
  const paymentUrl = config.paymentUrl + '?' + signedParams(params)
  const attempt: PaymentAttempt = { txnRef, amount: order.totalAmount, expiresAt: expiresAt.toISOString(), paymentUrl, status: 'pending' }
  await patchOrder(order.id, { vnpayAttempts: [...attempts, attempt], paymentStatus: 'pending' })
  return { orderId: order.id, paymentUrl }
}

export async function startPayment(input: CheckoutInput, userId: string, ipAddress: string) {
  requireVnpayConfig()
  const user = await dbRequest<{ id: string }>('/users/' + encodeURIComponent(userId))
  if (user.id !== userId) throw new Error('Vui lòng đăng nhập lại.')
  const order = await createCheckoutOrder(input, 'vnpay', orderContext(userId))
  if (order.paymentStatus !== 'paid') {
    const items = await dbRequest<OrderItem[]>('/orderItems' + filterBy('orderId', order.id))
    if (items.length !== input.items.length || !input.items.every((item) => items.some((saved) => saved.cartItemId === item.id && saved.quantity === item.quantity && saved.unitPrice === item.price && saved.productId === String(item.productId) && (!item.variantId || saved.variantId === item.variantId)))) {
      throw new Error('Đơn chờ thanh toán đã có thông tin khác. Vui lòng kiểm tra đơn trong lịch sử.')
    }
    const expected = input.voucherClaimIds ?? []
    const saved = order.vouchers?.map((voucher) => voucher.claimId) ?? []
    if (!Array.isArray(expected) || expected.length !== saved.length || !expected.every((id) => saved.includes(id))) throw new Error('Mã ưu đãi khác với đơn chờ thanh toán. Vui lòng kiểm tra lại đơn hàng.')
  }
  return createPayment(order.id, userId, ipAddress)
}

export async function finalizePayment(orderId: string, userId: string) {
  const order = await ownedOrder(orderId, userId)
  if (order.paymentStatus !== 'paid') throw new Error('Đơn hàng chưa được VNPay xác nhận thanh toán.')
  const result = await cleanupOrderCart(order.id, orderContext(userId))
  await patchOrder(order.id, { cartCleanupPending: result.incomplete })
  return result
}

export async function handleIpn(query: string) {
  let params: Record<string, string>
  try { params = verifyCallback(query) }
  catch { return { RspCode: '97', Message: 'Invalid signature or parameters' } }
  try {
    const orders = await dbRequest<OrderRecord[]>('/orders' + filterBy('paymentMethod', 'vnpay'))
    const matches = orders.filter((order) => order.checkoutStatus === 'complete' && order.vnpayAttempts?.some((attempt) => attempt.txnRef === params.vnp_TxnRef))
    if (matches.length !== 1) return { RspCode: '01', Message: 'Order not found' }
    const order = matches[0]
    try { matchAttempt(order, params) }
    catch { return { RspCode: '04', Message: 'Invalid amount' } }
    const alreadyPaid = order.paymentStatus === 'paid'
    await applyVerifiedResult(order, params)
    return alreadyPaid ? { RspCode: '02', Message: 'Order already confirmed' } : { RspCode: '00', Message: 'Confirm success' }
  } catch {
    return { RspCode: '99', Message: 'Unable to save payment result' }
  }
}

let pending = Promise.resolve()
export function paymentTask<T>(run: () => Promise<T>) {
  const result = pending.then(run)
  pending = result.then(() => {}, () => {})
  return result
}
