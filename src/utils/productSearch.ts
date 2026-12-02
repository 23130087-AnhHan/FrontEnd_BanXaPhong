import type { Product } from '../components/ProductCard'

export function normalizeSearch(value: string) {
  return value.normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export function searchProducts(products: Product[], query: string): Product[] {
  const keyword = normalizeSearch(query)
  if (!keyword) return query.trim() ? [] : products

  const terms = [...new Set(keyword.split(' '))]
  const names = products.map((product) => normalizeSearch(product.name))
  const vocabulary = new Set(names.flatMap((name) => name.split(' ')))
  const matches: { product: Product; rank: number; nameLength: number }[] = []

  products.forEach((product, index) => {
    const name = names[index]
    const words = name.split(' ')
    const joinedName = name.replaceAll(' ', '')
    const matched = terms.every((term) => vocabulary.has(term)
      ? words.includes(term)
      : words.some((word) => word.startsWith(term)) || (term.length >= 4 && joinedName.includes(term)))
    if (!matched) return

    const rank = name === keyword ? 3 : name.startsWith(keyword) ? 2 : name.includes(keyword) ? 1 : 0
    matches.push({ product, rank, nameLength: name.length })
  })

  return matches.sort((a, b) => b.rank - a.rank || a.nameLength - b.nameLength).map((item) => item.product)
}
