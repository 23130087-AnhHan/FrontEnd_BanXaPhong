import { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useNavigate, useSearchParams } from 'react-router-dom'
import type { AppDispatch, RootState } from '../../store/store'
import { loadProducts } from '../../components/ProductSlice'
import SelectSort from "../ProductFilter/components/Select"
import ProductList from "../../components/ProductList"
import { getProductSortId, productSortOptions, sortProducts } from '../../utils/productSort'
import './HobbyProduct.css'
import HobbyTitle from "./components/HobbyTitle"

export default function HobbyProduct() {
    const dispatch = useDispatch<AppDispatch>()
    const navigate = useNavigate()
    const [searchParams, setSearchParams] = useSearchParams()
    const products = useSelector((state: RootState) => state.wishlist.items)
    const { items: allProducts, status } = useSelector((state: RootState) => state.products)
    const selectedSort = getProductSortId(searchParams.get('sort'))
    const currentProducts = products.map((product) => allProducts.find((item) => String(item.id) === String(product.id)) || product)
    const sortedProducts = sortProducts(currentProducts, selectedSort)

    useEffect(() => {
        if (status === 'idle') dispatch(loadProducts())
    }, [dispatch, status])

    function changeSort(sortId: number) {
        const params = new URLSearchParams(searchParams)
        if (sortId === 1) params.delete('sort')
        else params.set('sort', String(sortId))
        setSearchParams(params, { preventScrollReset: true })
    }

    return (
        <div className="hobby-container">
            <HobbyTitle content={{ badge: 'Lưu giữ những sản phẩm dịu lành bạn yêu thích và mua sắm bất cứ khi nào bạn muốn', title: 'Sản phẩm ưu thích' }} />

            <div className="offer-bar">
                <div>{products.length} sản phẩm đã lưu</div>
                <div className="offer-sort">
                    <span className="sort-label">Sắp xếp:</span>
                    <SelectSort content={productSortOptions} value={selectedSort} onChange={changeSort} />
                </div>
            </div>
            {products.length > 0 ? (
                <ProductList products={sortedProducts} />
            ) : (
                <p className="empty-hobby">Bạn chưa có sản phẩm yêu thích nào.</p>
            )}
            <div className="bot-hobby">
                <span className="bot-content">Bạn đã xem {products.length} sản phẩm yêu thích</span>
                <div>
                    <button type="button" className="btn-filter-reset" onClick={() => navigate('/products')}>Tiếp tục mua sắm</button>
                </div>
            </div>
        </div>
    )
}
