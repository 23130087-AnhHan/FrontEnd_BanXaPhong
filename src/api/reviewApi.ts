import { accountFilter, accountRequest } from './accountApi'
import { layNguoiDungHienTai } from './authApi'
import type { OrderItem, OrderRecord } from './orderApi'
import type { ProductVariantData, ReviewData } from './productApi'

export interface EligibleReviewOrder {
  orderId: string
  orderItemId: string
  productId: string
  weightGrams?: number
}

function findMatchingReview(reviews: ReviewData[], userId: string, orderId: string, productId: string, orderItemId: string) {
  return reviews.find((review) => {
    if (review.userId !== userId || review.orderId !== orderId || review.productId !== productId) return false
    if (orderItemId && review.orderItemId) return review.orderItemId === orderItemId
    return true
  })
}

export async function getEligibleReviewOrder(productId: string): Promise<EligibleReviewOrder | null> {
  const currentUser = layNguoiDungHienTai()
  if (!currentUser || !productId) return null

  const orders = await accountRequest<OrderRecord[]>('/orders' + accountFilter('userId', currentUser.id))
  const deliveredOrders = orders
    .filter((order) => order.userId === currentUser.id && order.checkoutStatus !== 'creating' && order.status === 'delivered')
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))

  if (deliveredOrders.length === 0 || layNguoiDungHienTai()?.id !== currentUser.id) return null

  const deliveredOrderIds = deliveredOrders.map((order) => order.id)
  const [orderItems, productReviews, variants] = await Promise.all([
    accountRequest<OrderItem[]>('/orderItems' + accountFilter('orderId', deliveredOrderIds)),
    accountRequest<ReviewData[]>('/reviews?productId=' + encodeURIComponent(productId)),
    accountRequest<ProductVariantData[]>('/productVariants?productId=' + encodeURIComponent(productId)),
  ])

  if (layNguoiDungHienTai()?.id !== currentUser.id) return null

  for (const order of deliveredOrders) {
    const matchingItems = orderItems.filter((item) => item.orderId === order.id && item.productId === productId)
    for (const item of matchingItems) {
      if (!findMatchingReview(productReviews, currentUser.id, order.id, productId, item.id)) {
        const variant = variants.find((variant) => variant.id === item.variantId && variant.productId === productId)
        return { orderId: order.id, orderItemId: item.id, productId, weightGrams: variant?.weightGrams }
      }
    }
  }

  return null
}
