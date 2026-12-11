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
  onend: (() => void) | null
  start: () => void
  abort: () => void
}

type VoiceWindow = Window & {
  SpeechRecognition?: new () => VoiceRecognition
  webkitSpeechRecognition?: new () => VoiceRecognition
}

function release(recognition: VoiceRecognition | null) {
  if (!recognition) return
  recognition.onresult = null
  recognition.onerror = null
  recognition.onend = null
  recognition.abort()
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

  useEffect(() => () => {
    release(recognitionRef.current)
    recognitionRef.current = null
  }, [])

  function start() {
    if (recognitionRef.current) return
    setError('')
    if (!Recognition) {
      setError('Trình duyệt chưa hỗ trợ tìm kiếm giọng nói. Bạn vẫn có thể nhập từ khóa bằng bàn phím.')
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
          else setError('Chưa nghe rõ tên sản phẩm. Bạn thử nói lại nhé.')
          break
        }
      }
      recognition.onerror = () => {
        if (recognitionRef.current !== recognition) return
        stop()
        setError('Không nhận được giọng nói. Vui lòng thử lại hoặc nhập từ khóa.')
      }
      recognition.onend = () => {
        if (recognitionRef.current !== recognition) return
        stop()
        setError('Chưa nghe rõ tên sản phẩm. Bạn thử nói lại nhé.')
      }
      recognitionRef.current = recognition
      setListening(true)
      recognition.start()
    } catch {
      stop()
      setError('Không mở được micro. Vui lòng thử lại hoặc nhập từ khóa.')
    }
  }

  return { supported: Boolean(Recognition), listening, error, start, stop, clearError }
}
