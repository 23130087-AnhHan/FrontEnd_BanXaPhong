import type { Product } from '../components/ProductCard'
import { API_URL as DATA_API_URL, apiFetch } from './client'
import { layNguoiDungHienTai } from './authApi'
import { accountFilter, accountRequest, currentUserId } from './accountApi'
import { fetchProductsWithImages } from './productApi'
import type { ProductVariantData } from './productApi'
import { findCartVariant, variantUnit } from '../../shared/cartVariants.ts'

import type { CartItem, OrderItem, OrderRecord } from '../../shared/checkout.ts'
export type { CartItem } from '../../shared/checkout.ts'

const API_URL = DATA_API_URL + '/cartItems'
export type AddCartInput = Product & { quantity?: number }

const getVariants = (productIds: string[]) => accountRequest<ProductVariantData[]>('/productVariants' + accountFilter('productId', productIds))

function checkUser(userId: string) {
  if (currentUserId() !== userId) throw new Error('Tài khoản đã thay đổi. Vui lòng thử lại.')
}

function checkQuantity(quantity: number, stock: number) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) throw new Error('Số lượng phải từ 1 đến 99.')
  if (!Number.isInteger(stock) || stock < 1) throw new Error('Phân loại sản phẩm này đã hết hàng.')
  if (quantity > stock) throw new Error('Phân loại này chỉ còn ' + stock + ' sản phẩm.')
}

function cartTask<T>(userId: string, save: () => Promise<T>): Promise<T> {
  return navigator.locks ? navigator.locks.request('saponi-cart:' + userId, save) : save()
}

async function request(path = '', options?: RequestInit) {
  const response = await apiFetch(API_URL + path, options)
  if (!response.ok) throw new Error('Không thể lưu hoặc tải giỏ hàng. Vui lòng thử lại.')
  return response
}

export async function getCartItems(userId = layNguoiDungHienTai()?.id): Promise<CartItem[]> {
  if (!userId) return []
  if (currentUserId() !== userId) throw new Error('Tài khoản đã thay đổi. Vui lòng thử lại.')
  const response = await request(accountFilter('userId', userId))
  const items: CartItem[] = await response.json()
  const owned = items.filter((item) => item.userId === userId)
  if (!owned.length) return []
  const variants = await getVariants([...new Set(owned.map((item) => String(item.productId)))])
  checkUser(userId)
  return owned.map((item) => {
    const variant = findCartVariant(item, variants.filter((variant) => variant.productId === String(item.productId)))
    return variant ? { ...item, variantId: variant.id, unit: variantUnit(variant), stock: variant.stock } : { ...item, stock: 0 }
  })
}

async function getOwnedItem(id: string, userId: string): Promise<CartItem> {
  const response = await request('/' + encodeURIComponent(id))
  const item: CartItem = await response.json()
  if (item.userId !== userId || currentUserId() !== userId) {
    throw new Error('Không tìm thấy sản phẩm trong giỏ hàng của bạn.')
  }
  return item
}

export async function updateCartQuantity(id: string, quantity: number, userId = currentUserId()): Promise<CartItem> {
  return cartTask(userId, async () => {
    const item = await getOwnedItem(id, userId)
    const variants = await getVariants([String(item.productId)])
    const variant = findCartVariant(item, variants.filter((variant) => variant.productId === String(item.productId)))
    if (!variant) throw new Error('Phân loại không còn tồn tại. Vui lòng xóa và thêm lại sản phẩm.')
    checkQuantity(quantity, variant.stock)
    checkUser(userId)
    const response = await request('/' + encodeURIComponent(id), {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ quantity, variantId: variant.id, unit: variantUnit(variant) }),
    })
    checkUser(userId)
    return { ...await response.json(), stock: variant.stock }
  })
}

export async function addCartItem(product: AddCartInput): Promise<CartItem> {
  const userId = currentUserId()
  return cartTask(userId, () => saveCartItem(product, userId))
}

async function saveCartItem(product: AddCartInput, userId: string): Promise<CartItem> {
  const variants = await getVariants([String(product.id)])
  const choices = variants.filter((variant) => variant.productId === String(product.id))
  const variant = product.variantId ? choices.find((item) => item.id === product.variantId) : choices.find((item) => item.isDefault) ?? choices[0]
  if (!variant) throw new Error('Không tìm thấy phân loại của sản phẩm này.')
  const quantity = product.quantity ?? 1
  checkQuantity(quantity, variant.stock)
  const response = await request(accountFilter('userId', userId))
  const items: CartItem[] = await response.json()
  const existing = items.find((item) => item.userId === userId && String(item.productId) === String(product.id) && findCartVariant(item, choices)?.id === variant.id)
  const nextQuantity = (existing?.quantity ?? 0) + quantity
  checkQuantity(nextQuantity, variant.stock)
  checkUser(userId)
  const saved = await request(existing ? '/' + encodeURIComponent(existing.id) : '', {
    method: existing ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      userId, productId: product.id, variantId: variant.id, name: product.name,
      price: variant.price, oldPrice: variant.oldPrice, unit: variantUnit(variant), image: product.image, quantity: nextQuantity,
    }),
  })
  checkUser(userId)
  return { ...await saved.json(), stock: variant.stock }
}

export async function addOrderToCart(orderId: string) {
  const userId = currentUserId()
  return cartTask(userId, async () => {
    const order = await accountRequest<OrderRecord>('/orders/' + encodeURIComponent(orderId))
    checkUser(userId)
    if (order.userId !== userId || order.checkoutStatus === 'creating') throw new Error('Không tìm thấy đơn hàng của bạn.')
    if (order.status !== 'delivered' && order.status !== 'cancelled') throw new Error('Chỉ có thể mua lại đơn đã giao hoặc đã hủy.')

    const [items, products, cart] = await Promise.all([
      accountRequest<OrderItem[]>('/orderItems' + accountFilter('orderId', orderId)),
      fetchProductsWithImages(),
      getCartItems(userId),
    ])
    const orderItems = items.filter((item) => item.orderId === orderId)
    if (!orderItems.length) throw new Error('Đơn hàng không có sản phẩm để mua lại.')
    const variants = await getVariants([...new Set(orderItems.map((item) => item.productId))])
    checkUser(userId)
    const inputs: AddCartInput[] = []
    for (const item of orderItems) {
      const product = products.find((product) => String(product.id) === item.productId)
      if (!product) throw new Error('Sản phẩm ' + item.productId + ' không còn trong danh mục.')
      const variant = variants.find((variant) => variant.id === item.variantId && variant.productId === item.productId)
      if (!variant) throw new Error(product.name + ': phân loại đã mua không còn tồn tại.')
      const existing = inputs.find((input) => input.variantId === variant.id)
      const quantity = (existing?.quantity ?? 0) + item.quantity
      const cartQuantity = cart.filter((entry) => String(entry.productId) === item.productId && entry.variantId === variant.id).reduce((sum, entry) => sum + entry.quantity, 0)
      try { checkQuantity(item.quantity, variant.stock); checkQuantity(quantity + cartQuantity, variant.stock) }
      catch (error) { throw new Error(product.name + ' (' + variantUnit(variant) + '): ' + (error instanceof Error ? error.message : 'Không thể mua lại.')) }
      if (existing) existing.quantity = quantity
      else inputs.push({ ...product, variantId: variant.id, quantity })
    }

    const saved: CartItem[] = []
    for (const input of inputs) {
      try {
        checkUser(userId)
        saved.push(await saveCartItem(input, userId))
      } catch (error) {
        if (!saved.length) throw error
        return { items: saved, error: 'Đã thêm ' + saved.length + '/' + inputs.length + ' phân loại. Chưa thêm được các sản phẩm còn lại. Vui lòng kiểm tra giỏ hàng trước khi thử lại.' }
      }
    }
    return { items: saved, error: '' }
  })
}

export async function deleteCartItem(id: string): Promise<void> {
  const userId = currentUserId()
  await cartTask(userId, async () => {
    await getOwnedItem(id, userId)
    await request('/' + encodeURIComponent(id), { method: 'DELETE' })
  })
}
