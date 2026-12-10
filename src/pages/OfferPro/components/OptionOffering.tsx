interface OfferItem {
    id: number
    content: string
}

interface OptionOfferingProps {
    items: OfferItem[]
    activeId: number
    onChange: (id: number) => void
}

export default function OptionOffering({ items = [], activeId, onChange }: OptionOfferingProps) {
    return (
        <div className="offer-pills">
            {items.map((item) => (
                <button key={item.id} type="button" className={`offer-pill${activeId === item.id ? ' active' : ''}`} aria-pressed={activeId === item.id} onClick={() => onChange(item.id)}>
                    {item.content}
                </button>
            ))}
        </div>
    )
}
