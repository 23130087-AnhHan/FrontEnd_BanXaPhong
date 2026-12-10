import { useDispatch, useSelector } from 'react-redux'
import { useLoaderData, useSearchParams } from 'react-router-dom'
import type { AppDispatch, RootState } from '../../store/store'
import type { loadProductList } from '../../route/productListLoader'
import { loadProducts } from '../../components/ProductSlice'
import ProListFilter from "./components/ProListFilter";
import CheckboxFilter from "./components/CheckboxFilter";
import Title from "./components/Title";
import "./ProFilter.css";
import SelectSort from "./components/Select";
import Pagination from './components/Pagination';
import { searchProducts } from '../../utils/productSearch'
import { getProductSortId, productSortOptions, sortProducts } from '../../utils/productSort'


const title1 = {
    id: 1, name: 'Danh mục'
};
const title2 = {
    id: 2, name: 'Thương hiệu'
};
const title3 = {
    id: 3, name: 'Khoảng giá'
};
const title4 = {
    id: 4, name: 'Đánh giá'
};

const priceItems = [
    { id: 10, content: 'Dưới 150.000 đ' },
    { id: 11, content: '150.000 đ - 180.000 đ' },
    { id: 12, content: '180.000 đ - 200.000 đ' },
    { id: 13, content: 'Trên 200.000 đ' },
];

const ratingItems = [
    { id: 14, content: '5 sao' },
    { id: 15, content: 'Từ 4 sao' },
    { id: 16, content: 'Từ 3 sao' },
    { id: 17, content: 'Từ 2 sao' },
    { id: 18, content: 'Từ 1 sao' },
];

const ITEMS_PER_PAGE = 12

export default function ProFilter() {
    const dispatch = useDispatch<AppDispatch>()
    const [searchParams, setSearchParams] = useSearchParams()
    const query = (searchParams.get('q') || '').trim()
    const { items: products, status, error } = useSelector((state: RootState) => state.products)
    const { brandItems, categories } = useLoaderData<typeof loadProductList>()
    const selectedCategoryIds = searchParams.getAll('category')
    const selectedBrandIds = searchParams.getAll('brand')
    const selectedPriceIds = searchParams.getAll('price').map(Number)
    const selectedRatingIds = searchParams.getAll('rating').map(Number)
    const minPrice = searchParams.get('minPrice') || ''
    const maxPrice = searchParams.get('maxPrice') || ''
    const pageNumber = Number(searchParams.get('page') || 1)
    const currentPage = Number.isSafeInteger(pageNumber) && pageNumber > 0 ? pageNumber : 1
    const selectedSort = getProductSortId(searchParams.get('sort'))

    const setCurrentPage = (page: number) => {
        const params = new URLSearchParams(searchParams)
        if (page === 1) params.delete('page')
        else params.set('page', String(page))
        setSearchParams(params)
    }

    const updateFilter = (name: string, values: string[]) => {
        const params = new URLSearchParams(searchParams)
        params.delete(name)
        params.delete('page')
        values.forEach((value) => params.append(name, value))
        setSearchParams(params, { preventScrollReset: true, flushSync: true })
    }

    const toggleFilter = (name: string, id: string | number) => {
        const selectedIds = searchParams.getAll(name)
        const value = String(id)
        const nextIds = selectedIds.includes(value) ? selectedIds.filter((item) => item !== value) : [...selectedIds, value]
        updateFilter(name, nextIds)
    }

    const handleToggleCategory = (id: string | number) => toggleFilter('category', id)
    const handleToggleBrand = (id: string | number) => toggleFilter('brand', id)
    const handleTogglePrice = (id: string | number) => toggleFilter('price', id)
    const handleToggleRating = (id: string | number) => toggleFilter('rating', id)

    const handleReset = () => {
        const params = new URLSearchParams(searchParams)
        for (const name of ['category', 'brand', 'price', 'rating', 'minPrice', 'maxPrice', 'page']) {
            params.delete(name)
        }
        setSearchParams(params, { preventScrollReset: true })
    }
    const filteredProducts = searchProducts(products, query).filter((product) => {
        const matchesCategory = selectedCategoryIds.length === 0
            || (product.category != null && selectedCategoryIds.some((id) => String(id) === String(product.category)))
        const matchesBrand = selectedBrandIds.length === 0
            || (product.brandId != null && selectedBrandIds.some((id) => String(id) === String(product.brandId)))
        const matchesPricePreset = selectedPriceIds.length === 0 || selectedPriceIds.some((id) => {
            if (id === 10) return product.price < 150_000
            if (id === 11) return product.price >= 150_000 && product.price <= 180_000
            if (id === 12) return product.price > 180_000 && product.price <= 200_000
            if (id === 13) return product.price > 200_000
            return false
        })
        const matchesMinPrice = minPrice === '' || product.price >= Number(minPrice)
        const matchesMaxPrice = maxPrice === '' || product.price <= Number(maxPrice)
        const matchesRating = selectedRatingIds.length === 0 || selectedRatingIds.some((id) => {
            const rating = product.rating ?? 0
            if (id === 14) return rating === 5
            if (id === 15) return rating >= 4
            if (id === 16) return rating >= 3
            if (id === 17) return rating >= 2
            if (id === 18) return rating >= 1
            return false
        })
        return matchesCategory && matchesBrand && matchesPricePreset && matchesMinPrice && matchesMaxPrice && matchesRating
    })

    const totalPages = Math.max(1, Math.ceil(filteredProducts.length / ITEMS_PER_PAGE))
    const safePage = Math.min(currentPage, totalPages)
    const sortedProducts = sortProducts(filteredProducts, selectedSort)
    const paginatedProducts = sortedProducts.slice(
        (safePage - 1) * ITEMS_PER_PAGE,
        safePage * ITEMS_PER_PAGE
    )

    return (
        <div className="pro-filter-container">
            <div className="filter-sidebar">
                <div className="filter-main-title">
                    <span>Bộ lọc tìm kiếm</span>
                </div>

                <div className="filter-section">
                    <Title title={title1} />
                    <CheckboxFilter
                        items={categories}
                        selectedIds={selectedCategoryIds}
                        onToggle={handleToggleCategory}
                    />
                </div>

                <div className="filter-section">
                    <Title title={title2} />
                    <CheckboxFilter
                        items={brandItems}
                        selectedIds={selectedBrandIds}
                        onToggle={handleToggleBrand}
                    />
                </div>

                <div className="filter-section">
                    <Title title={title3} />
                    <div className="price-inputs">
                        <input type="number" min="0" placeholder="Giá thấp nhất" value={minPrice} onChange={(event) => updateFilter('minPrice', event.target.value ? [event.target.value] : [])} />
                        <span>-</span>
                        <input type="number" min="0" placeholder="Giá cao nhất" value={maxPrice} onChange={(event) => updateFilter('maxPrice', event.target.value ? [event.target.value] : [])} />
                    </div>
                    <CheckboxFilter items={priceItems} selectedIds={selectedPriceIds} onToggle={handleTogglePrice} />
                </div>

                <div className="filter-section">
                    <Title title={title4} />
                    <CheckboxFilter items={ratingItems} selectedIds={selectedRatingIds} onToggle={handleToggleRating} />
                </div>

                <div className="filter-actions">
                    <button type="button" className="btn-filter-reset" onClick={handleReset}>Đặt lại</button>
                    {/* <button type="button" className="btn-filter-apply">Áp dụng</button> */}
                </div>
            </div>

            <div className="content-area" aria-busy={status === 'idle' || status === 'loading'}>
                <div className="content-header">
                    {status === 'succeeded' && (
                        <p className="product-search-results" role="status">
                            {query ? <>Tìm thấy {filteredProducts.length} sản phẩm cho <strong>“{query}”</strong></> : `${filteredProducts.length} sản phẩm`}
                        </p>
                    )}
                    <div className="select-feature">
                        <span className="select-label">Sắp xếp:</span>
                        <SelectSort content={productSortOptions} value={selectedSort} onChange={(sortId) => updateFilter('sort', sortId === 1 ? [] : [String(sortId)])} />
                    </div>
                </div>
                {status === 'idle' || status === 'loading' ? (
                    <p className="product-search-state" role="status">Đang tải sản phẩm...</p>
                ) : status === 'failed' ? (
                    <div className="product-search-state" role="alert">
                        <p>{error || 'Không thể tải sản phẩm. Vui lòng thử lại.'}</p>
                        <button type="button" onClick={() => dispatch(loadProducts())}>Thử lại</button>
                    </div>
                ) : filteredProducts.length === 0 ? (
                    <div className="product-search-state" role="status">
                        <p>Không tìm thấy sản phẩm phù hợp.</p>
                        <span>Bạn thử từ khóa khác hoặc đặt lại bộ lọc nhé.</span>
                    </div>
                ) : (
                    <>
                        <ProListFilter products={paginatedProducts} />
                        <Pagination
                            currentPage={safePage}
                            totalPages={totalPages}
                            onPageChange={setCurrentPage}
                        />
                    </>
                )}
            </div>
        </div>
    );
}
