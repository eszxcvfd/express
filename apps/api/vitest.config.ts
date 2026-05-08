import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    pool: 'forks',
    poolOptions: {
      forks: {
        singleFork: true,
      },
    },
    env: {
      QSTASH_TOKEN: 'DUMMY_TOKEN',
      QSTASH_CURRENT_SIGNING_KEY: 'DUMMY_KEY',
      QSTASH_NEXT_SIGNING_KEY: 'DUMMY_KEY',
      JWT_PRIVATE_KEY_PATH: 'tests/fixtures/test-key.pem',
      JWT_PUBLIC_KEY_PATH: 'tests/fixtures/test-key.pub.pem',
      UPSTASH_REDIS_REST_URL: 'http://dummy.upstash.io',
      UPSTASH_REDIS_REST_TOKEN: 'DUMMY_TOKEN',
      CLOUDINARY_CLOUD_NAME: 'DUMMY_CLOUD',
      CLOUDINARY_API_KEY: 'DUMMY_KEY',
      CLOUDINARY_API_SECRET: 'DUMMY_SECRET',
    },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['src/services/**/*.ts'],
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 70,
        statements: 80,
      },
      exclude: ['node_modules/**', 'tests/**', 'dist/**', 'index.ts'],
    },
  },
});
