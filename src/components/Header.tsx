import { useEffect, useRef, useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useSelector } from 'react-redux'
import type { RootState } from '../store/store'
import { faBars } from '@fortawesome/free-solid-svg-icons/faBars'
import { faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons/faMagnifyingGlass'
import { faBagShopping } from '@fortawesome/free-solid-svg-icons/faBagShopping'
import { faHeart } from '@fortawesome/free-regular-svg-icons/faHeart'
import logo from '../assets/saponi-logo.png'
import Icon from './Icon'
import AccountDropdown from './AccountDropdown'
import { layNguoiDungHienTai } from '../api/authApi'
import './Header.css'

interface HeaderProps {
  activePage?: 'home' | 'products' | 'offers' | 'contact'
  cartCount?: number
}

const navigation = [
  { id: 'home', label: 'Trang chủ', href: '/' },
  { id: 'products', label: 'Sản phẩm', href: '/products' },
  { id: 'offers', label: 'Ưu đãi', href: '/offer' },
  { id: 'contact', label: 'Liên hệ', href: '/contact' },
]

export default function Header({ activePage, cartCount = 0 }: HeaderProps) {
  const location = useLocation()
  const navigate = useNavigate()
  const wishlistCount = useSelector((state: RootState) => state.wishlist.items.length)
  const currentPage = activePage || navigation.find((item) => item.href === location.pathname)?.id
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [nguoiDung, setNguoiDung] = useState(layNguoiDungHienTai)
  const query = location.pathname === '/products' ? new URLSearchParams(location.search).get('q') || '' : ''
  const menuButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    function capNhatNguoiDung() {
      setNguoiDung(layNguoiDungHienTai())
    }

    capNhatNguoiDung()
    window.addEventListener('storage', capNhatNguoiDung)
    window.addEventListener('auth-change', capNhatNguoiDung)

    return () => {
      window.removeEventListener('storage', capNhatNguoiDung)
      window.removeEventListener('auth-change', capNhatNguoiDung)
    }
  }, [location.pathname])

  function closeMenuOnEscape(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape' && isMenuOpen) {
      setIsMenuOpen(false)
      menuButtonRef.current?.focus()
    }
  }

  function openWishlist() {
    if (!layNguoiDungHienTai()) {
      navigate('/login', { state: { from: location.pathname + location.search } })
      return
    }
    navigate('/hobby')
  }

  function searchProducts(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const keyword = String(new FormData(event.currentTarget).get('q') || '').trim()
    const params = new URLSearchParams()
    if (keyword) params.set('q', keyword)
    navigate({ pathname: '/products', search: params.toString() })
    setIsMenuOpen(false)
  }

  return (
    <header className="header" onKeyDown={closeMenuOnEscape}>
      <div className="header-container">
        <div className="header-left">
          <button
            ref={menuButtonRef}
            className="header-menu"
            type="button"
            aria-label={isMenuOpen ? 'Đóng menu' : 'Mở menu'}
            aria-expanded={isMenuOpen}
            aria-controls="header-navigation"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
          >
            <Icon icon={faBars} />
          </button>
          <a className="header-brand" href="/" aria-label="Saponi — Trang chủ">
            <img src={logo} alt="" width="40" height="40" />
            <span>Saponi</span>
          </a>
          <nav
            id="header-navigation"
            className={'header-nav' + (isMenuOpen ? ' open' : '')}
            aria-label="Điều hướng chính"
          >
            {navigation.map((item) => (
              <a
                key={item.id}
                href={item.href}
                aria-current={currentPage === item.id ? 'page' : undefined}
                onClick={() => setIsMenuOpen(false)}
              >
                {item.label}
              </a>
            ))}
          </nav>
        </div>

        <form className="header-search" role="search" onSubmit={searchProducts}>
          <button type="submit" aria-label="Tìm kiếm">
            <Icon icon={faMagnifyingGlass} />
          </button>
          <input
            key={location.key}
            type="search"
            name="q"
            defaultValue={query}
            aria-label="Tìm kiếm xà phòng"
            placeholder="Tìm kiếm xà phòng thủ công, hương liệu thiên nhiên..."
          />
        </form>

        <div className="header-actions">
          <button className="header-wishlist" type="button" onClick={openWishlist} aria-label={'Sản phẩm yêu thích, ' + wishlistCount + ' sản phẩm'}>
            <Icon icon={faHeart} />
            {wishlistCount > 0 && <span className="header-count" aria-hidden="true">{wishlistCount > 99 ? '99+' : wishlistCount}</span>}
          </button>
          <Link to="/gio-hang" aria-label={'Giỏ hàng, ' + cartCount + ' sản phẩm'}>
            <Icon icon={faBagShopping} />
            {cartCount > 0 && (
              <span className="header-count" aria-hidden="true">
                {cartCount > 99 ? '99+' : cartCount}
              </span>
            )}
          </Link>
          {nguoiDung ? (
            <AccountDropdown
              nguoiDung={nguoiDung}
              onDangXuat={() => setNguoiDung(null)}
            />
          ) : (
            <div className="header-auth-pill">
              <Link to="/login" className="header-auth-link">Đăng nhập</Link>
              <span className="header-auth-divider" aria-hidden="true">|</span>
              <Link to="/register" className="header-auth-link">Đăng ký</Link>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}

