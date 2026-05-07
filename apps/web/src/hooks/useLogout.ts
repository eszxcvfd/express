import { useMutation } from '@tanstack/react-query'
import apiClient from '../api/client'
import { useAuthStore } from '../stores/auth.store'
import { useNavigate } from 'react-router-dom'

export const useLogout = () => {
  const clearAuth = useAuthStore((state) => state.clearAuth)
  const navigate = useNavigate()

  return useMutation({
    mutationFn: async () => {
      await apiClient.post('/api/v1/auth/logout');
    },
    onSettled: () => {
      clearAuth()
      navigate('/dang-nhap')
    },
  })
}
