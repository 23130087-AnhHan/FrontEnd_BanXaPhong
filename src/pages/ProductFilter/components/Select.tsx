import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faChevronDown } from '@fortawesome/free-solid-svg-icons'
import './Select.css'

interface SelectSortItem {
    id: number;
    content: string;
}

interface SelectSortProps {
    content: SelectSortItem[]
    value?: number
    onChange?: (sortId: number) => void
}

export default function SelectSort({ content = [], value, onChange }: SelectSortProps) {
    return (
        <div className="select-sort-wrap">
            <select aria-label="Sắp xếp sản phẩm" value={value} onChange={(event) => onChange?.(Number(event.target.value))}>
                {content.map((i) => (
                    <option key={i.id} value={i.id}>{i.content}</option>
                ))}
            </select>
            <FontAwesomeIcon icon={faChevronDown} className="select-sort-icon" />
        </div>
    )
}
