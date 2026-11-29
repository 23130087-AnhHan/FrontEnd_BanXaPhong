import { useState } from 'react'
import { faComment } from '@fortawesome/free-regular-svg-icons/faComment'
import { faLeaf } from '@fortawesome/free-solid-svg-icons/faLeaf'
import { faMinus } from '@fortawesome/free-solid-svg-icons/faMinus'
import { faChevronUp } from '@fortawesome/free-solid-svg-icons/faChevronUp'
import { faXmark } from '@fortawesome/free-solid-svg-icons/faXmark'
import Icon from './Icon'
import './Chatbox.css'

export default function Chatbox() {
  const [isOpen, setIsOpen] = useState(false)
  const [isMinimized, setIsMinimized] = useState(false)
  const [showTip, setShowTip] = useState(true)

  function closeChat() {
    setIsOpen(false)
    setIsMinimized(false)
  }

  return (
    <div className="chatbox">
      {isOpen ? (
        <section className={'chatbox-window' + (isMinimized ? ' minimized' : '')} aria-labelledby="chatbox-heading">
          <div className="chatbox-header">
            <span className="chatbox-avatar"><Icon icon={faLeaf} /></span>
            <div className="chatbox-heading">
              <h2 id="chatbox-heading">Tư vấn Saponi</h2>
              <p>Xà phòng thiên nhiên, dịu lành mỗi ngày</p>
            </div>
            <div className="chatbox-actions">
              <button type="button" aria-label={isMinimized ? 'Mở rộng chat' : 'Thu nhỏ chat'} aria-expanded={!isMinimized} onClick={() => setIsMinimized(!isMinimized)}>
                <Icon icon={isMinimized ? faChevronUp : faMinus} />
              </button>
              <button type="button" aria-label="Đóng chat" onClick={closeChat}>
                <Icon icon={faXmark} />
              </button>
            </div>
          </div>
          {!isMinimized && <div className="chatbox-body" />}
        </section>
      ) : (
        <>
          {showTip && (
            <div className="chatbox-tip">
              <span>Bạn cần tư vấn chọn xà phòng? Nhắn cho Saponi nhé!</span>
              <button type="button" aria-label="Đóng gợi ý trò chuyện" onClick={() => setShowTip(false)}>
                <Icon icon={faXmark} />
              </button>
            </div>
          )}
          <button className="chatbox-toggle" type="button" aria-label="Mở chat tư vấn Saponi" onClick={() => { setIsOpen(true); setShowTip(false) }}>
            <Icon icon={faComment} />
          </button>
        </>
      )}
    </div>
  )
}
