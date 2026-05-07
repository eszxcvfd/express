import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    env: {
      QSTASH_TOKEN: 'dummy',
      QSTASH_CURRENT_SIGNING_KEY: 'dummy',
      QSTASH_NEXT_SIGNING_KEY: 'dummy',
      JWT_PRIVATE_KEY_PATH: 'tests/fixtures/test-key.pem',
      JWT_PUBLIC_KEY_PATH: 'tests/fixtures/test-key.pub.pem',
      UPSTASH_REDIS_REST_URL: 'http://localhost:8080',
      UPSTASH_REDIS_REST_TOKEN: 'dummy',
      CLOUDINARY_CLOUD_NAME: 'test-cloud',
      CLOUDINARY_API_KEY: 'test-key',
      CLOUDINARY_API_SECRET: 'test-secret',
    }
  },
})
