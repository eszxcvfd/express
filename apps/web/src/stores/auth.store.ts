import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { UserResponse } from '@wms/shared'
import { loginApi, logoutApi, getMeApi } from '../api/auth'

interface AuthState {
  accessToken: string | null
  user: UserResponse | null
  isAuthenticated: boolean
  setAuth: (token: string, user: UserResponse) => void
  clearAuth: () => void
  login: (credentials: any) => Promise<void>
  logout: () => Promise<void>
  restoreSession: () => Promise<void>
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      accessToken: null,
      user: null,
      isAuthenticated: false,
      setAuth: (token, user) => set({ accessToken: token, user, isAuthenticated: true }),
      clearAuth: () => set({ accessToken: null, user: null, isAuthenticated: false }),
      
      login: async (credentials) => {
        const response = await loginApi(credentials)
        if (response.ok) {
          set({ 
            accessToken: response.data.token, 
            user: response.data.user,
            isAuthenticated: true 
          })
        } else {
          throw new Error(response.message || 'Đăng nhập thất bại')
        }
      },

      logout: async () => {
        try {
          await logoutApi()
        } catch (error) {
          console.error('Logout API failed', error)
        } finally {
          get().clearAuth()
        }
      },

      restoreSession: async () => {
        const { accessToken } = get()
        if (!accessToken) return

        try {
          const response = await getMeApi()
          if (response.ok) {
            set({ user: response.data, isAuthenticated: true })
          } else {
            get().clearAuth()
          }
        } catch (error) {
          get().clearAuth()
        }
      }
    }),
    {
      name: 'auth-storage',
      storage: createJSONStorage(() => localStorage),
    }
  )
)

