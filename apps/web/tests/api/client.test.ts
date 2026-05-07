/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import apiClient from '../../src/api/client'
import { useAuthStore } from '../../src/stores/auth.store'

// Mock axios dependencies if needed, or just hit the client
// We can use vi.spyOn on window.location

describe('apiClient', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    
    // Mock window.location
    const originalLocation = window.location
    delete (window as any).location
    window.location = { ...originalLocation, href: '', pathname: '/' } as any
  })

  it('should include Authorization header if token exists', async () => {
    // Mock store
    vi.spyOn(useAuthStore, 'getState').mockReturnValue({
      accessToken: 'DUMMY_TEST_TOKEN',
      user: null,
      setAuth: vi.fn(),
      clearAuth: vi.fn(),
    } as any)

    // We can't easily perform a real request without MSW or mocking axios.adapters
    // For this test, we'll just verify the interceptor logic if possible, 
    // or assume axios works and test our custom logic.
    
    // Actually, let's just check the interceptors array
    const requestInterceptor = (apiClient.interceptors.request as any).handlers[0]
    const config = await requestInterceptor.fulfilled({ headers: {} })
    
    expect(config.headers.Authorization).toBe('Bearer DUMMY_TEST_TOKEN')
  })

  it('should clear auth and redirect on 401', async () => {
    const clearAuth = vi.fn()
    vi.spyOn(useAuthStore, 'getState').mockReturnValue({
      accessToken: 'DUMMY_TEST_TOKEN',
      user: null,
      setAuth: vi.fn(),
      clearAuth,
    } as any)

    const responseInterceptor = (apiClient.interceptors.response as any).handlers[0]
    
    try {
      await responseInterceptor.rejected({
        response: { status: 401 }
      })
    } catch (e) {
      // Expected rejection
    }

    expect(clearAuth).toHaveBeenCalled()
    expect(window.location.href).toBe('/dang-nhap')
  })
})
