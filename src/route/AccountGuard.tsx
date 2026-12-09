import { useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { layNguoiDungHienTai } from '../api/authApi'

export default function AccountGuard() {
  const [user, setUser] = useState(layNguoiDungHienTai)
  const location = useLocation()

  useEffect(() => {
    const updateUser = () => setUser(layNguoiDungHienTai())
    window.addEventListener('auth-change', updateUser)
    window.addEventListener('storage', updateUser)
    return () => {
      window.removeEventListener('auth-change', updateUser)
      window.removeEventListener('storage', updateUser)
    }
  }, [])

  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  return <Outlet key={user.id + location.pathname} context={user} />
}
