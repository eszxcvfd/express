import React, { useState } from 'react'
import { useAuthStore } from '../stores/auth.store'
import { useNavigate } from 'react-router-dom'
import apiClient from '../api/client'

const LoginPage: React.FC = () => {
  const [username, setUsername] = useState('admin')
  const [password, setPassword] = useState('admin123')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  
  const setAuth = useAuthStore((state) => state.setAuth)
  const navigate = useNavigate()

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    
    try {
      const { data } = await apiClient.post('/api/v1/auth/login', { username, password })
      if (data.ok) {
        setAuth(data.data.token, data.data.user)
        navigate('/dashboard')
      } else {
        setError(data.message || 'Đăng nhập thất bại')
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Đã có lỗi xảy ra kết nối đến máy chủ')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-slate-100 p-4">
      <div className="bg-white p-8 rounded-2xl shadow-xl w-full max-w-md">
        <div className="flex justify-center mb-8">
          <div className="bg-blue-600 p-3 rounded-xl text-white shadow-lg shadow-blue-600/20">
            <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 20 4 4m16 0L4 20"/></svg>
          </div>
        </div>
        
        <h1 className="text-2xl font-bold text-slate-900 text-center mb-2">SPX Express WMS</h1>
        <p className="text-slate-500 text-center mb-8 text-sm">Hệ thống quản lý kho vận thông minh</p>
        
        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Tên đăng nhập</label>
            <input 
              type="text" 
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Mật khẩu</label>
            <input 
              type="password" 
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
              required
            />
          </div>
          
          {error && (
            <div className="bg-red-50 text-red-600 text-xs p-3 rounded-lg border border-red-100">
              {error}
            </div>
          )}
          
          <button 
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 text-white py-3 rounded-xl font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-600/20 active:scale-95 disabled:opacity-50"
          >
            {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
          </button>
        </form>

        <div className="mt-8 pt-6 border-t border-slate-100">
          <button 
            type="button"
            onClick={() => handleLogin({ preventDefault: () => {} } as any)}
            className="w-full text-blue-600 text-sm font-medium hover:underline"
          >
            Sử dụng tài khoản quản trị mặc định
          </button>
        </div>
      </div>
    </div>
  )
}

export default LoginPage
