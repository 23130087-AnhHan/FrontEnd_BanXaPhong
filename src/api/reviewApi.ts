import { accountFilter, accountRequest, currentUserId } from './accountApi'
import { layNguoiDungHienTai } from './authApi'
import type { OrderItem, OrderRecord } from './orderApi'
import type { ProductVariantData, ReviewData } from './productApi'

export interface EligibleReviewOrder {
  orderId: string
  orderItemId: string
  productId: string
  weightGrams?: number
}

export interface CreateReviewInput {
  orderId: string
  orderItemId: string
  productId: string
  rating: number
  comment: string
  images: string[]
}

export interface CreateReviewResult {
  review: ReviewData
  rating: number
  reviewCount: number
}

function findMatchingReview(reviews: ReviewData[], userId: string, orderId: string, productId: string, orderItemId: string) {
  return reviews.find((review) => {
    if (review.userId !== userId || review.orderId !== orderId || review.productId !== productId) return false
    if (orderItemId && review.orderItemId) return review.orderItemId === orderItemId
    return true
  })
}

function normalizeImages(images: string[]) {
  if (!Array.isArray(images) || images.length > 5) throw new Error('Mỗi đánh giá chỉ được đính kèm tối đa 5 ảnh.')
  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME?.trim()
  return images.map((imageUrl) => {
    let url: URL
    try { url = new URL(imageUrl) }
    catch { throw new Error('Đường dẫn ảnh đánh giá không hợp lệ.') }
    if (url.protocol !== 'https:' || url.hostname !== 'res.cloudinary.com' || url.username || url.password || (cloudName && !url.pathname.startsWith('/' + cloudName + '/image/upload/'))) {
      throw new Error('Vui lòng tải ảnh đánh giá lên Cloudinary trước khi gửi.')
    }
    return url.href
  })
}

function validateReviewInput(input: Omit<CreateReviewInput, 'orderId'>, orderItems: OrderItem[], reviews: ReviewData[], userId: string, orderId: string) {
  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) {
    throw new Error('Vui lòng chọn số sao đánh giá từ 1 đến 5.')
  }
  if (typeof input.comment !== 'string') throw new Error('Nhận xét không hợp lệ.')
  const comment = input.comment.trim()
  if (comment.length > 500) {
    throw new Error('Nhận xét không được quá 500 ký tự.')
  }

  const targetItem = orderItems.find((item) => item.orderId === orderId && item.productId === input.productId && item.id === input.orderItemId)
  if (!targetItem) {
    throw new Error('Không tìm thấy sản phẩm này trong đơn hàng của bạn.')
  }

  if (findMatchingReview(reviews, userId, orderId, input.productId, targetItem.id)) {
    throw new Error('Bạn đã đánh giá sản phẩm này trong đơn hàng rồi.')
  }

  return targetItem
}

async function validateDeliveredOrder(orderId: string, userId: string) {
  const order = await accountRequest<OrderRecord>('/orders/' + encodeURIComponent(orderId))
  if (order.userId !== userId || order.checkoutStatus === 'creating') {
    throw new Error('Không tìm thấy đơn hàng đã hoàn tất của bạn.')
  }
  if (order.status !== 'delivered') {
    throw new Error('Chỉ có thể đánh giá sản phẩm khi đơn hàng đã giao thành công.')
  }
  if (currentUserId() !== userId) {
    throw new Error('Tài khoản đã thay đổi. Vui lòng tải lại trang.')
  }
  return order
}

async function saveReviewAndSyncProduct(orderId: string, user: { id: string; hoTen: string }, input: Omit<CreateReviewInput, 'orderId'>, targetItem: OrderItem, variants: ProductVariantData[]): Promise<CreateReviewResult> {
  await validateDeliveredOrder(orderId, user.id)
  const variant = variants.find((item) => item.id === targetItem.variantId && item.productId === targetItem.productId)
  const weightGrams = variant?.weightGrams

  const newReviewPayload = {
    userId: user.id,
    orderId,
    orderItemId: targetItem.id,
    productId: input.productId,
    authorName: user.hoTen,
    rating: input.rating,
    comment: input.comment.trim(),
    ...(weightGrams && weightGrams > 0 ? { weightGrams } : {}),
    images: normalizeImages(input.images),
    createdAt: new Date().toISOString(),
  }

  const savedReview = await accountRequest<ReviewData>('/reviews', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(newReviewPayload),
  })

  if (currentUserId() !== user.id) throw new Error('Tài khoản đã thay đổi. Vui lòng tải lại trang.')
  const updatedReviews = await accountRequest<ReviewData[]>('/reviews?productId=' + encodeURIComponent(input.productId))
  const reviewCount = updatedReviews.length
  const totalRating = updatedReviews.reduce((sum, review) => sum + review.rating, 0)
  const rating = Math.round((totalRating / reviewCount) * 100) / 100

  if (currentUserId() !== user.id) throw new Error('Tài khoản đã thay đổi. Vui lòng tải lại trang.')
  await accountRequest('/products/' + encodeURIComponent(input.productId), {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rating, reviewCount }),
  }).catch(() => { throw new Error('Đánh giá đã được lưu nhưng chưa cập nhật được điểm sản phẩm. Vui lòng tải lại trang để xem đánh giá.') })

  if (currentUserId() !== user.id) throw new Error('Tài khoản đã thay đổi. Vui lòng tải lại trang.')
  return { review: savedReview, rating, reviewCount }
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

let pendingReview = Promise.resolve()

export function createOrderReviews(orderId: string, inputs: Omit<CreateReviewInput, 'orderId'>[]): Promise<CreateReviewResult[]> {
  const user = layNguoiDungHienTai()
  if (!user) return Promise.reject(new Error('Vui lòng đăng nhập để đánh giá sản phẩm.'))
  const save = () => saveOrderReviews(orderId, inputs, user)
  const run = () => typeof navigator !== 'undefined' && navigator.locks ? navigator.locks.request('saponi-reviews', save) : save()
  const result = pendingReview.then(run)
  pendingReview = result.then(() => {}, () => {})
  return result
}

async function saveOrderReviews(orderId: string, inputs: Omit<CreateReviewInput, 'orderId'>[], user: { id: string; hoTen: string }): Promise<CreateReviewResult[]> {
  if (currentUserId() !== user.id) throw new Error('Tài khoản đã thay đổi. Vui lòng tải lại trang.')
  if (inputs.length === 0) throw new Error('Không có sản phẩm nào cần đánh giá trong đơn hàng này.')
  if (new Set(inputs.map((input) => input.orderItemId)).size !== inputs.length) throw new Error('Mỗi sản phẩm trong đơn chỉ được đánh giá một lần.')
  await validateDeliveredOrder(orderId, user.id)

  const productIds = Array.from(new Set(inputs.map((item) => item.productId)))
  const [orderItems, existingReviews, variants] = await Promise.all([
    accountRequest<OrderItem[]>('/orderItems' + accountFilter('orderId', orderId)),
    accountRequest<ReviewData[]>('/reviews' + accountFilter('productId', productIds)),
    accountRequest<ProductVariantData[]>('/productVariants' + accountFilter('productId', productIds)),
  ])

  if (currentUserId() !== user.id) throw new Error('Tài khoản đã thay đổi. Vui lòng tải lại trang.')

  const preparedItems = inputs.map((itemInput) => {
    const reviewsForProduct = existingReviews.filter((review) => review.productId === itemInput.productId)
    const targetItem = validateReviewInput(itemInput, orderItems, reviewsForProduct, user.id, orderId)
    normalizeImages(itemInput.images)
    return { itemInput, targetItem }
  })

  const results: CreateReviewResult[] = []
  for (const { itemInput, targetItem } of preparedItems) {
    const result = await saveReviewAndSyncProduct(orderId, user, itemInput, targetItem, variants)
    results.push(result)
  }

  return results
}

export async function createProductReview(input: CreateReviewInput): Promise<CreateReviewResult> {
  const [result] = await createOrderReviews(input.orderId, [input])
  return result
}
