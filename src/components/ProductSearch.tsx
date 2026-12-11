import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import type { AppDispatch, RootState } from '../store/store'
import { loadProducts } from './ProductSlice'
import { searchProducts } from '../utils/productSearch'
import { faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons/faMagnifyingGlass'
import { faImage } from '@fortawesome/free-regular-svg-icons/faImage'
import { faMicrophone } from '@fortawesome/free-solid-svg-icons/faMicrophone'
import useVoiceSearch from '../hooks/useVoiceSearch'
import Icon from './Icon'
import './ProductSearch.css'

interface ProductSearchProps {
  defaultQuery?: string
  onSearch: (query: string) => void
  onSelect: (productId: string | number) => void
}

export default function ProductSearch({ defaultQuery = '', onSearch, onSelect }: ProductSearchProps) {
  const dispatch = useDispatch<AppDispatch>()
  const { items, status } = useSelector((state: RootState) => state.products)
  const [value, setValue] = useState(defaultQuery)
  const [isOpen, setIsOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const containerRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const listId = useId()
  const voice = useVoiceSearch((text) => {
    setValue(text)
    setIsOpen(true)
    setActiveIndex(-1)
    inputRef.current?.focus({ preventScroll: true })
  })
  const { stop: stopVoice, clearError: clearVoiceError } = voice
  const voiceNoticeId = `${listId}-voice`
  const matches = searchProducts(items, value)
  const suggestions = matches.slice(0, 6)
  const showDropdown = isOpen && (value.trim() !== '' || voice.listening || Boolean(voice.error))
  const showOptions = showDropdown && value.trim() !== '' && status === 'succeeded' && suggestions.length > 0
  const activeOption = showOptions ? suggestions[activeIndex] : undefined

  useEffect(() => {
    if (showDropdown && status === 'idle') dispatch(loadProducts())
  }, [showDropdown, status, dispatch])

  useEffect(() => {
    function closeOutside(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        stopVoice()
        clearVoiceError()
        setIsOpen(false)
        setActiveIndex(-1)
      }
    }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [stopVoice, clearVoiceError])

  useEffect(() => {
    const list = listRef.current
    const item = list?.children[activeIndex] as HTMLElement | undefined
    if (!list || !item) return
    if (item.offsetTop < list.scrollTop) list.scrollTop = item.offsetTop
    else if (item.offsetTop + item.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = item.offsetTop + item.offsetHeight - list.clientHeight
    }
  }, [activeIndex])

  function closeSearch() {
    voice.stop()
    voice.clearError()
    setIsOpen(false)
    setActiveIndex(-1)
  }

  function submitSearch(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault()
    closeSearch()
    onSearch(value.trim())
  }

  function selectProduct(index: number) {
    const product = suggestions[index]
    if (!product) return
    closeSearch()
    onSelect(product.id)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Escape') {
      event.stopPropagation()
      event.preventDefault()
      closeSearch()
    } else if (event.key === 'Tab') {
      closeSearch()
    } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && value.trim() && suggestions.length && status === 'succeeded') {
      event.preventDefault()
      setIsOpen(true)
      setActiveIndex((index) => event.key === 'ArrowDown'
        ? (index + 1) % suggestions.length
        : (index <= 0 ? suggestions.length : index) - 1)
    } else if (event.key === 'Enter' && activeOption) {
      event.preventDefault()
      selectProduct(activeIndex)
    }
  }

  return (
    <div ref={containerRef} className="header-search" onKeyDown={(event) => {
      if (event.key === 'Escape' && !event.nativeEvent.isComposing) {
        event.preventDefault()
        event.stopPropagation()
        inputRef.current?.focus({ preventScroll: true })
        closeSearch()
      }
    }} onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) {
        closeSearch()
      }
    }}>
      <form className="product-search-form" role="search" onSubmit={submitSearch} autoComplete="off">
        <button className="header-search-submit" type="submit" aria-label="Tìm kiếm">
          <Icon icon={faMagnifyingGlass} />
        </button>
        <input ref={inputRef} type="search" name="q" role="combobox" autoComplete="off" aria-label="Tìm kiếm xà phòng" aria-autocomplete="list"
          aria-expanded={showOptions} aria-controls={showOptions ? listId : undefined}
          aria-describedby={isOpen && (voice.listening || voice.error) ? voiceNoticeId : undefined}
          aria-activedescendant={activeOption ? `${listId}-${activeIndex}` : undefined}
          placeholder="Tìm kiếm xà phòng thủ công, hương liệu thiên nhiên..." value={value}
          onClick={() => setIsOpen(true)}
          onFocus={() => { setIsOpen(true); setActiveIndex(-1) }} onKeyDown={handleKeyDown}
          onChange={(event) => { voice.stop(); voice.clearError(); setValue(event.target.value); setIsOpen(true); setActiveIndex(-1) }} />
        <button className={'product-search-mic' + (voice.listening ? ' listening' : '')} type="button"
          aria-label={voice.listening ? 'Dừng nghe' : 'Tìm kiếm bằng giọng nói'} aria-pressed={voice.listening}
          aria-describedby={isOpen && (voice.listening || voice.error) ? voiceNoticeId : undefined}
          title={voice.supported ? 'Nói tên sản phẩm bằng tiếng Việt' : 'Trình duyệt chưa hỗ trợ nhận giọng nói'}
          onClick={() => {
            setIsOpen(true)
            setActiveIndex(-1)
            if (voice.listening) voice.stop()
            else voice.start()
          }}>
          <Icon icon={faMicrophone} />
        </button>
      </form>
      {showDropdown && (
        <div className="product-search-dropdown">
          {(voice.listening || voice.error) && <p id={voiceNoticeId} className={'product-search-voice-notice' + (voice.error ? ' error' : '')} role={voice.error ? 'alert' : 'status'}>
            {voice.error || 'Đang nghe… Hãy cho phép micro và nói tên sản phẩm. Bấm micro lần nữa để dừng.'}
          </p>}
          {value.trim() !== '' && (status === 'idle' || status === 'loading' ? (
            <p role="status">Đang tìm sản phẩm...</p>
          ) : status === 'failed' ? (
            <div className="product-search-error" role="alert">
              <p>Chưa tải được sản phẩm.</p>
              <button type="button" onClick={() => dispatch(loadProducts())}>Thử lại</button>
            </div>
          ) : suggestions.length === 0 ? (
            <p role="status">Không tìm thấy sản phẩm phù hợp.</p>
          ) : (
            <>
              <ul ref={listRef} id={listId} role="listbox" aria-label="Sản phẩm gợi ý">
                {suggestions.map((product, index) => (
                  <li key={product.id} role="presentation">
                    <button id={`${listId}-${index}`} className="product-search-option" type="button" role="option"
                      tabIndex={-1} aria-selected={index === activeIndex} onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => selectProduct(index)}>
                      <span className="product-search-thumb" aria-hidden="true">
                        <Icon icon={faImage} />
                        {product.image && <img key={product.image} src={product.image} alt="" width="40" height="40"
                          loading="lazy" onError={(event) => { event.currentTarget.hidden = true }} />}
                      </span>
                      <span className="product-search-name">{product.name}</span>
                      <small>{product.price.toLocaleString('vi-VN')} đ</small>
                    </button>
                  </li>
                ))}
              </ul>
              <button className="product-search-all" type="button" onClick={() => submitSearch()}>
                Xem tất cả {matches.length} kết quả
              </button>
            </>
          ))}
        </div>
      )}
    </div>
  )
}
