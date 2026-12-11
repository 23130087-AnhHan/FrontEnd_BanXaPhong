import { API_URL, apiFetch } from './client'

export type NguoiDung = {
    id: string
    hoTen: string
    email: string
    matKhau: string
    role?: 'admin' | 'user'
    phone?: string
    birthday?: string
}

export type KetQuaDangNhap = {
    thanhCong: boolean
    nguoiDung?: Omit<NguoiDung, 'matKhau'>
    thongBaoLoi?: string
}

export type KetQuaDangKy = {
    thanhCong: boolean
    thongBaoLoi?: string
}

export async function dangNhap(email: string, matKhau: string): Promise<KetQuaDangNhap> {
    const response = await apiFetch(`${API_URL}/users?email=${encodeURIComponent(email)}`)

    if (!response.ok) {
        return { thanhCong: false, thongBaoLoi: 'Không thể kết nối đến máy chủ' }
    }

    const danhSachNguoiDung: NguoiDung[] = await response.json()
    const nguoiDungTimThay = danhSachNguoiDung.find((u) => u.matKhau === matKhau)

    if (!nguoiDungTimThay) {
        return { thanhCong: false, thongBaoLoi: 'Email hoặc mật khẩu không đúng' }
    }

    const thongTinNguoiDung: Omit<NguoiDung, 'matKhau'> = {
        id: nguoiDungTimThay.id,
        hoTen: nguoiDungTimThay.hoTen,
        email: nguoiDungTimThay.email,
        role: nguoiDungTimThay.role === 'admin' ? 'admin' : 'user'
    }

    return { thanhCong: true, nguoiDung: thongTinNguoiDung }
}

export async function kiemTraEmailDaTonTai(email: string): Promise<boolean> {
    const response = await apiFetch(`${API_URL}/users?email=${encodeURIComponent(email)}`)
    const danhSach: NguoiDung[] = await response.json()
    return danhSach.length > 0
}

export async function dangKy(hoTen: string, email: string, matKhau: string): Promise<KetQuaDangKy> {
    const emailDaTonTai = await kiemTraEmailDaTonTai(email)

    if (emailDaTonTai) {
        return { thanhCong: false, thongBaoLoi: 'Email này đã được sử dụng' }
    }

    const nguoiDungMoi: Omit<NguoiDung, 'id'> = { hoTen, email, matKhau, role: 'user' }

    const response = await apiFetch(`${API_URL}/users`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nguoiDungMoi),
    })

    if (!response.ok) {
        return { thanhCong: false, thongBaoLoi: 'Đăng ký thất bại, vui lòng thử lại' }
    }

    return { thanhCong: true }
}

export function layNguoiDungHienTai(): Omit<NguoiDung, 'matKhau'> | null {
    const duLieu = localStorage.getItem('nguoiDungHienTai') || sessionStorage.getItem('nguoiDungHienTai')
    if (!duLieu) return null

    try {
        const nguoiDung = JSON.parse(duLieu)
        if (typeof nguoiDung?.id !== 'string' || typeof nguoiDung?.email !== 'string' || typeof nguoiDung?.hoTen !== 'string') return null
        return { ...nguoiDung, role: nguoiDung.role === 'admin' ? 'admin' : 'user' }
    } catch {
        return null
    }
}

export function luuNguoiDungHienTai(nguoiDung: Omit<NguoiDung, 'matKhau'>, ghiNho?: boolean): void {
    const luuLauDai = ghiNho ?? localStorage.getItem('nguoiDungHienTai') !== null
    localStorage.removeItem('nguoiDungHienTai')
    sessionStorage.removeItem('nguoiDungHienTai')
    const { id, hoTen, email } = nguoiDung
    const role = nguoiDung.role === 'admin' ? 'admin' : 'user'
    const storage = luuLauDai ? localStorage : sessionStorage
    storage.setItem('nguoiDungHienTai', JSON.stringify({ id, hoTen, email, role }))
    window.dispatchEvent(new Event('auth-change'))
}

export function dangXuat(): void {
    localStorage.removeItem('nguoiDungHienTai')
    sessionStorage.removeItem('nguoiDungHienTai')
    window.dispatchEvent(new Event('auth-change'))
}
