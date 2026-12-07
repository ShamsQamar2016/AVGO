import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globalSetup: ['./test/global-setup.ts'],
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 60_000,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgresql://garago:garago@localhost:5432/garago_test',
      JWT_SECRET: 'test-secret-test-secret-test-secret-123',
      SMS_PROVIDER: 'console',
      SMS_DEV_MODE: 'true',
      ADMIN_PHONES: '+998900000001',
      UPLOAD_DIR: './.test-uploads',
      ANTHROPIC_API_KEY: '',
      TELEGRAM_BOT_TOKEN: '',
    },
  },
});
