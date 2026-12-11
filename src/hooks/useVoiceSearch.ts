import { useCallback, useEffect, useRef, useState } from 'react'

interface RecognitionResult {
  isFinal: boolean
  [index: number]: { transcript: string }
}

interface VoiceRecognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  onresult: ((event: { resultIndex: number; results: ArrayLike<RecognitionResult> }) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onnomatch: (() => void) | null
  onend: (() => void) | null
  start: () => void
  abort: () => void
}

type VoiceWindow = Window & {
  SpeechRecognition?: new () => VoiceRecognition
  webkitSpeechRecognition?: new () => VoiceRecognition
}

const voiceErrors: Record<string, string> = {
  'not-allowed': 'Bạn chưa cho phép dùng micro. Hãy cấp quyền micro cho website hoặc nhập từ khóa.',
  'service-not-allowed': 'Trình duyệt không cho phép nhận giọng nói. Bạn có thể dùng trình duyệt hỗ trợ khác hoặc nhập từ khóa.',
  'audio-capture': 'Không truy cập được micro. Hãy kiểm tra thiết bị và thử lại.',
  'network': 'Không kết nối được dịch vụ nhận giọng nói. Hãy kiểm tra mạng hoặc nhập từ khóa.',
  'no-speech': 'Chưa nghe thấy giọng nói. Bạn bấm micro và nói lại tên sản phẩm nhé.',
  'language-not-supported': 'Trình duyệt chưa hỗ trợ nhận tiếng Việt. Bạn vẫn có thể nhập từ khóa.',
}
const noMatchMessage = 'Chưa nghe rõ tên sản phẩm. Bạn thử nói lại nhé.'

function release(recognition: VoiceRecognition | null) {
  if (!recognition) return
  recognition.onresult = null
  recognition.onerror = null
  recognition.onnomatch = null
  recognition.onend = null
  try { recognition.abort() } catch {}
}

export default function useVoiceSearch(onResult: (text: string) => void) {
  const browser = window as VoiceWindow
  const Recognition = browser.SpeechRecognition || browser.webkitSpeechRecognition
  const recognitionRef = useRef<VoiceRecognition | null>(null)
  const [listening, setListening] = useState(false)
  const [error, setError] = useState('')
  const clearError = useCallback(() => setError(''), [])

  const stop = useCallback(() => {
    const recognition = recognitionRef.current
    recognitionRef.current = null
    release(recognition)
    setListening(false)
  }, [])

  useEffect(() => {
    function stopWhenHidden() {
      if (document.hidden) { stop(); setError('') }
    }
    document.addEventListener('visibilitychange', stopWhenHidden)
    return () => {
      document.removeEventListener('visibilitychange', stopWhenHidden)
      const recognition = recognitionRef.current
      recognitionRef.current = null
      release(recognition)
    }
  }, [stop])

  useEffect(() => {
    if (!listening) return
    const timer = window.setTimeout(() => {
      stop()
      setError('Đã dừng nghe sau 30 giây. Bạn có thể bấm micro để thử lại hoặc nhập từ khóa.')
    }, 30000)
    return () => window.clearTimeout(timer)
  }, [listening, stop])

  function start() {
    if (recognitionRef.current) return
    setError('')
    if (!Recognition) {
      setError('Trình duyệt chưa hỗ trợ tìm kiếm giọng nói. Bạn vẫn có thể nhập từ khóa bằng bàn phím.')
      return
    }
    if (!window.isSecureContext) {
      setError('Tìm kiếm giọng nói cần kết nối HTTPS. Bạn vẫn có thể nhập từ khóa bằng bàn phím.')
      return
    }
    try {
      const recognition = new Recognition()
      recognition.lang = 'vi-VN'
      recognition.continuous = false
      recognition.interimResults = false
      recognition.maxAlternatives = 1
      recognition.onresult = (event) => {
        if (recognitionRef.current !== recognition) return
        for (let index = event.resultIndex; index < event.results.length; index++) {
          const result = event.results[index]
          if (!result.isFinal) continue
          const text = result[0]?.transcript.trim().replace(/\s+/g, ' ')
          stop()
          if (text) onResult(text)
          else setError(noMatchMessage)
          break
        }
      }
      recognition.onerror = (event) => {
        if (recognitionRef.current !== recognition) return
        stop()
        setError(event.error === 'aborted' ? '' : voiceErrors[event.error] || 'Không nhận được giọng nói. Vui lòng thử lại hoặc nhập từ khóa.')
      }
      recognition.onnomatch = recognition.onend = () => {
        if (recognitionRef.current !== recognition) return
        stop()
        setError(noMatchMessage)
      }
      recognitionRef.current = recognition
      setListening(true)
      recognition.start()
    } catch (error) {
      stop()
      setError(error instanceof DOMException && (error.name === 'NotAllowedError' || error.name === 'SecurityError')
        ? voiceErrors['not-allowed'] : 'Không mở được micro. Vui lòng thử lại hoặc nhập từ khóa.')
    }
  }

  return { supported: Boolean(Recognition), listening, error, start, stop, clearError }
}
