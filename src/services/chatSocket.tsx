import { layNguoiDungHienTai } from '../api/authApi'

const WS_URL = 'wss://chat.longapp.io.vn/chat/chat'

let socket: WebSocket | null = null
let connecting: Promise<WebSocket> | null = null

export function connectChatSocket(): Promise<WebSocket> {
  if (socket?.readyState === WebSocket.OPEN) return Promise.resolve(socket)
  if (connecting) return connecting

  connecting = new Promise<WebSocket>((resolve, reject) => {
    const ws = new WebSocket(WS_URL)
    let opened = false
    socket = ws

    ws.onopen = () => {
      opened = true
      connecting = null
      resolve(ws)
    }

    ws.onerror = () => {
      connecting = null
      if (socket === ws) socket = null
      if (!opened) reject(new Error('Không kết nối được'))
    }

    ws.onclose = () => {
      connecting = null
      if (socket === ws) socket = null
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

export async function ensureChatIdentity() {
  const nguoiDung = layNguoiDungHienTai()
  if (!nguoiDung) throw new Error('Vui lòng đăng nhập')

  const credentials = { user: nguoiDung.email, pass: nguoiDung.id }
  localStorage.setItem('chatAccount', JSON.stringify(credentials))

  const ws = await connectChatSocket()
  await sendEvent(ws, 'REGISTER', credentials)

  
  const login = await sendEvent(ws, 'LOGIN', credentials)
  if (login.status !== 'success') {
    throw new Error(login.mes || 'Không thể đăng nhập')
  }

  return credentials
}

export async function sendPrivateChatMessage(to: string, text: string) {
  const connection = await connectChatSocket()

  if (connection.readyState !== WebSocket.OPEN)
     throw new Error('Kết nối chat hiện không mở.')

  connection.send(JSON.stringify({
    action: 'onchat',
    data: { event: 'SEND_CHAT',
             data: { type: 'people', to, mes: text   } 
          },
  }))
}