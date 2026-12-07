import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import tailwindcss from '@tailwindcss/vite';

// https://vite.dev/config/
export default defineConfig({
  // En GitHub Pages el sitio vive bajo /<nombre-repo>/; el workflow de
  // despliegue define VITE_BASE_PATH. En desarrollo queda en '/'.
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  server: {
    port: 5173,
    open: true, // Abre el navegador automáticamente al iniciar
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
      '/img': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
})
