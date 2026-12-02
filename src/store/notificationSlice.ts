import { createSlice } from '@reduxjs/toolkit'
import type { PayloadAction } from '@reduxjs/toolkit'

interface LoginNotice {
  message: string
  from: string
}

const initialState: { loginNotice: LoginNotice | null } = { loginNotice: null }

const notificationSlice = createSlice({
  name: 'notification',
  initialState,
  reducers: {
    showLoginNotice(state, action: PayloadAction<LoginNotice>) {
      state.loginNotice = action.payload
    },
    clearLoginNotice(state) {
      state.loginNotice = null
    },
  },
})

export const { showLoginNotice, clearLoginNotice } = notificationSlice.actions
export default notificationSlice.reducer
