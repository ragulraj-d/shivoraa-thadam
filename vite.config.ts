import { defineConfig } from 'vite';

export default defineConfig({
  server: { port: 5000 },
  preview: { port: 5000 },
  build: { outDir: 'dist', target: 'es2020', sourcemap: true }
});
