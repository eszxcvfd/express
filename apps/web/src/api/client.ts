import axios from 'axios'
import { useAuthStore } from '../stores/auth.store'

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

console.log('[API] Client initialized with baseURL:', import.meta.env.VITE_API_BASE_URL)

// Request interceptor: attach Bearer token
apiClient.interceptors.request.use(
  (config) => {
    console.log(`[API] Request: ${config.method?.toUpperCase()} ${config.url}`)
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
  (response) => {
    console.log(`[API] Response: ${response.status} ${response.config.url}`)
    return response
  },
  (error) => {
    console.error(`[API] Error: ${error.response?.status} ${error.config?.url}`, error.response?.data)
    if (error.response?.status === 401) {
      // Clear auth state
      useAuthStore.getState().clearAuth()
      
      // Redirect to login
      // Note: Programmatic navigation outside of React components.
      // We use window.location if a router instance is not available.
      const LOGIN_PATH = '/dang-nhap'
      if (window.location.pathname !== LOGIN_PATH) {
        window.location.href = LOGIN_PATH
      }
    }
    return Promise.reject(error)
  }
)

export default apiClient
