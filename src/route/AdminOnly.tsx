import type { ReactNode } from 'react'
import { useOutletContext } from 'react-router-dom'
import type { NguoiDung } from '../api/authApi'

export default function AdminOnly({ children }: { children: ReactNode }) {
  const user = useOutletContext<Omit<NguoiDung, 'matKhau'>>()
  if (user?.role !== 'admin') return <p role="alert">Bạn không có quyền truy cập trang quản trị.</p>
  return children
}
