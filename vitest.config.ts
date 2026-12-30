import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
  resolve: {
    alias: {
      'kine/spa': resolve(__dirname, 'src/spa/index.ts'),
      'kine/components': resolve(__dirname, 'src/components/index.ts'),
      'kine/react': resolve(__dirname, 'src/react/index.ts'),
      kine: resolve(__dirname, 'src/index.ts'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['tests/**/*.test.ts'],
  },
});
