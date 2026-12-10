import { useNavigate } from 'react-router-dom'
import './EndOffer.scss'

export default function EndOffer({ productCount }: { productCount: number }) {
    const navigate = useNavigate()

    return (
        <div className="product-end">
            {productCount > 0 && <p>Bạn đã xem tất cả {productCount} sản phẩm ưu đãi</p>}
            <button type="button" onClick={() => navigate('/products')}>
                Khám phá tất cả sản phẩm
            </button>
        </div>
    )
}
