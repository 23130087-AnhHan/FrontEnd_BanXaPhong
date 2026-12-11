import type { Product } from '../components/ProductCard'
import { variantUnit } from '../../shared/cartVariants.ts'
import { API_URL, apiFetch } from './client'

export interface ProductDetailData {
  id: string
  categoryId: string
  brandId: string
  name: string
  price: number
  oldPrice: number | null
  shortDescription: string
  description: string
  soldCount: number
  rating: number
  reviewCount: number
}

export interface ProductImageData {
  id: string
  productId: string
  imageUrl: string
  sortOrder: number
  isPrimary: boolean
}

export async function fetchProductDetail(productId: string): Promise<ProductDetailData | null> {
  const res = await apiFetch(`${API_URL}/products/${productId}`)
  if (!res.ok) return null
  return res.json()
}

export async function fetchProductImages(productId: string): Promise<ProductImageData[]> {
  const res = await apiFetch(`${API_URL}/productImages?productId=${productId}&_sort=sortOrder`)
  if (!res.ok) return []
  return res.json()
}

export interface ProductVariantData {
  id: string
  productId: string
  sku: string
  weightGrams: number
  unit?: string
  price: number
  oldPrice: number | null
  stock: number
  isDefault: boolean
}

export async function fetchProductVariants(productId: string): Promise<ProductVariantData[]> {
  const res = await apiFetch(`${API_URL}/productVariants?productId=${productId}`)
  if (!res.ok) return []
  return res.json()
}

export interface ReviewData {
  id: string
  userId: string | null
  orderId?: string
  orderItemId?: string
  productId: string
  authorName: string
  rating: number
  comment: string
  weightGrams?: number
  images: string[]
  createdAt: string
}

export async function fetchProductReviews(productId: string): Promise<ReviewData[]> {
  const res = await apiFetch(`${API_URL}/reviews?productId=${encodeURIComponent(productId)}`)
  if (!res.ok) throw new Error('Không tải được đánh giá sản phẩm. Vui lòng thử lại.')
  const reviews: ReviewData[] = await res.json()
  return reviews.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
}

interface RawProduct {
  id: string
  categoryId: string
  brandId: string
  sku: string
  name: string
  price: number
  oldPrice: number | null
  shortDescription?: string
  description?: string
  soldCount: number
  viewCount: number
  rating: number
  reviewCount: number
  isFeatured: boolean
  isNew: boolean
  createdAt: string
}

interface ProductImage {
  id: string
  productId: string
  imageUrl: string
  sortOrder: number
  isPrimary: boolean
}

export async function fetchProductsWithImages(): Promise<Product[]> {
  const [resProducts, resImages, resVariants] = await Promise.all([
    apiFetch(`${API_URL}/products`),
    apiFetch(`${API_URL}/productImages`),
    apiFetch(`${API_URL}/productVariants`),
  ])

  if (!resProducts.ok) {
    throw new Error('Không thể tải danh sách sản phẩm từ máy chủ')
  }

  const rawProducts: RawProduct[] = await resProducts.json()
  const images: ProductImage[] = resImages.ok ? await resImages.json() : []
  if (!resVariants.ok) throw new Error('Không thể tải phân loại sản phẩm từ máy chủ')
  const variants: ProductVariantData[] = await resVariants.json()

  // Map hình ảnh theo productId (ưu tiên isPrimary hoặc hình đầu tiên)
  const imageMap = new Map<string, string>()
  for (const img of images) {
    if (!imageMap.has(img.productId) || img.isPrimary) {
      imageMap.set(img.productId, img.imageUrl)
    }
  }

  const defaultImg = 'https://images.unsplash.com/photo-1607006314644-8cbdf6a94f6c?auto=format&fit=crop&w=600&q=80'

  return rawProducts.map((p) => {
    const choices = variants.filter((variant) => variant.productId === p.id)
    const variant = choices.find((item) => item.isDefault) ?? choices[0]
    return {
      id: p.id,
      variantId: variant?.id,
      name: p.name,
      price: variant?.price ?? p.price,
      oldPrice: (variant ? variant.oldPrice : p.oldPrice) ?? undefined,
      unit: variant ? variantUnit(variant) : 'Mặc định',
      rating: p.rating ?? 5,
      soldCount: p.soldCount,
      viewCount: p.viewCount,
      createdAt: p.createdAt,
      image: imageMap.get(p.id) || defaultImg,
      inStock: Boolean(variant && variant.stock > 0),
      category: p.categoryId,
      brandId: p.brandId,
    }
  })
}

