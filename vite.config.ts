import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  root: 'demo',
  resolve: {
    alias: {
      'kine/spa': resolve(__dirname, 'src/spa/index.ts'),
      'kine/components': resolve(__dirname, 'src/components/index.ts'),
      'kine/react': resolve(__dirname, 'src/react/index.ts'),
      kine: resolve(__dirname, 'src/index.ts'),
    },
  },
  server: {
    port: 5173,
    open: false,
  },
  build: {
    outDir: resolve(__dirname, 'dist-demo'),
    emptyOutDir: true,
  },
});
