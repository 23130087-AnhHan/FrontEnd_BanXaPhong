import { accountFilter, accountRequest, currentUserId } from './accountApi'
import type { OrderItem, OrderRecord, RefundInfo, ReturnOrderItem } from '../../shared/checkout.ts'
export type { OrderItem, OrderRecord, RefundInfo, ReturnOrderItem } from '../../shared/checkout.ts'
import { fetchProductsWithImages } from './productApi'
import type { ProductVariantData, ReviewData } from './productApi'
import { variantUnit } from '../../shared/cartVariants.ts'

export interface AccountOrderProduct {
  id: string
  productId: string
  variantId: string
  weightGrams?: number
  name: string
  image: string
  weight: string
  quantity: number
  unitPrice: number
  price: string
  total: string
  review?: ReviewData
}

export interface AccountOrder extends OrderRecord {
  date: string
  quantity: number
  total: string
  update: string
  isReviewed?: boolean
  products: AccountOrderProduct[]
}


export const orderStatusLabels = { pending: 'Chờ xác nhận', confirmed: 'Đã xác nhận', shipping: 'Đang giao', delivered: 'Đã giao', returned: 'Đã trả hàng', cancelled: 'Đã hủy' }
export const formatMoney = (amount: number) => amount.toLocaleString('vi-VN') + ' đ'
export const paymentStatusLabels: Record<string, string> = { unpaid: 'Chưa thanh toán', pending: 'Chờ thanh toán', paid: 'Đã thanh toán', failed: 'Thanh toán chưa thành công' }

export const cancelReasons = [
  { id: 'change-products', label: 'Tôi muốn thay đổi sản phẩm hoặc số lượng' },
  { id: 'change-address', label: 'Tôi muốn thay đổi địa chỉ nhận hàng' },
  { id: 'change-payment', label: 'Tôi muốn thay đổi phương thức thanh toán' },
  { id: 'duplicate-order', label: 'Tôi đã đặt trùng đơn hàng' },
  { id: 'no-longer-needed', label: 'Tôi không còn nhu cầu mua' },
  { id: 'other', label: 'Lý do khác' },
]

export const returnReasons = [
  { id: 'damaged', label: 'Sản phẩm bị hư hỏng khi nhận hàng' },
  { id: 'wrong', label: 'Giao sai sản phẩm' },
  { id: 'expired', label: 'Sản phẩm có dấu hiệu bất thường' },
  { id: 'other', label: 'Lý do khác' },
]

export const refundBanks = [
  { id: 'vcb', label: 'Vietcombank' },
  { id: 'tcb', label: 'Techcombank' }
]

export interface ReturnOrderInput {
  items: { orderItemId: string; quantity: number; name?: string }[]
  reasonId: string
  description: string
  bank: string
  accountNumber: string
  accountHolder: string
}

export interface CancelOrderInput {
  reasonId: string
  note: string
}

export function canCancelOrder(status: OrderRecord['status']) {
  return status === 'pending' || status === 'confirmed'
}

export async function cancelOrder(id: string, input: CancelOrderInput): Promise<OrderRecord> {
  const userId = currentUserId()
  const reason = cancelReasons.find((reason) => reason.id === input.reasonId)
  const note = input.note.trim()
  if (!reason) throw new Error('Vui lòng chọn lý do huỷ đơn.')
  if (note.length > 500) throw new Error('Ghi chú không được quá 500 ký tự.')
  if (reason.id === 'other' && !note) throw new Error('Vui lòng nhập ghi chú cho lý do khác.')

  const orderPath = '/orders/' + encodeURIComponent(id)
  const order = await accountRequest<OrderRecord>(orderPath)
  if (order.userId !== userId || order.checkoutStatus === 'creating') 
    throw new Error('Không tìm thấy đơn hàng')
  if (currentUserId() !== userId) 
    throw new Error('Tài khoản đã thay đổi')
  if (order.status === 'cancelled') 
    return order
  if (!canCancelOrder(order.status)) throw new Error('Đơn hàng đã chuyển trạng thái và không thể huỷ.')

  const cancelledAt = new Date().toISOString()
  const cancelledOrder = await accountRequest<OrderRecord>(orderPath, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'cancelled', cancelReason: reason.label, cancelNote: note || null, cancelledAt, updatedAt: cancelledAt }),
  })
  if (currentUserId() !== userId) throw new Error('Tài khoản đã thay đổi. Vui lòng tải lại đơn hàng.')
  return cancelledOrder
}

async function addOrderProducts(orders: OrderRecord[]): Promise<AccountOrder[]> {
  if (orders.length === 0) return []
  const orderIds = orders.map((order) => order.id)
  const [items, products, variants, reviews] = await Promise.all([
    accountRequest<OrderItem[]>('/orderItems' + accountFilter('orderId', orderIds)),
    fetchProductsWithImages(),
    accountRequest<ProductVariantData[]>('/productVariants'),
    accountRequest<ReviewData[]>('/reviews' + accountFilter('orderId', orderIds)),
  ])
  return orders.map((order) => {
    const orderItems = items.filter((item) => item.orderId === order.id)
    const orderProducts: AccountOrderProduct[] = orderItems.map((item) => {
      const product = products.find((product) => String(product.id) === item.productId)
      const variant = variants.find((variant) => variant.id === item.variantId)
      const review = reviews.find((review) => {
        if (review.userId !== order.userId || review.orderId !== order.id || review.productId !== item.productId) return false
        if (review.orderItemId) return review.orderItemId === item.id
        return true
      })
      return { id: item.id, productId: item.productId, variantId: item.variantId, weightGrams: variant?.weightGrams, name: product?.name ?? 'Sản phẩm không còn trong danh mục', image: product?.image ?? '', weight: variant ? variantUnit(variant) : '', quantity: item.quantity, unitPrice: item.unitPrice, price: formatMoney(item.unitPrice), total: formatMoney(item.unitPrice * item.quantity), review }
    })
    return {
      ...order,
      date: new Date(order.createdAt).toLocaleDateString('vi-VN'),
      quantity: orderItems.reduce((sum, item) => sum + item.quantity, 0),
      total: formatMoney(order.totalAmount),
      update:
        order.status === 'cancelled' && order.cancelReason
          ? 'Đã huỷ: ' + order.cancelReason
          : order.status === 'returned' && order.returnReason
            ? 'Đã trả hàng: ' + order.returnReason
            : orderStatusLabels[order.status],
      isReviewed: orderProducts.length > 0 && orderProducts.every((product) => Boolean(product.review)),
      products: orderProducts,
    }
  })
}

export async function getOrders(): Promise<AccountOrder[]> {
  const userId = currentUserId()
  const orders = await accountRequest<OrderRecord[]>('/orders' + accountFilter('userId', userId))
  const owned = orders.filter((order) => order.userId === userId && order.checkoutStatus !== 'creating').sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
  const result = await addOrderProducts(owned)
  if (currentUserId() !== userId) throw new Error('Tài khoản đã thay đổi. Vui lòng tải lại đơn hàng.')
  return result
}

export async function getOrder(id: string): Promise<AccountOrder> {
  const userId = currentUserId()
  const order = await accountRequest<OrderRecord>('/orders/' + encodeURIComponent(id))
  if (order.userId !== userId || currentUserId() !== userId || order.checkoutStatus === 'creating') throw new Error('Không tìm thấy đơn hàng đã hoàn tất của bạn.')
  const [result] = await addOrderProducts([order])
  if (currentUserId() !== userId) throw new Error('Tài khoản đã thay đổi. Vui lòng tải lại đơn hàng.')
  return result
}

export async function markOrderReturned(id: string, input: ReturnOrderInput): Promise<OrderRecord> {
  const userId = currentUserId()
  const reason = returnReasons.find((item) => item.id === input.reasonId)
  const bankInfo = refundBanks.find((item) => item.id === input.bank)
  const description = input.description.trim()
  const accountNumber = input.accountNumber.trim()
  const accountHolder = input.accountHolder.trim()

  if (!input.items.length) throw new Error('Chọn ít nhất một sản phẩm')
  if (!reason) throw new Error('Chọn lý do trả hàng.')
  if (!description) throw new Error('Nhập mô tả')
  if (!bankInfo || !accountNumber || !accountHolder) {
    throw new Error('Điền đầy đủ thông tin')
  }

  const orderPath = '/orders/' + encodeURIComponent(id)
  const order = await accountRequest<OrderRecord>(orderPath)
  if (order.userId !== userId || order.checkoutStatus === 'creating') {
    throw new Error('Không tìm thấy đơn hàng đã hoàn tất của bạn.')
  }
  if (currentUserId() !== userId) throw new Error('Tài khoản đã thay đổi. Vui lòng thử lại.')
  if (order.status !== 'delivered' && order.status !== 'returned') {
    throw new Error('Chỉ có thể gửi yêu cầu trả hàng cho đơn đã giao.')
  }
  if (order.status === 'returned') return order

  const orderItems = await accountRequest<OrderItem[]>('/orderItems' + accountFilter('orderId', order.id))
  const returnItems: ReturnOrderItem[] = input.items.map((selected) => {
    const orderedItem = orderItems.find((item) => item.id === selected.orderItemId && item.orderId === order.id)
    if (!orderedItem) throw new Error('Sản phẩm chọn trả không thuộc đơn hàng này.')
    return {
      orderItemId: orderedItem.id,
      productId: orderedItem.productId,
      variantId: orderedItem.variantId,
      name: selected.name ?? '',
      unitPrice: orderedItem.unitPrice,
      quantity: selected.quantity,
    }
  })

  const refundAmount = returnItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
  const refundInfo: RefundInfo = {
    method: 'bank_transfer',
    bank: bankInfo.id,
    bankName: bankInfo.label,
    accountNumber,
    accountHolder,
  }
  const returnedAt = new Date().toISOString()
  const returnData = {
    status: 'returned' as const,
    returnItems,
    returnReasonId: reason.id,
    returnReason: reason.label,
    returnDescription: description,
    refundAmount,
    refundInfo,
    returnedAt,
    updatedAt: returnedAt,
  }

  const returnAll = orderItems.every((item) =>
    returnItems.some((selected) => selected.orderItemId === item.id && selected.quantity >= item.quantity),
  )

  if (returnAll) {
    const updatedOrder = await accountRequest<OrderRecord>(orderPath, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(returnData),
    })
    if (currentUserId() !== userId) throw new Error('Tài khoản đã thay đổi. Vui lòng tải lại đơn hàng.')
    return updatedOrder
  }

  const { id: _ignoredOrderId, ...orderRest } = order
  const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 250))
  const returnedOrder = await accountRequest<OrderRecord>('/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...orderRest,
      ...returnData,
      subtotal: refundAmount,
      shippingFee: 0,
      discount: 0,
      shippingDiscount: 0,
      vouchers: [],
      totalAmount: refundAmount,
      createdAt: returnedAt,
    }),
  })
  await pause()

  for (const item of returnItems) {
    const orderedItem = orderItems.find((o) => o.id === item.orderItemId)!
    if (item.quantity >= orderedItem.quantity) {
      await accountRequest('/orderItems/' + encodeURIComponent(item.orderItemId), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: returnedOrder.id }),
      })
      await pause()
    } else {
      await accountRequest('/orderItems/' + encodeURIComponent(item.orderItemId), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quantity: orderedItem.quantity - item.quantity }),
      })
      await pause()
      await accountRequest('/orderItems', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: returnedOrder.id,
          productId: item.productId,
          variantId: item.variantId,
          unitPrice: item.unitPrice,
          quantity: item.quantity,
        }),
      })
      await pause()
    }
  }

  await accountRequest<OrderRecord>(orderPath, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      subtotal: Math.max(0, order.subtotal - refundAmount),
      totalAmount: Math.max(0, order.totalAmount - refundAmount),
      updatedAt: returnedAt,
    }),
  })
  if (currentUserId() !== userId) throw new Error('Tài khoản đã thay đổi. Vui lòng tải lại đơn hàng.')
  return returnedOrder
}

export interface TrackingEvent {
  id: string
  orderId: string
  status: OrderRecord['status']
  title: string
  description: string
  location: string | null
  createdAt: string
}

export async function getOrderTrackingEvents(orderId: string): Promise<TrackingEvent[]> {
  const events = await accountRequest<TrackingEvent[]>('/trackingEvents' + accountFilter('orderId', orderId))
  return events
    .filter((event) => event.orderId === orderId)
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
}
