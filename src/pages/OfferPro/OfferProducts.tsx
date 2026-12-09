import HomeTitle from "../../components/HomeTitle"
import ProductList from "../../components/ProductList"
import OptionOffering from "./components/OptionOffering"
import SelectSort from "../ProductFilter/components/Select"
import "./OfferProducts.css"
import Feature from "../Home/components/Feature"
import { faLeaf, faShieldHalved, faHandSparkles } from '@fortawesome/free-solid-svg-icons'
import Banner from "./components/Banner"
import bannerImg from '../../assets/img/offering.png'
import VoucherSection from "./components/VoucherSection"
import { useDispatch, useSelector } from "react-redux"
import { useSearchParams } from 'react-router-dom'
import type { AppDispatch, RootState } from "../../store/store"
import { useEffect } from "react"
import { loadProducts } from "../../components/ProductSlice"
import EndOffer from "./components/EndOffer"
import { getProductSortId, productSortOptions, sortProducts } from '../../utils/productSort'


const ListOption = [
    {
        id: 1,
        content: 'Tất cả ưu đãi'
    },
    {
        id: 2,
        content: 'Giảm từ 20%',
    },
    {
        id: 3,
        content: 'Dưới 150000 đ'
    }
]
const banner = [
    {
        id: 1,
        image: bannerImg
    }
]

const feature = [
    {
        id: 1,
        icon: faLeaf,
        content: '100% Tự nhiên'
    },
    {
        id: 2,
        icon: faShieldHalved,
        content: 'Không chất bảo quản'
    },
    {
        id: 3,
        icon: faHandSparkles,
        content: 'Chế tác thủ công'
    }
]

export default function OfferProducts() {
    const dispatch = useDispatch<AppDispatch>()
    const [searchParams, setSearchParams] = useSearchParams()
    const allProducts = useSelector((state: RootState) => state.products.items)
    const selectedSort = getProductSortId(searchParams.get('sort'))


    const offersProducts = allProducts.filter(
        (p) => p.oldPrice != null && p.oldPrice > p.price
    )
    const displayProducts = offersProducts.length > 0 ? offersProducts : allProducts
    const sortedProducts = sortProducts(displayProducts, selectedSort)

    function changeSort(sortId: number) {
        const params = new URLSearchParams(searchParams)
        if (sortId === 1) params.delete('sort')
        else params.set('sort', String(sortId))
        setSearchParams(params, { preventScrollReset: true })
    }

    useEffect(() => {
        dispatch(loadProducts())
    }, [dispatch])

    return (
        <div className="offer-wrap">

            <div className="top">
                <Banner banner={banner[0]} />

                <Feature feature={feature} />

                <VoucherSection />
            </div>

            <HomeTitle content={{ badge: 'Diệu lành hơn, tiết kiệm hơn', title: 'Sản phẩm đang ưu đãi' }} />

            <div className="offer-bar">
                <OptionOffering items={ListOption} />
                <div className="offer-sort">
                    <span className="sort-label">Sắp xếp:</span>
                    <SelectSort content={productSortOptions} value={selectedSort} onChange={changeSort} />
                </div>
            </div>
            <ProductList
                products={sortedProducts}
            />
            <EndOffer/>
        </div>
    )
}
