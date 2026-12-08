import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { faComment } from '@fortawesome/free-regular-svg-icons/faComment'
import { faLeaf } from '@fortawesome/free-solid-svg-icons/faLeaf'
import { faMinus } from '@fortawesome/free-solid-svg-icons/faMinus'
import { faChevronUp } from '@fortawesome/free-solid-svg-icons/faChevronUp'
import { faXmark } from '@fortawesome/free-solid-svg-icons/faXmark'
import { faRotateRight } from '@fortawesome/free-solid-svg-icons/faRotateRight'
import Icon from './Icon'
import ChatboxMessages from './ChatboxMessages'
import type { ChatMessage } from './ChatboxMessages'
import ChatboxInput from './ChatboxInput'
import { layNguoiDungHienTai } from '../api/authApi'
import { clearUserChatMessages, loadUserChatMessages, saveUserChatMessage } from '../services/chatLocalStore'
import './Chatbox.css'

function welcomeMessage(): ChatMessage {
  return {
    id: 'welcome',
    sender: 'bot',
    text: 'Chào bạn! Mình là trợ lý Saponi. Bạn muốn tìm xà phòng theo loại da, mùi hương hay ngân sách?',
    createdAt: new Date().toISOString(),
  }
}

function getCurrentChatUserId() {
  return layNguoiDungHienTai()?.id ?? 'guest'
}

function getInitialMessages(userId: string): ChatMessage[] {
  return [welcomeMessage(), ...loadUserChatMessages(userId)]
}

export default function Chatbox() {
  const [isOpen, setIsOpen] = useState(false)
  const [isMinimized, setIsMinimized] = useState(false)
  const [showTip, setShowTip] = useState(true)
  const [userId, setUserId] = useState(getCurrentChatUserId)
  const [messages, setMessages] = useState<ChatMessage[]>(() => getInitialMessages(getCurrentChatUserId()))
  const [draft, setDraft] = useState('')
  const launcherRef = useRef<HTMLButtonElement>(null)
  const wasOpen = useRef(false)

  useEffect(() => {
    function syncUserMessages() {
      const nextUserId = getCurrentChatUserId()
      setUserId(nextUserId)
      setMessages(getInitialMessages(nextUserId))
    }

    window.addEventListener('auth-change', syncUserMessages)
    window.addEventListener('storage', syncUserMessages)
    return () => {
      window.removeEventListener('auth-change', syncUserMessages)
      window.removeEventListener('storage', syncUserMessages)
    }
  }, [])

  useEffect(() => {
    if (!isOpen && wasOpen.current) launcherRef.current?.focus({ preventScroll: true })
    wasOpen.current = isOpen
  }, [isOpen])

  function openChat() {
    setIsOpen(true)
    setShowTip(false)
  }

  function closeChat() {
    setIsOpen(false)
    setIsMinimized(false)
  }

  function closeOnEscape(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape' && isOpen) {
      event.stopPropagation()
      closeChat()
    }
  }

  function sendMessage(text: string) {
    const content = text.trim().slice(0, 500)
    if (!content) return
    const saved = saveUserChatMessage(userId, content, 'user')
    if (saved) setMessages((previous) => [...previous, saved])
  }

  function clearChat() {
    clearUserChatMessages(userId)
    setMessages([welcomeMessage()])
    setDraft('')
  }

  return (
    <div className="chatbox" onKeyDown={closeOnEscape}>
      {isOpen ? (
        <section id="chatbox-window" className={'chatbox-window' + (isMinimized ? ' minimized' : '')} aria-labelledby="chatbox-heading">
          <div className="chatbox-header">
            <span className="chatbox-avatar"><Icon icon={faLeaf} /></span>
            <div className="chatbox-heading">
              <h2 id="chatbox-heading">Tư vấn Saponi</h2>
              <p>Xà phòng thiên nhiên, dịu lành mỗi ngày</p>
            </div>
            <div className="chatbox-actions">
              {!isMinimized && (
                <button type="button" aria-label="Làm mới cuộc trò chuyện" onClick={clearChat}>
                  <Icon icon={faRotateRight} />
                </button>
              )}
              <button type="button" aria-label={isMinimized ? 'Mở rộng chat' : 'Thu nhỏ chat'} aria-expanded={!isMinimized} onClick={() => setIsMinimized(!isMinimized)}>
                <Icon icon={isMinimized ? faChevronUp : faMinus} />
              </button>
              <button type="button" aria-label="Đóng chat" onClick={closeChat}>
                <Icon icon={faXmark} />
              </button>
            </div>
          </div>
          {!isMinimized && (
            <>
              <ChatboxMessages messages={messages} />
              <ChatboxInput value={draft} onChange={setDraft} onSend={sendMessage} />
            </>
          )}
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
          <button ref={launcherRef} className="chatbox-toggle" type="button" aria-label="Mở chat tư vấn Saponi" onClick={openChat}>
            <Icon icon={faComment} />
          </button>
        </>
      )}
    </div>
  )
}
