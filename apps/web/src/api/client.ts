import axios from 'axios'
import { useAuthStore } from '../stores/auth.store'

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Request interceptor: attach Bearer token
apiClient.interceptors.request.use(
  (config) => {
    const token = useAuthStore.getState().accessToken
    if (token) {
      config.headers = config.headers || {}
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// Response interceptor: handle 401 Unauthorized
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (import.meta.env.DEV) {
      console.error(`[API] Error: ${error.response?.status} ${error.config?.url}`, error.response?.data)
    }
    if (error.response?.status === 401) {
      // Clear auth state
      useAuthStore.getState().clearAuth()

      // Redirect to login
      // Note: Programmatic navigation outside of React components.
      // We use window.location if a router instance is not available.
      const LOGIN_PATH = '/dang-nhap'
      const isSafePath = LOGIN_PATH.startsWith('/') && !LOGIN_PATH.startsWith('//')
      if (window.location.pathname !== LOGIN_PATH && isSafePath) {
        window.location.href = LOGIN_PATH
      }
    }
    return Promise.reject(error)
  }
)

export default apiClient
