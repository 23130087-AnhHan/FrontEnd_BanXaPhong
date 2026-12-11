import type { ShouldRevalidateFunctionArgs } from 'react-router-dom'
import { store } from '../store/store'
import { loadProducts } from '../components/ProductSlice'
import { API_URL, apiFetch } from '../api/client'

async function loadFilterItems(name: string) {
  try {
    const response = await apiFetch(API_URL + '/' + name)
    if (!response.ok) return []
    const items = await response.json()
    if (!Array.isArray(items)) return []
    return items.map((item: { id: string; name: string }) => ({ id: item.id, content: item.name }))
  } catch {
    return []
  }
}

export async function loadProductList() {
  const [, brandItems, categories] = await Promise.all([
    store.getState().products.status === 'succeeded' ? null : store.dispatch(loadProducts()),
    loadFilterItems('brands'),
    loadFilterItems('categories'),
  ])
  return { brandItems, categories: categories.slice(0, 5) }
}

export function shouldReloadProductList({ currentUrl, nextUrl, defaultShouldRevalidate }: ShouldRevalidateFunctionArgs) {
  if (currentUrl.pathname === nextUrl.pathname && currentUrl.search !== nextUrl.search) return false
  return defaultShouldRevalidate
}
