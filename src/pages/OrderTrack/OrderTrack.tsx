import { useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { getOrder, getOrderTrackingEvents, type AccountOrder, type TrackingEvent } from '../../api/orderApi'
import OrderStatus from './components/OrderStatus'
import HistoryDelivery from './components/HistoryDelivery'
import ShippingInfo from './components/ShippingInfo'
import './OrderTrack.scss'

export default function OrderTrack() {
    const location = useLocation()
    const [searchParams] = useSearchParams()
    const stateOrder = (location.state as { order?: AccountOrder } | null)?.order
    const queryOrderId = searchParams.get('orderId')
    const targetOrderId = stateOrder?.id ?? queryOrderId ?? ''

    const [order, setOrder] = useState<AccountOrder | null>(stateOrder ?? null)
    const [events, setEvents] = useState<TrackingEvent[]>([])
    const [loading, setLoading] = useState(Boolean(targetOrderId))
    const [error, setError] = useState('')

    useEffect(() => {
        if (!targetOrderId) return
        let active = true

        Promise.all([
            stateOrder ? Promise.resolve(stateOrder) : getOrder(targetOrderId),
            getOrderTrackingEvents(targetOrderId),
        ])

            .then(([loadedOrder, trackingEvents]) => {
                if (!active) return
                setOrder(loadedOrder)
                setEvents(trackingEvents)
            })
            .catch((err) => {
                if (!active) return
            })
            .finally(() => {
                if (active) setLoading(false)
            })

        return () => { active = false }
    }, [stateOrder, targetOrderId])



    if (!targetOrderId || (!loading && !order)) {
        return (
            <div className="order-track-page">
                <div className="order-track-container">
                    <h1 className="page-title">Theo dõi đơn hàng</h1>
                    <p>{error || 'Không tìm thấy đơn hàng đã chọn. Vui lòng quay lại danh sách đơn hàng.'}</p>
                    <Link to="/tai-khoan/don-hang">Quay lại đơn hàng</Link>
                </div>
            </div>
        )
    }

    return (
        <div className="order-track-page">
            <div className="order-track-container">
                <h1 className="page-title">Theo dõi đơn hàng #{order?.id ?? targetOrderId}</h1>
                {loading && !order ? (
                    <p role="status">Đang tải thông tin vận chuyển...</p>
                ) : order ? (
                    <OrderStatus order={order} events={events} />
                ) : null}
            </div>
            {order && (
                <div className="bottom-container">
                    <HistoryDelivery order={order} events={events} />
                    <ShippingInfo order={order} />
                </div>
            )}
        </div>
    )
}
