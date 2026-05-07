import { describe, it, expect, vi } from 'vitest'
import { mediaService } from '../../src/services/media.service'
import cloudinary from '../../src/lib/cloudinary'

vi.mock('../../src/lib/cloudinary', () => ({
  default: {
    utils: {
      api_sign_request: vi.fn(() => 'mock-signature')
    }
  }
}))

describe('MediaService', () => {
  it('should generate a signature for upload', () => {
    process.env.CLOUDINARY_API_SECRET = 'DUMMY_SECRET'
    process.env.CLOUDINARY_API_KEY = 'DUMMY_KEY'
    process.env.CLOUDINARY_CLOUD_NAME = 'DUMMY_CLOUD'

    const result = mediaService.signUpload('test-folder', 'test-public-id')

    expect(cloudinary.utils.api_sign_request).toHaveBeenCalled()
    expect(result).toMatchObject({
      signature: 'mock-signature',
      folder: 'test-folder',
      publicId: 'test-public-id',
      apiKey: 'DUMMY_KEY',
      cloudName: 'DUMMY_CLOUD'
    })
    expect(result.timestamp).toBeDefined()
  })
})
