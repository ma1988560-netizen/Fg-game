import languagePlugin from './language-plugin.mjs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: './',
  plugins: [languagePlugin(), react(), tailwindcss()],
  server: { host: '0.0.0.0', port: 5173 },
  build: { rollupOptions: { output: { manualChunks: { three: ['three'] } } } },
});
