import type { Product } from '../components/ProductCard'

export const productSortOptions = [
    { id: 1, content: 'Phổ biến nhất' },
    { id: 2, content: 'Bán chạy nhất' },
    { id: 3, content: 'Sản phẩm mới' },
]

export function getProductSortId(value: string | null) {
    const sortId = Number(value)
    return productSortOptions.some((option) => option.id === sortId) ? sortId : 1
}

export function sortProducts(products: Product[], sortId: number): Product[] {
    return [...products].sort((firstProduct, secondProduct) => {
        if (sortId === 2) return (Number(secondProduct.soldCount) || 0) - (Number(firstProduct.soldCount) || 0)
        if (sortId === 3) return (Date.parse(secondProduct.createdAt || '') || 0) - (Date.parse(firstProduct.createdAt || '') || 0)
        return (secondProduct.viewCount || 0) - (firstProduct.viewCount || 0)
    })
}
