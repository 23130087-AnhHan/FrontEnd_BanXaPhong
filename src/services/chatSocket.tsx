import { layNguoiDungHienTai } from '../api/authApi'

const WS_URL = 'wss://chat.longapp.io.vn/chat/chat'
export const ADMIN_CHAT_USER = 'saponi_admin'
const ADMIN_CHAT_PASS = 'saponi_admin_123'

let socket: WebSocket | null = null
let connecting: Promise<WebSocket> | null = null
let loggingIn: Promise<{ user: string; pass: string }> | null = null
let activeUser: string | null = null

export function connectChatSocket(): Promise<WebSocket> {
  if (socket?.readyState === WebSocket.OPEN) return Promise.resolve(socket)
  if (connecting) return connecting

  connecting = new Promise<WebSocket>((resolve, reject) => {
    const ws = new WebSocket(WS_URL)
    let opened = false
    socket = ws

    ws.onmessage = (e: MessageEvent<string>) => {
      try {
        const res = JSON.parse(e.data)
        if (res.event === 'SEND_CHAT' && res.data?.name && res.data?.mes && res.data.name !== activeUser) {
          window.dispatchEvent(new CustomEvent('chat:message', { detail: res.data }))
        }
      } catch {
      }
    }

    ws.onopen = () => {
      opened = true
      connecting = null
      resolve(ws)
    }

    ws.onerror = () => {
      connecting = null
      if (socket === ws) {
        socket = null
        activeUser = null
      }
      if (!opened) reject(new Error('Không kết nối được'))
    }

    ws.onclose = () => {
      connecting = null
      if (socket === ws) {
        socket = null
        activeUser = null
      }
      if (!opened) reject(new Error('Kết nối bị đóng'))
    }
  })

  return connecting
}

function sendEvent(ws: WebSocket, event: string, data: Record<string, string>) {
  return new Promise<{ status?: string; mes?: string }>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      ws.removeEventListener('message', onMessage)
      reject(new Error(`Hết thời gian chờ ${event}`))
    }, 10_000)

    function onMessage(e: MessageEvent<string>) {
      try {
        const res = JSON.parse(e.data)
        if (res.event === event) {
          window.clearTimeout(timer)
          ws.removeEventListener('message', onMessage)
          resolve(res)
        }
      } catch {
      }
    }

    ws.addEventListener('message', onMessage)
    ws.send(JSON.stringify({ action: 'onchat', data: { event, data } }))
  })
}

async function loginChat(user: string, pass: string) {
  if (socket?.readyState === WebSocket.OPEN && activeUser === user) return { user, pass }
  if (loggingIn) return loggingIn

  loggingIn = (async () => {
    if (activeUser && activeUser !== user && socket) {
      socket.close()
      socket = null
      connecting = null
      activeUser = null
    }

    const ws = await connectChatSocket()
    let login = await sendEvent(ws, 'LOGIN', { user, pass })
    if (login.status !== 'success') {
      await sendEvent(ws, 'REGISTER', { user, pass })
      login = await sendEvent(ws, 'LOGIN', { user, pass })
    }
    if (login.status !== 'success') throw new Error(login.mes || 'Không thể đăng nhập')

    activeUser = user
    return { user, pass }
  })()

  try {
    return await loggingIn
  } finally {
    loggingIn = null
  }
}

export function chatUsernameFor(email: string) {
  return `saponi_${email.replace(/[^a-zA-Z0-9_]/g, '_')}`
}

export async function ensureChatIdentity() {
  const nguoiDung = layNguoiDungHienTai()
  if (!nguoiDung) throw new Error('Vui lòng đăng nhập')

  const credentials = {
    user: chatUsernameFor(nguoiDung.email),
    pass: `saponi_${nguoiDung.id}`,
  }
  localStorage.setItem('chatAccount', JSON.stringify(credentials))
  return loginChat(credentials.user, credentials.pass)
}

export function ensureAdminChatIdentity() {
  if (layNguoiDungHienTai()?.role !== 'admin') return Promise.reject(new Error('Bạn không có quyền quản trị tin nhắn.'))
  return loginChat(ADMIN_CHAT_USER, ADMIN_CHAT_PASS)
}

export async function sendPrivateChatMessage(to: string, text: string) {
  const connection = await connectChatSocket()
  if (connection.readyState !== WebSocket.OPEN) throw new Error('Kết nối chat hiện không mở.')

  connection.send(JSON.stringify({
    action: 'onchat',
    data: { event: 'SEND_CHAT', data: { type: 'people', to, mes: text } },
  }))
}